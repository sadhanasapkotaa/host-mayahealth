import { RewardsService } from '../rewards/rewards.service.js';
import { memberProfile } from '../identity/member-profile.js';
import {
  GoneException,
  Injectable,
  HttpException,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import { Model } from 'mongoose';

import { Member, MemberDocument } from '../identity/member.schema.js';

import { generateMayaId } from '../identity/mayaid.util.js';
import { maskPhone, normalizePhone } from '../../common/phone.util.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { RefreshTokenService } from '../auth/refresh-token.service.js';

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name);
  constructor(
    @InjectModel(Member.name)
    private readonly memberModel: Model<MemberDocument>,

    private readonly jwtService: JwtService,

    private readonly refreshTokenService: RefreshTokenService,

    private readonly rewardsService: RewardsService,
  ) {}

  async onModuleInit() {
    // legacy aliases must be normalized before otp signup can safely create a unique identity.
    try {
      for await (const member of this.memberModel
        .find({ phone_number: { $exists: true } })
        .select('_id phone_number')
        .lean()
        .cursor()) {
        const normalized = normalizePhone(member.phone_number);
        if (!normalized) {
          // invalid legacy identities cannot overlap a valid otp target, so preserve their records without blocking startup.
          this.logger.warn({
            event: 'otp_ops_alert',
            outcome: 'identity_migration_required',
            memberId: String(member._id),
            phone: maskPhone(member.phone_number),
          });
          continue;
        }
        if (normalized !== member.phone_number) {
          this.logger.error({
            event: 'otp_ops_alert',
            outcome: 'identity_migration_required',
            memberId: String(member._id),
            phone: maskPhone(member.phone_number),
          });
          throw new Error('Identity migration required');
        }
      }
      await this.memberModel.createIndexes();
    } catch {
      throw new Error(
        'Customer identity storage is not ready. Audit phone identities with normalize:member-phones and ensure unique indexes are available.',
      );
    }
  }

  async register(_registerDto: RegisterDto) {
    throw new GoneException('Use SMS verification to continue.');
  }

  async login(_loginDto: LoginDto) {
    throw new GoneException('Use SMS verification to continue.');
  }

  async loginVerifiedPhone(
    phone: string,
    fullName: string,
    verifiedVia: 'sms' | 'whatsapp',
  ) {
    try {
      return await this.completePhoneLogin(phone, fullName, verifiedVia);
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.logger.error({
        event: 'otp_ops_alert',
        outcome: 'account_or_session_storage_unavailable',
      });
      throw new ServiceUnavailableException(
        'Verification is temporarily unavailable. Please try again later.',
      );
    }
  }

  private async completePhoneLogin(
    phone: string,
    fullName: string,
    verifiedVia: 'sms' | 'whatsapp',
  ) {
    let member = await this.memberModel.findOne({ phone_number: phone });
    if (!member) {
      try {
        member = await this.memberModel.create({
          mayaId: generateMayaId(),
          fullName,
          phone_number: phone,
          preferredLanguage: 'en',
          isActive: true,
          phoneVerified: true,
          phone_verified_at: new Date(),
          verified_via: verifiedVia,
        });
      } catch (error) {
        if ((error as { code?: number }).code !== 11000) throw error;
        member = await this.memberModel.findOne({ phone_number: phone });
      }
    }
    if (!member || !member.isActive || member.primaryMemberId) {
      throw new UnauthorizedException('Unable to continue with this account.');
    }
    member = await this.memberModel.findOneAndUpdate(
      { _id: member._id, isActive: true, primaryMemberId: { $exists: false } },
      {
        $set: {
          phoneVerified: true,
          phone_verified_at: new Date(),
          verified_via: verifiedVia,
        },
      },
      { new: true, runValidators: true },
    );
    if (!member)
      throw new UnauthorizedException('Unable to continue with this account.');

    await this.rewardsService.evaluateProfile(member._id.toString());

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

      member: memberProfile(member),
    };
  }

  async refresh(refreshToken: string) {
    const rotatedToken = await this.refreshTokenService.rotate(refreshToken);

    const member = await this.memberModel.findById(rotatedToken.memberId);

    if (!member || !member.isActive || member.primaryMemberId) {
      throw new UnauthorizedException('Account is inactive or does not exist');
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
