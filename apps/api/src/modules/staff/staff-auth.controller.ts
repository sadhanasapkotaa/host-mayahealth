import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { StaffAuthService } from './staff-auth.service.js';
import { StaffLoginDto, StaffRegisterDto } from './dto/staff-auth.dto.js';

@Controller('staff-auth')
export class StaffAuthController {
  constructor(private readonly staffAuthService: StaffAuthService) {}

  @Post('register')
  register(@Body() dto: StaffRegisterDto) {
    return this.staffAuthService.register(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() dto: StaffLoginDto) {
    return this.staffAuthService.login(dto);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  refresh(@Body('refreshToken') refreshToken: string) {
    return this.staffAuthService.refresh(refreshToken);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@Body('refreshToken') refreshToken: string) {
    return this.staffAuthService.logout(refreshToken);
  }
}
