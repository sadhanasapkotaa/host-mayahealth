import {
  Body,
  Controller,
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
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { MemberPrescriptionLimitGuard } from './member-prescription.controller.js';
import { ReportService } from './report.service.js';

@Controller('health/reports')
export class ReportController {
  constructor(private readonly reports: ReportService) {}

  @Post('extract')
  @UseGuards(JwtAuthGuard, MemberPrescriptionLimitGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: {
        fileSize: 10 * 1024 * 1024,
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
    @Req() req: Request & { user: { memberId: string } },
    @Res({ passthrough: true }) res: Response,
  ) {
    res.set('Cache-Control', 'no-store');
    // Finish saving even if the client disconnects; a retry returns the saved record.
    return this.reports.extract(req.user.memberId, file, body);
  }
}
