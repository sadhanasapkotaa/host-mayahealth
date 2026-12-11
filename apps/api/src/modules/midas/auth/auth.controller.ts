import {
  Body,
  Controller,
  HttpCode,
  Post,
  Req,
  UseFilters,
  ValidationPipe,
  HttpException,
  Catch,
  type ExceptionFilter,
  type ArgumentsHost,
} from '@nestjs/common';
import type { Response } from 'express';
import { AuthService } from './auth.service.js';
import { TokenRequestDto } from './dto/token-request.dto.js';
import type { MidasRequest } from './token-audit.js';
import { MidasRateLimit } from './token-limits.js';

@Catch(HttpException)
class TokenErrors implements ExceptionFilter {
  catch(error: HttpException, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    if (error instanceof MidasRateLimit)
      res.set('Retry-After', String(error.retryAfter));
    const status = error.getStatus();
    const body = error.getResponse();
    const malformed =
      status === 400 &&
      (body as { error?: string }).error !== 'unsupported_grant_type';
    res.status(status).json(malformed ? { error: 'invalid_request' } : body);
  }
}

@Controller('midas/v1/auth')
@UseFilters(TokenErrors)
export class AuthController {
  constructor(private readonly auth: AuthService) {}
  @Post('token')
  @HttpCode(200)
  token(
    @Body(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
    dto: TokenRequestDto,
    @Req() req: MidasRequest,
  ) {
    return this.auth.exchange(dto, req.midasAudit);
  }
}
