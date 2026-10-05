import { memberProfile, todayInNepal } from './member-profile.js';
import { vitalSnapshot, validateVitals } from './vitals.service.js';
import {
  BadRequestException,
  ConflictException,
  GoneException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DemoEnrollmentDto } from './demo-enrollment.dto.js';
import { generateMayaId } from './mayaid.util.js';
import { normalizePhone } from '../../common/phone.util.js';
import { randomBytes } from 'crypto';
import type { FamilyMember } from '@mayahealth/types/family';
import { CreateFamilyMemberDto } from './create-family-member.dto.js';

import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as bcrypt from 'bcrypt';

import { Member, MemberDocument } from './member.schema.js';

import { UpdateProfileDto } from '../auth/dto/update-profile.dto.js';
import { ChangePasswordDto } from '../auth/dto/change-password.dto.js';
import { RewardsService } from '../rewards/rewards.service.js';

@Injectable()
export class MembersService {
  constructor(
    private readonly config: ConfigService,
    @InjectModel(Member.name)
    private readonly memberModel: Model<MemberDocument>,
    private readonly rewardsService: RewardsService,
  ) {}

  async enrollDemo(
    actor: { staffId: string; pharmacyId: string },
    input: DemoEnrollmentDto,
  ) {
    if (
      this.config.get('NODE_ENV') === 'production' ||
      this.config.get('DEMO_ENROLLMENT_ENABLED') !== 'true'
    )
      throw new NotFoundException('Demo enrollment unavailable');
    const phone = normalizePhone(input.phone);
    if (!/^\d{10}$/.test(phone) || !input.fullName.trim() || !input.vitals)
      throw new BadRequestException(
        'Name, valid phone and vitals object required',
      );
    if (
      (input.vitals.systolic === undefined) !==
      (input.vitals.diastolic === undefined)
    )
      throw new BadRequestException(
        'Enter both blood pressure readings or leave both blank',
      );
    if (Object.keys(input.vitals).length) validateVitals(input.vitals);
    const response = (member: MemberDocument) => ({
      memberId: String(member._id),
      mayaId: member.mayaId,
      fullName: member.fullName,
      phone: member.phone_number,
      phoneVerified: false,
    });
    const previous = await this.memberModel.findOne({
      enrollmentRequestId: input.requestId,
      enrollmentStaffId: actor.staffId,
      enrollmentPharmacyId: actor.pharmacyId,
    });
    if (previous) return response(previous);
    if (await this.memberModel.exists({ phone_number: phone }))
      throw new ConflictException(
        'Customer already exists. Use customer lookup.',
      );
    try {
      const member = await this.memberModel.create({
        mayaId: generateMayaId(),
        fullName: input.fullName.trim(),
        phone_number: phone,
        passwordHash: await bcrypt.hash(randomBytes(32).toString('hex'), 12),
        preferredLanguage: 'en',
        isActive: true,
        phoneVerified: false,
        enrollmentRequestId: input.requestId,
        enrollmentPharmacyId: actor.pharmacyId,
        enrollmentStaffId: actor.staffId,
        consentAcceptedAt: new Date(),
        currentVitals: vitalSnapshot(input.vitals, 'pharmacist'),
      });
      return response(member);
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
      const retry = await this.memberModel.findOne({
        enrollmentRequestId: input.requestId,
        enrollmentStaffId: actor.staffId,
        enrollmentPharmacyId: actor.pharmacyId,
      });
      if (retry) return response(retry);
      throw new ConflictException(
        'Customer already exists. Use customer lookup.',
      );
    }
  }

  async getProfile(memberId: string) {
    const member = await this.memberModel.findById(memberId);
    if (!member) throw new NotFoundException('Member not found');
    return memberProfile(member);
  }

