import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { StaffJwtGuard } from '../staff/staff-jwt.guard.js';

import { Request } from 'express';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

import { UpdateProfileDto } from '../auth/dto/update-profile.dto.js';
import { ChangePasswordDto } from '../auth/dto/change-password.dto.js';

import { MembersService } from './members.service.js';
import { DemoEnrollmentDto } from './demo-enrollment.dto.js';

interface AuthenticatedRequest extends Request {
  user: {
    memberId: string;
    mayaId: string;
  };
}

@Controller('members')
export class MembersController {
  @UseGuards(StaffJwtGuard)
  @Post('demo-enroll')
  enrollDemo(
    @Req() request: Request & { user: { staffId: string; pharmacyId: string } },
    @Body() body: DemoEnrollmentDto,
  ) {
    return this.membersService.enrollDemo(request.user, body);
  }
  constructor(private readonly membersService: MembersService) {}

  @UseGuards(JwtAuthGuard)
  @Get('family')
  getFamily(@Req() request: AuthenticatedRequest) {
    return this.membersService.getFamily(request.user.memberId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('family')
  createFamilyMember(
    @Req() request: AuthenticatedRequest,
    @Body()
    body: {
      fullName: string;
      email: string;
      relationship: string;
      phone?: string;
      dateOfBirth?: string;
    },
  ) {
    return this.membersService.createFamilyMember(request.user.memberId, body);
  }

  @UseGuards(JwtAuthGuard)
  @Post('family/:id/resend-invite')
  resendFamilyInvite(
    @Req() request: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.membersService.resendFamilyInvite(request.user.memberId, id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  getMe(@Req() request: AuthenticatedRequest) {
    return {
      memberId: request.user.memberId,
      mayaId: request.user.mayaId,
    };
  }

  @UseGuards(JwtAuthGuard)
  @Patch('me')
  updateProfile(
    @Req() request: AuthenticatedRequest,
    @Body() updateProfileDto: UpdateProfileDto,
  ) {
    return this.membersService.updateProfile(
      request.user.memberId,
      updateProfileDto,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post('me/change-password')
  changePassword(
    @Req() request: AuthenticatedRequest,
    @Body() changePasswordDto: ChangePasswordDto,
  ) {
    return this.membersService.changePassword(
      request.user.memberId,
      changePasswordDto,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Patch('me/deactivate')
  deactivateAccount(@Req() request: AuthenticatedRequest) {
    return this.membersService.deactivateAccount(request.user.memberId);
  }

  @UseGuards(StaffJwtGuard)
  @Get('lookup')
  lookupByPhone(@Query('phone') phone: string) {
    return this.membersService.lookupByPhone(phone);
  }
}
