import { RewardsService } from '../rewards/rewards.service.js';
import { memberProfile } from '../identity/member-profile.js';
import {
  BadRequestException,
  Injectable,
  Logger,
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
import type { OtpPurpose } from '@mayahealth/types/customer';
import { validNewPassword } from '@mayahealth/types/password';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'node:crypto';
import {
  PasswordAction,
  type PasswordActionDocument,
} from './password-action.schema.js';
import { PasswordActionDto } from './dto/password-action.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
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
    @InjectModel(PasswordAction.name)
    private readonly actions: Model<PasswordActionDocument>,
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
      await this.actions.createIndexes();
    } catch {
      throw new Error(
        'Customer identity storage is not ready. Audit phone identities with normalize:member-phones and ensure unique indexes are available.',
      );
    }
  }

  private eligible(member: MemberDocument | null) {
    return Boolean(member?.isActive && !member.primaryMemberId);
  }

  private needsSetup(member: MemberDocument) {
    return !member.passwordHash || !member.phoneVerified;
  }

  async canRequestOtp(phone: string, purpose: OtpPurpose) {
    const member = await this.memberModel
      .findOne({ phone_number: phone })
      .select('+passwordHash');
    if (!member) return purpose === 'register';
    if (!this.eligible(member)) return false;
    return purpose === 'password_reset' || this.needsSetup(member);
  }

  async authorizePassword(verified: {
    phone: string;
    purpose: OtpPurpose;
    fullName?: string;
    verifiedVia: 'sms' | 'whatsapp';
  }) {
    const member = await this.memberModel
      .findOne({ phone_number: verified.phone })
      .select('+passwordHash');
    if (
      member
        ? !this.eligible(member) ||
          (verified.purpose !== 'password_reset' && !this.needsSetup(member))
        : verified.purpose !== 'register'
    ) {
      throw new UnauthorizedException('Unable to continue with this account.');
    }
    const actionToken = randomBytes(32).toString('hex');
    await this.actions.create({
      tokenHash: createHash('sha256').update(actionToken).digest('hex'),
      ...verified,
      memberId: member ? String(member._id) : undefined,
      previousPasswordHash: member?.passwordHash,
      expiresAt: new Date(Date.now() + 10 * 60_000),
    });
    return { actionToken, expiresIn: 600 };
  }

  async completePassword(input: PasswordActionDto, purpose: OtpPurpose) {
    if (!validNewPassword(input.password)) {
      throw new BadRequestException(
        'Use at least 12 characters and no more than 72 UTF-8 bytes.',
      );
    }
    // Atomic deletion makes grants single-use, including concurrent submissions.
    const grant = await this.actions
      .findOneAndDelete({
        tokenHash: createHash('sha256').update(input.actionToken).digest('hex'),
        purpose,
        expiresAt: { $gt: new Date() },
      })
      .select('+previousPasswordHash');
    if (!grant)
      throw new UnauthorizedException(
        'Password verification expired or already used. Please verify your phone again.',
      );
    const passwordHash = await bcrypt.hash(input.password, 12);
    let member: MemberDocument | null;
    if (!grant.memberId) {
      if (purpose !== 'register' || !grant.fullName)
        throw new UnauthorizedException(
          'Unable to continue with this account.',
        );
      try {
        member = await this.memberModel.create({
          mayaId: generateMayaId(),
          fullName: grant.fullName,
          phone_number: grant.phone,
          preferredLanguage: 'en',
          isActive: true,
          phoneVerified: true,
          phone_verified_at: new Date(),
          verified_via: grant.verifiedVia,
          passwordHash,
          passwordVersion: 1,
        });
      } catch (error) {
        if ((error as { code?: number }).code === 11000)
          throw new UnauthorizedException(
            'Unable to continue with this account.',
          );
        throw error;
      }
    } else {
      const current = await this.memberModel
        .findById(grant.memberId)
        .select('+passwordHash');
      if (
        !current ||
        !this.eligible(current) ||
        current.phone_number !== grant.phone ||
        (purpose !== 'password_reset' && !this.needsSetup(current))
      ) {
        throw new UnauthorizedException(
          'Unable to continue with this account.',
        );
      }
      member = await this.memberModel.findOneAndUpdate(
        {
          _id: grant.memberId,
          phone_number: grant.phone,
          isActive: true,
          primaryMemberId: { $exists: false },
          passwordHash: grant.previousPasswordHash ?? null,
        },
        {
          $set: {
            passwordHash,
            phoneVerified: true,
            phone_verified_at: new Date(),
            verified_via: grant.verifiedVia,
          },
          $inc: { passwordVersion: 1 },
        },
        { returnDocument: 'after', runValidators: true },
      );
      if (!member)
        throw new UnauthorizedException(
          'Password verification expired or already used. Please verify your phone again.',
        );
    }
    await this.refreshTokenService.revokeAllForMember(String(member._id));
    if (purpose === 'password_reset') return { success: true };
    await this.rewardsService.evaluateProfile(String(member._id));
    return this.issueSession(member);
  }

  async login(input: LoginDto) {
    const member = await this.memberModel
      .findOne({ phone_number: normalizePhone(input.phoneNumber) })
      .select('+passwordHash');
    // Compare a dummy hash on unknown accounts to avoid a fast credential lookup path.
    const matches = await bcrypt.compare(
      input.password,
      member?.passwordHash ||
        '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxW4UoKqZY2evVzUKapS/AqSNjG',
    );
    if (
      !member ||
      !this.eligible(member) ||
      !member.phoneVerified ||
      !member.passwordHash ||
      !matches
    ) {
      throw new UnauthorizedException('Invalid phone number or password');
    }
    await this.refreshTokenService.revokeAllForMember(String(member._id));
    return this.issueSession(member);
  }

  async changePassword(memberId: string, input: ChangePasswordDto) {
    if (!validNewPassword(input.newPassword))
      throw new BadRequestException(
        'Use at least 12 characters and no more than 72 UTF-8 bytes.',
      );
    const member = await this.memberModel
      .findById(memberId)
      .select('+passwordHash');
    if (
      !member ||
      !this.eligible(member) ||
      !member.phoneVerified ||
      !member.passwordHash ||
      !(await bcrypt.compare(input.currentPassword, member.passwordHash))
    ) {
      throw new UnauthorizedException('Current password is incorrect');
    }
    const updated = await this.memberModel.findOneAndUpdate(
      {
        _id: memberId,
        isActive: true,
        primaryMemberId: { $exists: false },
        passwordHash: member.passwordHash,
      },
      {
        $set: { passwordHash: await bcrypt.hash(input.newPassword, 12) },
        $inc: { passwordVersion: 1 },
      },
    );
    if (!updated)
      throw new UnauthorizedException('Current password is incorrect');
    await this.refreshTokenService.revokeAllForMember(memberId);
    return { success: true };
  }

  private async issueSession(member: MemberDocument) {
    const passwordVersion = member.passwordVersion ?? 0;
    const refreshToken = await this.refreshTokenService.create(
      String(member._id),
      undefined,
      passwordVersion,
    );
    const accessToken = await this.jwtService.signAsync({
      sub: String(member._id),
      mayaId: member.mayaId,
      sessionId: refreshToken.sessionId,
      passwordVersion,
    });
    return {
      accessToken,
      refreshToken: refreshToken.token,
      member: memberProfile(member),
    };
  }

  async refresh(refreshToken: string) {
    const rotatedToken = await this.refreshTokenService.rotate(refreshToken);

    const member = await this.memberModel.findById(rotatedToken.memberId);

    if (
      !member ||
      !member.isActive ||
      member.primaryMemberId ||
      (member.passwordVersion ?? 0) !== (rotatedToken.passwordVersion ?? 0)
    ) {
      throw new UnauthorizedException('Account is inactive or does not exist');
    }

    const payload = {
      sub: member._id.toString(),
      mayaId: member.mayaId,
      sessionId: rotatedToken.sessionId,
      passwordVersion: rotatedToken.passwordVersion ?? 0,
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
