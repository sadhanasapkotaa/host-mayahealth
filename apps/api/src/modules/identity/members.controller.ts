import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from '../auth/auth.service.js';
import { ChangePasswordDto } from '../auth/dto/change-password.dto.js';
import { StaffJwtGuard } from '../staff/staff-jwt.guard.js';

import type { Request, Response } from 'express';
import { OtpService, OtpRateLimitException } from '../auth/otp.service.js';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

import { UpdateProfileDto } from '../auth/dto/update-profile.dto.js';

import { MembersService } from './members.service.js';
import { DemoEnrollmentDto } from './demo-enrollment.dto.js';
import { CreateFamilyMemberDto } from './create-family-member.dto.js';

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
  constructor(
    private readonly membersService: MembersService,
    private readonly authService: AuthService,
    private readonly otpService: OtpService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Get('family')
  getFamily(@Req() request: AuthenticatedRequest) {
    return this.membersService.getFamily(request.user.memberId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('family')
  createFamilyMember(
    @Req() request: AuthenticatedRequest,
    @Body() body: CreateFamilyMemberDto,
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
    return this.membersService.getProfile(request.user.memberId);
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
    @Body() body: ChangePasswordDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.changePasswordWithLimits(request, body, response);
  }

  private async changePasswordWithLimits(
    request: AuthenticatedRequest,
    body: ChangePasswordDto,
    response: Response,
  ) {
    try {
      await this.otpService.reserveLogin(
        `member:${request.user.memberId}`,
        request.socket.remoteAddress ?? 'unknown',
      );
      return await this.authService.changePassword(request.user.memberId, body);
    } catch (error) {
      if (error instanceof OtpRateLimitException)
        response.setHeader(
          'Retry-After',
          String((error.getResponse() as { retryAfter: number }).retryAfter),
        );
      throw error;
    }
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
