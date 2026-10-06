import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Staff } from './staff.schema.js';

export interface StaffJwtPayload {
  sub: string;
  staffId: string;
  pharmacyId: string;
  role: 'pharmacist' | 'admin';
}

@Injectable()
export class StaffJwtStrategy extends PassportStrategy(Strategy, 'staff-jwt') {
  constructor(
    config: ConfigService,
    @InjectModel(Staff.name) private readonly staff: Model<Staff>,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_ACCESS_SECRET'),
    });
  }

  async validate(payload: StaffJwtPayload) {
    if (!payload.staffId || !payload.pharmacyId || !payload.role) {
      throw new UnauthorizedException('Invalid staff token');
    }

    const active = await this.staff.exists({
      staffId: payload.staffId,
      pharmacyId: payload.pharmacyId,
      role: payload.role,
      isActive: true,
    });
    if (!active) throw new UnauthorizedException('Staff access revoked');
    return payload;
  }
}
