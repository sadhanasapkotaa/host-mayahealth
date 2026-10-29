import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Member, type MemberDocument } from '../../identity/member.schema.js';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { RefreshTokenService } from '../refresh-token.service.js';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    @InjectModel(Member.name) private readonly members: Model<MemberDocument>,
    private readonly configService: ConfigService,
    private readonly refreshTokenService: RefreshTokenService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),

      ignoreExpiration: false,

      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: {
    sub: string;
    mayaId: string;
    sessionId: string;
    passwordVersion?: number;
  }) {
    await this.refreshTokenService.validateSession(
      payload.sub,
      payload.sessionId,
    );

    const member = await this.members.findById(payload.sub);
    if (
      !member ||
      !member.isActive ||
      member.primaryMemberId ||
      (member.passwordVersion ?? 0) !== (payload.passwordVersion ?? 0)
    ) {
      throw new UnauthorizedException(
        'Session has expired. Please log in again.',
      );
    }
    return {
      memberId: payload.sub,
      mayaId: payload.mayaId,
      sessionId: payload.sessionId,
    };
  }
}
