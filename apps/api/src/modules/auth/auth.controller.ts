import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { PasswordActionDto } from './dto/password-action.dto.js';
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
    return this.withRetryAfter(response, async () => {
      const eligible = await this.authService.canRequestOtp(
        body.phoneNumber,
        body.purpose,
      );
      return this.otpService.request(
        body,
        request.socket.remoteAddress ?? 'unknown',
        eligible,
      );
    });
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
      return this.authService.authorizePassword(verified);
    });
  }

  @Post('register')
  register(@Body() body: PasswordActionDto) {
    return this.authService.completePassword(body, 'register');
  }

  @HttpCode(HttpStatus.OK)
  @Post('password/setup')
  setupPassword(@Body() body: PasswordActionDto) {
    return this.authService.completePassword(body, 'password_setup');
  }

  @HttpCode(HttpStatus.OK)
  @Post('password/reset')
  resetPassword(@Body() body: PasswordActionDto) {
    return this.authService.completePassword(body, 'password_reset');
  }

  @HttpCode(HttpStatus.OK)
  @Post('login')
  login(
    @Body() body: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.withRetryAfter(response, async () => {
      await this.otpService.reserveLogin(
        body.phoneNumber,
        request.socket.remoteAddress ?? 'unknown',
      );
      return this.authService.login(body);
    });
  }

  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @Post('password/change')
  changePassword(
    @Body() body: ChangePasswordDto,
    @Req() request: Request & { user: { memberId: string } },
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.withRetryAfter(response, async () => {
      await this.otpService.reserveLogin(
        `member:${request.user.memberId}`,
        request.socket.remoteAddress ?? 'unknown',
      );
      return this.authService.changePassword(request.user.memberId, body);
    });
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
