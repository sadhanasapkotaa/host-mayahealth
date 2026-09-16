import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { ExtractJwt, Strategy } from 'passport-jwt';

export interface StaffJwtPayload {
  sub: string;
  staffId: string;
  pharmacyId: string;
  role: 'pharmacist' | 'admin';
}

@Injectable()
export class StaffJwtStrategy extends PassportStrategy(Strategy, 'staff-jwt') {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey:
        config.get<string>('JWT_ACCESS_SECRET') ||
        'STAFF_AUTH_NOT_CONFIGURED',
    });
  }

  async validate(payload: StaffJwtPayload) {
    if (!payload.staffId || !payload.pharmacyId || !payload.role) {
      throw new UnauthorizedException('Invalid staff token');
    }

    // TODO: load the active staff record and enforce pharmacy/role status from MongoDB.
    return payload;
  }
}