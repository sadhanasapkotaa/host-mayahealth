import { VitalsService, validateVitals } from '../identity/vitals.service.js';
import {
  BadRequestException,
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
import { MemberOrStaffAuthGuard } from '../auth/guards/member-or-staff-auth.guard.js';
import { StaffJwtGuard } from '../staff/staff-jwt.guard.js';
import { VisitService } from './visit.service.js';
import type { CreateVisit } from '@mayahealth/types/visit';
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
    private readonly vitals: VitalsService,
    private readonly visits: VisitService,
    private readonly healthService: HealthService,
    private readonly medicationOcrService: MedicationOcrService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Get('vitals')
  getVitals(@Req() request: AuthenticatedRequest) {
    return this.vitals.get(request.user.memberId);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('vitals')
  updateVitals(@Req() request: AuthenticatedRequest, @Body() body: unknown) {
    return this.vitals.update(request.user.memberId, body, 'customer');
  }

  @UseGuards(StaffJwtGuard)
  @Get('members/:memberId/vitals')
  getMemberVitals(@Param('memberId') id: string) {
    return this.vitals.get(id);
  }

  @UseGuards(StaffJwtGuard)
  @Patch('members/:memberId/vitals')
  updateMemberVitals(@Param('memberId') id: string, @Body() body: unknown) {
    return this.vitals.update(id, body, 'pharmacist');
  }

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

  @UseGuards(StaffJwtGuard)
  @Get('members/:memberId/recent-health-check')
  getRecentHealthCheck(@Param('memberId') memberId: string) {
    return this.healthService.getRecentHealthCheck(memberId);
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
    return this.healthService.createRecord(request.user.memberId, {
      title: body.title,
      type: body.type,
      notes: body.notes,
      recordDate: body.recordDate ? new Date(body.recordDate) : undefined,
    });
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
    @Body()
    body: {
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
    return this.healthService.updateMedication(request.user.memberId, id, body);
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

  // Member web app and pharmacist app both upload here.
  @UseGuards(MemberOrStaffAuthGuard)
  @Post('medications/ocr')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 2 * 1024 * 1024, files: 1 },
    }),
  )
  ocrMedication(@UploadedFile() file: Express.Multer.File) {
    return this.medicationOcrService.processPrescription(file);
  }
  @UseGuards(StaffJwtGuard)
  @Post('medications/parse-prescription')
  parsePrescription(@Body() body: { prescriptionNotes?: string }) {
    return this.medicationOcrService.parsePrescriptionText(
      body.prescriptionNotes ?? '',
    );
  }

  @UseGuards(StaffJwtGuard)
  @Post('screenings')
  async createScreening(
    @Req() request: StaffRequest,
    @Body()
    body: {
      memberId: string;
      hospitalId?: string;
      hospitalName?: string;
      doctorName?: string;
      diagnosticNotes?: string;
      prescriptionNotes?: string;
      clinicalEligible?: boolean;
      measurements?: Record<string, string>;
      vitals?: import('@mayahealth/types/customer').VitalsUpdate;
    },
  ) {
    const measurements = body.measurements ?? {};
    const notes = Object.entries(measurements)
      .filter(([, value]) => value !== undefined && value !== '')
      .map(([key, value]) => `${key}: ${value}`)
      .join('; ');
    const numericValue = (key: string) => {
      const value = measurements[key];
      if (!value) return undefined;
      const parsed = Number.parseFloat(value);
      return Number.isFinite(parsed) ? parsed : undefined;
    };

    const legacyVitals = Object.fromEntries(
      ['systolic', 'diastolic', 'pulse', 'randomBloodSugar', 'spo2', 'weight']
        .map((key) => [key, numericValue(key)])
        .filter(([, value]) => value !== undefined),
    );
    if (measurements.bloodPressure && legacyVitals.systolic === undefined) {
      const bp = measurements.bloodPressure.match(
        /^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)(?:\s*mmHg)?$/,
      );
      if (!bp) throw new BadRequestException('Invalid blood pressure');
      legacyVitals.systolic = Number(bp[1]);
      legacyVitals.diastolic = Number(bp[2]);
    }
    const values = validateVitals(body.vitals ?? legacyVitals);
    await this.vitals.update(body.memberId, values, 'pharmacist');
    return this.healthService.createRecord(body.memberId, {
      title: 'Pharmacist health screening',
      staffId: request.user.staffId,
      pharmacyId: request.user.pharmacyId,
      clinicalEligible: body.clinicalEligible === true,
      type: 'health-check',
      notes,
      hospitalId: body.hospitalId,
      hospitalName: body.hospitalName,
      doctorName: body.doctorName,
      ...values,
      diagnosticNotes: body.diagnosticNotes,
      prescriptionNotes: body.prescriptionNotes,
      recordDate: new Date(),
    });
  }

  @Get('members/:memberId/visits')
  @UseGuards(StaffJwtGuard)
  customerVisits(@Param('memberId') memberId: string) {
    return this.visits.customer(memberId);
  }

  @Post('visits')
  @UseGuards(StaffJwtGuard)
  createVisit(@Req() request: StaffRequest, @Body() dto: CreateVisit) {
    return this.visits.save(request.user, dto);
  }

  @Post('purchases')
  @UseGuards(StaffJwtGuard)
  createPurchase(@Req() request: StaffRequest, @Body() dto: CreatePurchaseDto) {
    return this.healthService.createPurchase(request.user, dto);
  }

  @UseGuards(StaffJwtGuard)
  @Get('dashboard/activity')
  getDashboardActivity(@Req() request: StaffRequest) {
    return this.healthService.getDashboardActivity(request.user.pharmacyId);
  }

  @UseGuards(StaffJwtGuard)
  @Get('dashboard/stats')
  getDashboardStats(@Req() request: StaffRequest) {
    return this.healthService.getDashboardStats(request.user.pharmacyId);
  }
}
