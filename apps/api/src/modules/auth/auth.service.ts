import { RewardsService } from '../rewards/rewards.service.js';
import { memberProfile } from '../identity/member-profile.js';
import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import type { OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import { Model } from 'mongoose';

import { Member, MemberDocument } from '../identity/member.schema.js';

import { generateMayaId } from '../identity/mayaid.util.js';
import { maskPhone, normalizePhone } from '../../common/phone.util.js';
import type { OtpPurpose } from '@mayahealth/types/customer';
import { RefreshTokenService } from '../auth/refresh-token.service.js';
import { OrganizationsService } from '../organizations/organizations.service.js';
import { LOCAL_CUSTOMER_MAYA_ID, localCustomerMayaId, localOrganizationCustomers } from '../../otp.config.js';

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name);
  constructor(
    @InjectModel(Member.name)
    private readonly memberModel: Model<MemberDocument>,

    private readonly jwtService: JwtService,

    private readonly refreshTokenService: RefreshTokenService,

    private readonly rewardsService: RewardsService,
    private readonly organizations?: OrganizationsService,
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

  private eligible(member: MemberDocument | null) {
    return Boolean(member?.isActive && !member.primaryMemberId);
  }

  async canRequestOtp(phone: string, purpose: OtpPurpose) {
    const member = await this.memberModel.findOne({
      phone_number: normalizePhone(phone),
    });
    return member ? this.eligible(member) : purpose === 'register';
  }

  async authenticateOtp(verified: {
    phone: string;
    purpose: OtpPurpose;
    fullName?: string;
    verifiedVia: 'sms' | 'whatsapp' | 'test';
  }) {
    const testLogin = verified.verifiedVia === 'test';
    if (!testLogin && verified.verifiedVia !== 'sms')
      throw new UnauthorizedException('SMS verification is required.');
    let member = await this.memberModel.findOne({
      phone_number: verified.phone,
    });
    if (member && testLogin) {
      const fixture = localOrganizationCustomers.find(user => user.phone === verified.phone);
      const matchesFixture = fixture
        ? member.mayaId === fixture.mayaId
        : member.mayaId === localCustomerMayaId(verified.phone) ||
          member.mayaId === LOCAL_CUSTOMER_MAYA_ID;
      if (!matchesFixture || !this.eligible(member))
        throw new UnauthorizedException(
          'Unable to continue with this account.',
        );
    } else if (member) {
      if (!this.eligible(member))
        throw new UnauthorizedException(
          'Unable to continue with this account.',
        );
      member = await this.memberModel.findOneAndUpdate(
        {
          _id: member._id,
          phone_number: verified.phone,
          isActive: true,
          primaryMemberId: { $exists: false },
        },
        {
          $set: {
            phoneVerified: true,
            phone_verified_at: new Date(),
            verified_via: 'sms',
          },
        },
        { returnDocument: 'after', runValidators: true },
      );
      if (!member)
        throw new UnauthorizedException(
          'Unable to continue with this account.',
        );
    } else {
      if (verified.purpose !== 'register' || !verified.fullName)
        throw new UnauthorizedException(
          'Unable to continue with this account.',
        );
      try {
        member = await this.memberModel.create({
          mayaId: testLogin ? localCustomerMayaId(verified.phone) : generateMayaId(),
          fullName: verified.fullName,
          phone_number: verified.phone,
          preferredLanguage: 'en',
          isActive: true,
          ...(testLogin
            ? { phoneVerified: false }
            : {
                phoneVerified: true,
                phone_verified_at: new Date(),
                verified_via: 'sms',
              }),
        });
      } catch (error) {
        if ((error as { code?: number }).code === 11000)
          throw new UnauthorizedException(
            'Unable to continue with this account.',
          );
        throw error;
      }
    }
    await this.refreshTokenService.revokeAllForMember(String(member._id));
    await this.rewardsService.evaluateProfile(String(member._id));
    return this.issueSession(member);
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
      member: { ...memberProfile(member), organizations: await this.organizations?.forMember(String(member._id)) ?? [] },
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
