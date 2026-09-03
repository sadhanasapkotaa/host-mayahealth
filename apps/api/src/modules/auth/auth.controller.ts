import { Body, Controller, HttpCode, HttpStatus, Post, } from '@nestjs/common';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { LogoutDto } from './dto/logout.dto';

import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';


@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
  ) {}

  @Post('register')
  register(@Body() registerDto: RegisterDto) {
    return this.authService.register(registerDto);
  }
  @HttpCode(HttpStatus.OK)
  @Post('login')
  login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto);
  }
@HttpCode(HttpStatus.OK)
@Post('refresh')
refresh(@Body() refreshTokenDto: RefreshTokenDto) {
  return this.authService.refresh(
    refreshTokenDto.refreshToken,
  );
}
@HttpCode(HttpStatus.OK)
@Post('logout')
logout(@Body() logoutDto: LogoutDto) {
  return this.authService.logout(
    logoutDto.refreshToken,
  );
}

}