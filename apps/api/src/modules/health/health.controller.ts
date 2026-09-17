import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Request } from 'express';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { StaffJwtGuard } from '../staff/staff-jwt.guard.js';
import { HealthService } from './health.service.js';
import { MedicationOcrService } from './medication-ocr.service.js';
import { CreatePurchaseDto } from './dto/create-purchase.dto.js';

interface AuthenticatedRequest extends Request {
  user: {
    memberId: string;
    mayaId: string;
  };
}
type StaffRequest = Request & {
  user: {
    staffId: string;
    pharmacyId: string;
    role: 'pharmacist' | 'admin';
  };
};

@Controller('health')
export class HealthController {
  constructor(
    private readonly healthService: HealthService,
    private readonly medicationOcrService: MedicationOcrService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Get('overview')
  getOverview(@Req() request: AuthenticatedRequest) {
    return this.healthService.getOverview(request.user.memberId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('records')
  getRecords(@Req() request: AuthenticatedRequest) {
    return this.healthService.getRecords(request.user.memberId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('records')
  createRecord(
    @Req() request: AuthenticatedRequest,
    @Body()
    body: {
      title: string;
      type?: string;
      notes?: string;
      recordDate?: string;
    },
  ) {
    return this.healthService.createRecord(
      request.user.memberId,
      {
        title: body.title,
        type: body.type,
        notes: body.notes,
        recordDate: body.recordDate
          ? new Date(body.recordDate)
          : undefined,
      },
    );
  }

  @UseGuards(JwtAuthGuard)
  @Get('rewards')
  getRewards(@Req() request: AuthenticatedRequest) {
    return this.healthService.getRewards(request.user.memberId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('support/tickets')
  getSupportTickets(@Req() request: AuthenticatedRequest) {
    return this.healthService.getSupportTickets(request.user.memberId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('support/tickets')
  createSupportTicket(
    @Req() request: AuthenticatedRequest,
    @Body() body: {
      subject: string;
      message: string;
      category: string;
      priority?: string;
    },
  ) {
    return this.healthService.createSupportTicket(request.user.memberId, body);
  }

  @UseGuards(JwtAuthGuard)
  @Get('medications')
  getMedications(@Req() request: AuthenticatedRequest) {
    return this.healthService.getMedications(request.user.memberId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('medications')
  createMedication(
    @Req() request: AuthenticatedRequest,
    @Body() body: Record<string, unknown>,
  ) {
    return this.healthService.createMedication(request.user.memberId, body);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('medications/:id')
  updateMedication(
    @Req() request: AuthenticatedRequest,
    @Body() body: Record<string, unknown>,
    @Param('id') id: string,
  ) {
    return this.healthService.updateMedication(
      request.user.memberId,
      id,
      body,
    );
  }

  // NEW: Delete medication endpoint
  @UseGuards(JwtAuthGuard)
  @Delete('medications/:id')
  deleteMedication(
    @Req() request: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.healthService.deleteMedication(request.user.memberId, id);
  }

  @UseGuards(StaffJwtGuard)
  @Post('medications/ocr')
  @UseInterceptors(FileInterceptor('file'))
  ocrMedication(@UploadedFile() file: Express.Multer.File) {
    return this.medicationOcrService.processPrescription(file);
  }
  @UseGuards(StaffJwtGuard)
  @Post('screenings')
  createScreening(@Body() body: {
    memberId: string;
    measurements: Record<string, string>;
  }) {
    const notes = Object.entries(body.measurements ?? {})
      .filter(([, value]) => value !== undefined && value !== '')
      .map(([key, value]) => `${key}: ${value}`)
      .join('; ');

    return this.healthService.createRecord(body.memberId, {
      title: 'Pharmacist health screening',
      type: 'health-check',
      notes,
      recordDate: new Date(),
    });
  }

  @Post('purchases')
    @UseGuards(StaffJwtGuard)
    createPurchase(
      @Req() request: StaffRequest,
      @Body() dto: CreatePurchaseDto,
    ) {
      return this.healthService.createPurchase(
        request.user,
        dto,
      );
    }

  
}
