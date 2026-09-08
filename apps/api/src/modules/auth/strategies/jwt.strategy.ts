import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { RefreshTokenService } from '../refresh-token.service.js';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
  private readonly configService: ConfigService,
  private readonly refreshTokenService: RefreshTokenService,
) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),

      ignoreExpiration: false,

      secretOrKey:
        configService.getOrThrow<string>('JWT_SECRET'),
    });
  }

async validate(payload: {
  sub: string;
  mayaId: string;
  sessionId: string;
}) {
  await this.refreshTokenService.validateSession(
    payload.sub,
    payload.sessionId,
  );

  return {
    memberId: payload.sub,
    mayaId: payload.mayaId,
    sessionId: payload.sessionId,
  };
}
}