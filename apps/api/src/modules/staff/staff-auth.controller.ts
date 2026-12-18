import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { Request } from 'express';

import {
  StaffAuthService,
  StaffAuthUser,
} from './staff-auth.service.js';

import {
  AddStaffDto,
  ChangePasswordDto,
  CreateManagedStaffDto,
  UpdateCampaignPublisherDto,
  UpdateManagedStaffDto,
  StaffLoginDto,
  StaffTokenDto,
  StaffPreferencesDto,
} from './dto/staff-auth.dto.js';

import { StaffJwtGuard } from './staff-jwt.guard.js';

type StaffRequest = Request & {
  user: StaffAuthUser;
};

@Controller('staff-auth')
export class StaffAuthController {
  constructor(
    private readonly staffAuthService: StaffAuthService,
  ) {}

  @Get('preferences')
  @UseGuards(StaffJwtGuard)
  preferences(@Req() request: StaffRequest) {
    return this.staffAuthService.preferences(request.user);
  }

  @Patch('preferences')
  @UseGuards(StaffJwtGuard)
  updatePreferences(@Req() request: StaffRequest, @Body() dto: StaffPreferencesDto) {
    return this.staffAuthService.updatePreferences(request.user, dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() dto: StaffLoginDto) {
    return this.staffAuthService.login(dto);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  refresh(@Body() dto: StaffTokenDto) {
    return this.staffAuthService.refresh(dto.refreshToken);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@Body() dto: StaffTokenDto) {
    return this.staffAuthService.logout(dto.refreshToken);
  }

  @Post('change-password')
  @UseGuards(StaffJwtGuard)
  @HttpCode(HttpStatus.OK)
  changePassword(
    @Req() request: StaffRequest,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.staffAuthService.changePassword(
      request.user,
      dto,
    );
  }

  @Get('managed-staff')
  @UseGuards(StaffJwtGuard)
  listManagedStaff(@Req() request: StaffRequest) {
    return this.staffAuthService.listManagedStaff(request.user);
  }

  @Post('managed-staff')
  @UseGuards(StaffJwtGuard)
  createManagedStaff(@Req() request: StaffRequest, @Body() dto: CreateManagedStaffDto) {
    return this.staffAuthService.createManagedStaff(request.user, dto);
  }

  @Patch('managed-staff/:staffId')
  @UseGuards(StaffJwtGuard)
  updateManagedStaff(
    @Req() request: StaffRequest,
    @Param('staffId') staffId: string,
    @Body() dto: UpdateManagedStaffDto,
  ) {
    return this.staffAuthService.updateManagedStaff(request.user, staffId, dto);
  }

  @Patch('managed-staff/:staffId/campaign-publisher')
  @UseGuards(StaffJwtGuard)
  updateCampaignPublisher(
    @Req() request: StaffRequest,
    @Param('staffId') staffId: string,
    @Body() dto: UpdateCampaignPublisherDto,
  ) {
    return this.staffAuthService.updateCampaignPublisher(request.user, staffId, dto.enabled);
  }

  @Post('staff')
  @UseGuards(StaffJwtGuard)
  addStaff(
    @Req() request: StaffRequest,
    @Body() dto: AddStaffDto,
  ) {
    return this.staffAuthService.addStaff(
      request.user,
      dto,
    );
  }

  @Get('staff')
  @UseGuards(StaffJwtGuard)
  listStaff(@Req() request: StaffRequest) {
    return this.staffAuthService.listStaff(
      request.user,
    );
  }

  /**
   * Get active medicines for a member.
   *
   * Used by the pharmacist/staff application after
   * searching for a member.
   */
  @Get('member/:memberId/medications')
  @UseGuards(StaffJwtGuard)
  getMemberMedications(
    @Param('memberId') memberId: string,
  ) {
    return this.staffAuthService.getMemberMedications(
      memberId,
    );
  }
}
