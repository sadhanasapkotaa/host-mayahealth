import {
  Body,
  CanActivate,
  Controller,
  ExecutionContext,
  HttpException,
  Injectable,
  Logger,
  Param,
  Post,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import type { Request, Response } from 'express';
import { StaffJwtGuard } from '../staff/staff-jwt.guard.js';
import { PrescriptionService } from './prescription.service.js';
import type { PrescriptionActor } from './prescription.service.js';

type StaffRequest = Request & { user: PrescriptionActor };
@Injectable()
export class PrescriptionLimitGuard implements CanActivate {
  constructor(private readonly prescriptions: PrescriptionService) {}
  protected actor(req: Request): PrescriptionActor {
    return (req as StaffRequest).user;
  }
  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<StaffRequest>();
    const res = context.switchToHttp().getResponse<Response>();
    const actor = this.actor(req);
    const lease = await this.prescriptions.reserve(actor);
    let released = false;
    const release = () => {
      if (!released) {
        released = true;
        void this.prescriptions.release(actor, lease).catch(() => {
          Logger.error('Failed to release prescription extraction lease', PrescriptionLimitGuard.name);
        });
      }
    };
    res.once('finish', release);
    res.once('close', release);
    const uploadDeadline = setTimeout(() => {
      if (!req.complete) req.destroy();
    }, 5000);
    req.once('end', () => clearTimeout(uploadDeadline));
    res.once('close', () => clearTimeout(uploadDeadline));
    return true;
  }
}

@Controller('health/prescriptions')
export class PrescriptionController {
  constructor(private readonly prescriptions: PrescriptionService) {}

  @Post(':requestId/review')
  @UseGuards(StaffJwtGuard)
  review(
    @Param('requestId') requestId: string,
    @Body() body: unknown,
    @Req() req: StaffRequest,
  ) {
    return this.prescriptions.completeReview(req.user, requestId, body);
  }

  @Post(':requestId/corrections')
  @UseGuards(StaffJwtGuard)
  corrections(
    @Param('requestId') requestId: string,
    @Body()
    body: {
      batchId?: string;
      corrections?: unknown[];
      lines?: Array<{ lineId: string; value: unknown }>;
    },
    @Req() req: StaffRequest,
  ) {
    return this.prescriptions.recordCorrections(req.user, requestId, body);
  }

  @Post('extract')
  @UseGuards(StaffJwtGuard, PrescriptionLimitGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: {
        fileSize: 2 * 1024 * 1024,
        files: 1,
        fields: 2,
        fieldSize: 160,
        parts: 3,
      },
    }),
  )
  async extract(
    @UploadedFile() file: Express.Multer.File,
    @Body() body: { clientRequestId?: string; sampleKind?: string },
    @Req() req: StaffRequest,
    @Res() res: Response,
  ) {
    const controller = new AbortController();
    const deadline = setTimeout(() => controller.abort(), 15_000);
    const abort = () => controller.abort();
    res.once('close', abort);
    const streaming =
      req.accepts(['text/event-stream', 'application/json']) ===
      'text/event-stream';
    let requestId = '',
      seq = 0;
    try {
      const result = await this.prescriptions.extract(
        file,
        req.user,
        body,
        controller.signal,
        (event) => {
          requestId = event.requestId;
          seq = event.seq;
          if (!streaming || res.destroyed) return;
          if (!res.headersSent) {
            res.status(200).set({
              'Content-Type': 'text/event-stream',
              'Cache-Control': 'no-store',
              'X-Accel-Buffering': 'no',
            });
            res.flushHeaders();
          }
          res.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
        },
      );
      if (!res.destroyed) {
        if (streaming) res.end();
        else
          res
            .set('Cache-Control', 'no-store')
            .json({ v: 1, requestId, result });
      }
    } catch (error) {
      const status = error instanceof HttpException ? error.getStatus() : 503;
      if (res.headersSent || res.destroyed) {
        Logger.error(`Prescription extraction failed after streaming or disconnect (HTTP ${status})`, PrescriptionController.name);
      }
      const code =
        error instanceof HttpException
          ? error.message
          : 'EXTRACTION_UNAVAILABLE';
      if (!res.destroyed) {
        if (res.headersSent)
          res.end(
            `event: error\ndata: ${JSON.stringify({ v: 1, requestId, seq: seq + 1, type: 'error', code, retryable: status >= 500 })}\n\n`,
          );
        else {
          if (status === 429) res.set('Retry-After', '60');
          res
            .status(status)
            .json({ code, retryable: status >= 500 || status === 429 });
        }
      }
    } finally {
      clearTimeout(deadline);
      res.removeListener('close', abort);
    }
  }
}
