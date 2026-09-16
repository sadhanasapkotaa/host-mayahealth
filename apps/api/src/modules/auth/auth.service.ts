import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import { Model } from 'mongoose';
import * as bcrypt from 'bcrypt';

import { Member, MemberDocument } from '../identity/member.schema.js';

import { generateMayaId } from '../identity/mayaid.util.js';
import { normalizePhone } from '../../common/phone.util.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { RefreshTokenService } from '../auth/refresh-token.service.js';

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(Member.name)
    private readonly memberModel: Model<MemberDocument>,

    private readonly jwtService: JwtService,

    private readonly refreshTokenService: RefreshTokenService,
  ) {}

  async register(registerDto: RegisterDto) {
    const phoneNumber = normalizePhone(registerDto.phoneNumber);

    const existingMember = await this.memberModel
      .findOne({ phone_number: phoneNumber })
      .select('+passwordHash');

    if (existingMember) {
      throw new ConflictException(
        'An account with this phone number already exists',
      );
    }

    const passwordHash = await bcrypt.hash(registerDto.password, 12);

    const member = await this.memberModel.create({
      mayaId: generateMayaId(),
      fullName: registerDto.fullName.trim(),
      phone_number: phoneNumber,
      passwordHash,
      preferredLanguage: 'en',
      isActive: true,
    });

    return {
      mayaId: member.mayaId,
      fullName: member.fullName,
      phoneNumber: member.phone_number,
      preferredLanguage: member.preferredLanguage,
    };
  }

  async login(loginDto: LoginDto) {
    const phoneNumber = normalizePhone(loginDto.phoneNumber);

    const member = await this.memberModel
      .findOne({ phone_number: phoneNumber })
      .select('+passwordHash');

    if (!member || !member.passwordHash) {
      throw new UnauthorizedException('Invalid phone number or password');
    }

    const passwordMatches = await bcrypt.compare(
      loginDto.password,
      member.passwordHash,
    );

    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid phone number or password');
    }

    if (!member.isActive) {
      throw new UnauthorizedException('Account is inactive');
    }

    await this.refreshTokenService.revokeAllForMember(member._id.toString());

    const refreshToken = await this.refreshTokenService.create(
      member._id.toString(),
    );

    const payload = {
      sub: member._id.toString(),
      mayaId: member.mayaId,
      sessionId: refreshToken.sessionId,
    };

    const accessToken = await this.jwtService.signAsync(payload);

    return {
      accessToken,
      refreshToken: refreshToken.token,

      member: {
        mayaId: member.mayaId,
        fullName: member.fullName,
        phoneNumber: member.phone_number,
        preferredLanguage: member.preferredLanguage,
      },
    };
  }

  async refresh(refreshToken: string) {
    const rotatedToken = await this.refreshTokenService.rotate(refreshToken);

    const member = await this.memberModel.findById(rotatedToken.memberId);

    if (!member || !member.isActive) {
      throw new UnauthorizedException(
        'Account is inactive or does not exist',
      );
    }

    const payload = {
      sub: member._id.toString(),
      mayaId: member.mayaId,
      sessionId: rotatedToken.sessionId,
    };

    const accessToken = await this.jwtService.signAsync(payload);

    return {
      accessToken,
      refreshToken: rotatedToken.refreshToken,
      refreshTokenExpiresAt: rotatedToken.expiresAt,
    };
  }

  async logout(refreshToken: string) {
    return this.refreshTokenService.revoke(refreshToken);
  }
}