  async updateProfile(memberId: string, updateProfileDto: UpdateProfileDto) {
    const update: Record<string, unknown> = {};
    if (updateProfileDto.dateOfBirth !== undefined) {
      if (updateProfileDto.dateOfBirth === null) update.dateOfBirth = null;
      else {
        const value = updateProfileDto.dateOfBirth;
        const date = new Date(`${value}T00:00:00.000Z`);
        if (
          !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
          !Number.isFinite(date.getTime()) ||
          date.toISOString().slice(0, 10) !== value ||
          value > todayInNepal()
        )
          throw new BadRequestException(
            'Enter a valid date of birth that is not in the future',
          );
        update.dateOfBirth = date;
      }
    }
    if (updateProfileDto.phone !== undefined) {
      const phone = updateProfileDto.phone.trim()
        ? normalizePhone(updateProfileDto.phone)
        : '';
      if (phone && !/^\d{10}$/.test(phone))
        throw new BadRequestException('Enter a valid 10 digit contact phone');
      update.phone = phone;
    }
    if (updateProfileDto.address !== undefined)
      update.address = updateProfileDto.address.trim();

    if (updateProfileDto.fullName !== undefined) {
      update.fullName = updateProfileDto.fullName.trim();
      if (!update.fullName) throw new BadRequestException('Name is required');
    }

    if (updateProfileDto.preferredLanguage !== undefined) {
      update.preferredLanguage = updateProfileDto.preferredLanguage;
    }

    if (updateProfileDto.bloodGroup !== undefined) {
      update.bloodGroup = updateProfileDto.bloodGroup;
    }

    if (updateProfileDto.allergies !== undefined) {
      update.allergies = updateProfileDto.allergies;
    }

    if (updateProfileDto.avatarUrl !== undefined) {
      update.avatarUrl = updateProfileDto.avatarUrl;
    }

    const member = await this.memberModel.findByIdAndUpdate(
      memberId,
      { $set: update },
      {
        new: true,
        runValidators: true,
      },
    );

    if (!member) {
      throw new NotFoundException('Member not found');
    }

    const profileFields = [
      member.fullName,
      member.email,
      member.phone,
      member.dateOfBirth,
    ];

    if (profileFields.every(Boolean)) {
      await this.rewardsService.award(
        memberId,
        'profile',
        `profile:${memberId}`,
      );
    }

    return memberProfile(member);
  }

  async changePassword(memberId: string, changePasswordDto: ChangePasswordDto) {
    const member = await this.memberModel
      .findById(memberId)
      .select('+passwordHash');

    if (!member) {
      throw new NotFoundException('Member not found');
    }

    const currentPasswordMatches = await bcrypt.compare(
      changePasswordDto.currentPassword,
      member.passwordHash,
    );

    if (!currentPasswordMatches) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    const newPasswordHash = await bcrypt.hash(
      changePasswordDto.newPassword,
      12,
    );

    member.passwordHash = newPasswordHash;

    await member.save();

    return {
      success: true,
      message: 'Password changed successfully',
    };
  }

  private familyProfile(member: MemberDocument): FamilyMember {
    return {
      _id: String(member._id),
      mayaId: member.mayaId,
      fullName: member.fullName,
      relationship: member.relationship,
      ...(member.email ? { email: member.email } : {}),
      ...(member.phone ? { phone: member.phone } : {}),
      ...(member.dateOfBirth
        ? { dateOfBirth: member.dateOfBirth.toISOString() }
        : {}),
      familyStatus: member.familyStatus,
    };
  }

  async getFamily(memberId: string): Promise<FamilyMember[]> {
    const members = await this.memberModel
      .find({ primaryMemberId: memberId })
      .select(
        '_id mayaId fullName relationship email phone dateOfBirth familyStatus',
      )
      .sort({ fullName: 1 });
    return members.map((member) => this.familyProfile(member));
  }

  async createFamilyMember(
    memberId: string,
    data: CreateFamilyMemberDto,
  ): Promise<FamilyMember> {
    const email = data.email?.trim().toLowerCase();
    if (email && (await this.memberModel.exists({ email })))
      throw new ConflictException('An account with this email already exists');

    let member: MemberDocument;
    try {
      member = await this.memberModel.create({
        mayaId: generateMayaId(),
        fullName: data.fullName.trim(),
        ...(email ? { email } : {}),
        passwordHash: await bcrypt.hash(randomBytes(32).toString('hex'), 12),
        primaryMemberId: memberId,
        relationship: data.relationship.trim(),
        ...(data.phone ? { phone: normalizePhone(data.phone) } : {}),
        ...(data.dateOfBirth
          ? { dateOfBirth: new Date(data.dateOfBirth) }
          : {}),
        familyStatus: 'active',
        isActive: false,
        phoneVerified: false,
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000)
        throw new ConflictException(
          'A family profile with these details already exists',
        );
      throw error;
    }
    await this.rewardsService.award(memberId, 'family', `family:${member._id}`);
    return this.familyProfile(member);
  }

  async resendFamilyInvite(memberId: string, familyMemberId: string) {
    const member = await this.memberModel.findOne({
      _id: familyMemberId,
      primaryMemberId: memberId,
    });
    if (!member) throw new NotFoundException('Family member not found');
    throw new GoneException(
      'Family profiles do not support invitations or login',
    );
  }

  async deactivateAccount(memberId: string) {
    const member = await this.memberModel.findByIdAndUpdate(
      memberId,
      {
        $set: {
          isActive: false,
        },
      },
      {
        new: true,
      },
    );

    if (!member) {
      throw new NotFoundException('Member not found');
    }

    return {
      success: true,
      message: 'Account deactivated successfully',
    };
  }

  async lookupByPhone(phone?: string) {
    const normalized = (phone ?? '').replace(/\D/g, '');

    if (!normalized) {
      return { member: null };
    }

    const member = await this.memberModel
      .findOne({ phone_number: normalized })
      .select('-passwordHash -invitationTokenHash')
      .lean();

    return { member: member ?? null };
  }
}
