import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';

import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as bcrypt from 'bcrypt';

import {
  Member,
  MemberDocument,
} from './member.schema';

import { UpdateProfileDto } from '../auth/dto/update-profile.dto';
import { ChangePasswordDto } from '../auth/dto/change-password.dto';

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