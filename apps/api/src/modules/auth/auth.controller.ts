import {
  Body,
  Controller,
  GoneException,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import { LogoutDto } from './dto/logout.dto.js';

import { AuthService } from './auth.service.js';
import { RequestOtpDto, VerifyOtpDto } from './dto/otp.dto.js';
import { OtpRateLimitException, OtpService } from './otp.service.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly otpService: OtpService,
  ) {}

  private async withRetryAfter<T>(response: Response, work: () => Promise<T>) {
    try {
      return await work();
    } catch (error) {
      if (error instanceof OtpRateLimitException) {
        response.setHeader(
          'Retry-After',
          String((error.getResponse() as { retryAfter: number }).retryAfter),
        );
      }
      throw error;
    }
  }

  @HttpCode(HttpStatus.OK)
  @Post('otp/request')
  requestOtp(
    @Body() body: RequestOtpDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    // forwarded headers are untrusted until a deployment-specific proxy policy is configured.
    return this.withRetryAfter(response, () =>
      this.otpService.request(body, request.socket.remoteAddress ?? 'unknown'),
    );
  }

  @HttpCode(HttpStatus.OK)
  @Post('otp/verify')
  verifyOtp(
    @Body() body: VerifyOtpDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.withRetryAfter(response, async () => {
      const verified = await this.otpService.verify(
        body,
        request.socket.remoteAddress ?? 'unknown',
      );
      return this.authService.loginVerifiedPhone(
        verified.phone,
        verified.fullName,
        verified.verifiedVia,
      );
    });
  }

  @Post('register')
  register() {
    throw new GoneException('Use SMS verification to continue.');
  }

  @HttpCode(HttpStatus.OK)
  @Post('login')
  login() {
    throw new GoneException('Use SMS verification to continue.');
  }

  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  refresh(@Body() refreshTokenDto: RefreshTokenDto) {
    return this.authService.refresh(refreshTokenDto.refreshToken);
  }

  @HttpCode(HttpStatus.OK)
  @Post('logout')
  logout(@Body() logoutDto: LogoutDto) {
    return this.authService.logout(logoutDto.refreshToken);
  }
}
