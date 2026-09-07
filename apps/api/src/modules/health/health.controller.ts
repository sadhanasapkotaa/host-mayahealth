import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { HealthService } from './health.service';

interface AuthenticatedRequest extends Request {
  user: {
    memberId: string;
    mayaId: string;
  };
}

@Controller('health')
export class HealthController {
  constructor(
    private readonly healthService: HealthService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Get('overview')
  getOverview(
    @Req() request: AuthenticatedRequest,
  ) {
    return this.healthService.getOverview(
      request.user.memberId,
    );
  }

@UseGuards(JwtAuthGuard)
@Get('records')
getRecords(
  @Req() request: AuthenticatedRequest,
) {
  return this.healthService.getRecords(
    request.user.memberId,
  );
}
@Post('records')
@UseGuards(JwtAuthGuard)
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
}
