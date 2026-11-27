import {
  Body,
  Controller,
  Get,
  Header,
  Res,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { StaffJwtGuard } from '../staff/staff-jwt.guard.js';

import type { Request, Response } from 'express';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

import { UpdateProfileDto } from '../auth/dto/update-profile.dto.js';

import { MembersService } from './members.service.js';
import { MemberCardService } from './member-card.service.js';
import { EnrollmentDto } from './enrollment.dto.js';
import { EnrollmentVerificationService } from './enrollment-verification.service.js';
import {
  EnrollmentOtpRequestDto,
  EnrollmentOtpVerifyDto,
} from './enrollment-otp.dto.js';
import { OtpRateLimitException } from '../auth/otp.service.js';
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
  @Post('enroll')
  enroll(
    @Req() request: Request & { user: { staffId: string; pharmacyId: string } },
    @Body() body: EnrollmentDto,
  ) {
    return this.membersService.enroll(request.user, body);
  }
  constructor(
    private readonly membersService: MembersService,
    private readonly enrollment: EnrollmentVerificationService,
    private readonly memberCard: MemberCardService,
  ) {}

  private async retryAfter<T>(response: Response, work: () => Promise<T>) {
    try {
      return await work();
    } catch (error) {
      if (error instanceof OtpRateLimitException)
        response.setHeader(
          'Retry-After',
          String((error.getResponse() as { retryAfter: number }).retryAfter),
        );
      throw error;
    }
  }
  @UseGuards(StaffJwtGuard)
  @HttpCode(200)
  @Post('enrollment/otp/request')
  requestEnrollmentOtp(
    @Req() request: Request & { user: { staffId: string; pharmacyId: string } },
    @Body() body: EnrollmentOtpRequestDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.retryAfter(response, () =>
      this.enrollment.request(
        request.user,
        body,
        request.socket.remoteAddress ?? 'unknown',
      ),
    );
  }
  @UseGuards(StaffJwtGuard)
  @HttpCode(200)
  @Post('enrollment/otp/verify')
  verifyEnrollmentOtp(
    @Req() request: Request & { user: { staffId: string; pharmacyId: string } },
    @Body() body: EnrollmentOtpVerifyDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.retryAfter(response, () =>
      this.enrollment.verify(
        request.user,
        body,
        request.socket.remoteAddress ?? 'unknown',
      ),
    );
  }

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

  // The URL the member's QR code encodes: a short-lived signed link to their
  // health card page on the web app.
  @UseGuards(JwtAuthGuard)
  @Post('me/card-link')
  @HttpCode(200)
  createCardLink(@Req() request: AuthenticatedRequest) {
    return this.memberCard.createLink(request.user.memberId);
  }

  // Public on purpose: opened by whoever scans the QR code. Access is
  // controlled by the signed, expiring token in the URL.
  @Get('card/:token')
  @Header('Cache-Control', 'no-store')
  getCard(@Param('token') token: string) {
    return this.memberCard.getCard(token);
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
