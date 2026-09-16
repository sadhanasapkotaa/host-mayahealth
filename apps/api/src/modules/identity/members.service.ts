import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';

import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as bcrypt from 'bcrypt';

import {
  Member,
  MemberDocument,
} from './member.schema.js';

import { UpdateProfileDto } from '../auth/dto/update-profile.dto.js';
import { ChangePasswordDto } from '../auth/dto/change-password.dto.js';
import { RewardsService } from '../rewards/rewards.service.js';

@Injectable()
export class MembersService {
  constructor(
    @InjectModel(Member.name)
    private readonly memberModel: Model<MemberDocument>,
    private readonly rewardsService: RewardsService,
  ) {}

async updateProfile(
  memberId: string,
  updateProfileDto: UpdateProfileDto,
) {
  const update: Record<string, unknown> = {};

  if (updateProfileDto.fullName !== undefined) {
    update.fullName = updateProfileDto.fullName.trim();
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

  return {
    mayaId: member.mayaId,
    fullName: member.fullName,
    email: member.email,
    preferredLanguage: member.preferredLanguage,
    bloodGroup: member.bloodGroup,
    allergies: member.allergies,
    avatarUrl: member.avatarUrl,
  };
}

  async changePassword(
  memberId: string,
  changePasswordDto: ChangePasswordDto,
) {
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
    throw new UnauthorizedException(
      'Current password is incorrect',
    );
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

async getFamily(memberId: string) {
  return this.memberModel
    .find({ primaryMemberId: memberId })
    .select('-passwordHash -invitationTokenHash')
    .sort({ familyStatus: 1, fullName: 1 })
    .lean();
}

async createFamilyMember(memberId: string, data: {
  fullName: string;
  email: string;
  relationship: string;
  phone?: string;
  dateOfBirth?: string;
}) {
  const email = data.email.trim().toLowerCase();
  const exists = await this.memberModel.exists({ email });
  if (exists) throw new ConflictException('An account with this email already exists');

  const inviteToken = randomBytes(32).toString('hex');
  const member = await this.memberModel.create({
    mayaId: `MY-${randomBytes(4).toString('hex').toUpperCase()}`,
    fullName: data.fullName.trim(),
    email,
    passwordHash: await bcrypt.hash(randomBytes(24).toString('hex'), 12),
    primaryMemberId: memberId,
    relationship: data.relationship.trim(),
    phone: data.phone?.trim(),
    dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : undefined,
    familyStatus: 'pending',
    isActive: false,
    invitationTokenHash: createHash('sha256').update(inviteToken).digest('hex'),
    invitationExpiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });

  await this.rewardsService.award(memberId, 'family', `family:${member._id}`);

  return {
    id: member._id,
    mayaId: member.mayaId,
    fullName: member.fullName,
    email: member.email,
    relationship: member.relationship,
    familyStatus: member.familyStatus,
    inviteToken,
  };
}

  async resendFamilyInvite(memberId: string, familyMemberId: string) {
  const member = await this.memberModel.findOne({ _id: familyMemberId, primaryMemberId: memberId });
  if (!member) throw new NotFoundException('Family member not found');
  const inviteToken = randomBytes(32).toString('hex');
  member.invitationTokenHash = createHash('sha256').update(inviteToken).digest('hex');
  member.invitationExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await member.save();
  return { mayaId: member.mayaId, email: member.email, inviteToken };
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