import {
  BadRequestException,
  Body,
  Controller,
  Injectable,
  Post,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import type { Request, Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { PrescriptionLimitGuard } from './prescription.controller.js';
import {
  PrescriptionService,
  type PrescriptionActor,
} from './prescription.service.js';

type MemberRequest = Request & { user: { memberId: string } };
export function memberPrescriptionActor(memberId: string): PrescriptionActor {
  return { staffId: `member:${memberId}`, pharmacyId: 'member-portal' };
}

@Injectable()
export class MemberPrescriptionLimitGuard extends PrescriptionLimitGuard {
  constructor(prescriptions: PrescriptionService) {
    super(prescriptions);
  }
  protected actor(req: Request): PrescriptionActor {
    return memberPrescriptionActor((req as MemberRequest).user.memberId);
  }
}

@Controller('health/member-prescriptions')
export class MemberPrescriptionController {
  constructor(
    private readonly prescriptions: PrescriptionService,
    private readonly config: ConfigService,
  ) {}

  @Post('extract')
  @UseGuards(JwtAuthGuard, MemberPrescriptionLimitGuard)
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
    @Req() req: MemberRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (body.sampleKind !== 'synthetic')
      throw new BadRequestException('SYNTHETIC_ONLY');
    const controller = new AbortController();
    const abort = () => controller.abort();
    const modelTimeoutMs =
      this.config.get<number>('PRESCRIPTION_MEMBER_MODEL_TIMEOUT_MS') ?? 20_000;
    const deadline = setTimeout(abort, modelTimeoutMs + 5_000);
    res.once('close', abort);
    let requestId = '';
    try {
      const result = await this.prescriptions.extract(
        file,
        memberPrescriptionActor(req.user.memberId),
        body,
        controller.signal,
        (event) => {
          requestId = event.requestId;
        },
        modelTimeoutMs,
      );
      res.set('Cache-Control', 'no-store');
      return { v: 1 as const, requestId, result };
    } finally {
      clearTimeout(deadline);
      res.removeListener('close', abort);
    }
  }
}
