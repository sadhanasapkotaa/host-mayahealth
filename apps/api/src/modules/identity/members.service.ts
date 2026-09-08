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

@Injectable()
export class MembersService {
  constructor(
    @InjectModel(Member.name)
    private readonly memberModel: Model<MemberDocument>,
  ) {}

  async updateProfile(
    memberId: string,
    updateProfileDto: UpdateProfileDto,
  ) {
    const member = await this.memberModel.findByIdAndUpdate(
      memberId,
      {
        $set: {
          ...updateProfileDto,
          ...(updateProfileDto.fullName && {
            fullName: updateProfileDto.fullName.trim(),
          }),
        },
      },
      {
        new: true,
        runValidators: true,
      },
    );

    if (!member) {
      throw new NotFoundException('Member not found');
    }

    const profileFields = [member.fullName, member.email, member.phone, member.dateOfBirth];
    if (profileFields.every(Boolean)) {
      await this.memberModel.db.collection('rewards').updateOne(
        { memberId, referenceId: `profile:${memberId}` },
        { $setOnInsert: { memberId, referenceId: `profile:${memberId}`, type: 'profile', title: 'Profile completed', description: 'You completed your health profile.', points: 50, createdAt: new Date(), updatedAt: new Date() } },
        { upsert: true },
      );
    }

    return {
      mayaId: member.mayaId,
      fullName: member.fullName,
      email: member.email,
      preferredLanguage: member.preferredLanguage,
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

  await this.awardFamilyReward(memberId, String(member._id));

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

  private async awardFamilyReward(memberId: string, referenceId: string) {
    return this.memberModel.db.collection('rewards').updateOne(
      { memberId, referenceId },
      {
        $setOnInsert: {
          memberId,
          referenceId,
          type: 'family',
          title: 'Family member added',
          description: 'You added someone to your care circle.',
          points: 25,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      },
      { upsert: true },
    );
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
}
