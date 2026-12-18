import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { CurrentPartner } from '../auth/decorators/current-partner.decorator.js';
import { RequireScopes } from '../auth/decorators/require-scopes.decorator.js';
import { PartnerAuthGuard } from '../auth/guards/partner-auth.guard.js';
import { ScopesGuard } from '../auth/guards/scopes.guard.js';
import { MembersService } from '../../identity/members.service.js';
import { VerifiedEnrollmentDto } from '../../identity/enrollment.dto.js';
import { EnrollmentVerificationService } from '../../identity/enrollment-verification.service.js';
import {
  EnrollmentOtpRequestDto,
  EnrollmentOtpVerifyDto,
} from '../../identity/enrollment-otp.dto.js';
import { withEnrollmentRetryAfter } from '../../identity/enrollment-http.js';

@Controller('midas/v1/customers')
@UseGuards(PartnerAuthGuard, ScopesGuard)
@RequireScopes('customers:create')
export class CustomersController {
  constructor(
    private readonly verification: EnrollmentVerificationService,
    private readonly members: MembersService,
  ) {}

  @Post('otp/request')
  @HttpCode(200)
  requestOtp(
    @CurrentPartner() partner: { id: string },
    @Body() input: EnrollmentOtpRequestDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    return withEnrollmentRetryAfter(response, () =>
      this.verification.request(
        { partnerId: partner.id },
        input,
        request.socket.remoteAddress ?? 'unknown',
      ),
    );
  }

  @Post('otp/verify')
  @HttpCode(200)
  verifyOtp(
    @CurrentPartner() partner: { id: string },
    @Body() input: EnrollmentOtpVerifyDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    return withEnrollmentRetryAfter(response, () =>
      this.verification.verify(
        { partnerId: partner.id },
        input,
        request.socket.remoteAddress ?? 'unknown',
      ),
    );
  }

  @Post()
  create(
    @CurrentPartner() partner: { id: string },
    @Body() input: VerifiedEnrollmentDto,
  ) {
    return this.members.enroll(
      { partnerId: partner.id },
      { ...input, vitals: {} },
    );
  }

  @Get(':memberId/points')
  @RequireScopes('points:read')
  getPoints(
    @CurrentPartner() partner: { id: string },
    @Param('memberId') memberId: string,
  ) {
    return this.members.getPartnerCustomerPoints(partner.id, memberId);
  }
}
