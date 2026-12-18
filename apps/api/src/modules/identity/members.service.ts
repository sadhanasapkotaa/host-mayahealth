import { FamilyService } from './family.service.js';
import { OrganizationsService } from '../organizations/organizations.service.js';
import { memberProfile, todayInNepal } from './member-profile.js';
import { vitalSnapshot, validateVitals } from './vitals.service.js';
import {
  BadRequestException,
  ConflictException,
  GoneException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { type EnrollmentActor, EnrollmentVerificationService } from './enrollment-verification.service.js';
import { EnrollmentDto } from './enrollment.dto.js';
import { localCustomerMayaId } from '../../otp.config.js';
import { generateMayaId } from './mayaid.util.js';
import { normalizePhone } from '../../common/phone.util.js';
import type { FamilyMember } from '@mayahealth/types/family';
import { CreateFamilyMemberDto } from './create-family-member.dto.js';

import { InjectModel } from '@nestjs/mongoose'; 
import { isObjectIdOrHexString, Model } from 'mongoose';

import { Member, MemberDocument } from './member.schema.js';

import { UpdateProfileDto } from '../auth/dto/update-profile.dto.js';
import { RewardsService } from '../rewards/rewards.service.js';

@Injectable()
export class MembersService {
  constructor(
    private readonly verification: EnrollmentVerificationService,
    @InjectModel(Member.name)
    private readonly memberModel: Model<MemberDocument>,
    private readonly rewardsService: RewardsService,
    private readonly family: FamilyService,
    private readonly organizations?: OrganizationsService,
  ) {}

  async enroll(
    actor: EnrollmentActor,
    input: EnrollmentDto,
  ) {
    const phone = normalizePhone(input.phone);
    if (!phone || !input.fullName.trim() || !input.vitals)
      throw new BadRequestException(
        'Name, valid phone and vitals object required',
      );
    if (input.consentAccepted !== true)
      throw new BadRequestException('Consent is required');
    const proof = this.verification.assert(
      input.verificationProof,
      actor,
      phone,
      input.requestId,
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
      phoneVerified: member.phoneVerified,
    });
    const matchesEnrollment = (member: MemberDocument) =>
      member.phone_number === phone &&
      member.phoneVerified === !proof.testEnrollment;
    const attribution = 'partnerId' in actor
      ? { createdByPartnerId: actor.partnerId }
      : { enrollmentStaffId: actor.staffId, enrollmentPharmacyId: actor.pharmacyId };
    const enrollment = { enrollmentRequestId: input.requestId, ...attribution };
    const previous = await this.memberModel.findOne(enrollment);
    if (previous) {
      if (!matchesEnrollment(previous))
        throw new ConflictException('Enrollment request already used');
      return response(previous);
    }
    if (await this.memberModel.exists({ phone_number: phone }))
      throw new ConflictException(
        'Customer already exists. Use customer lookup.',
      );
    try {
      const member = await this.memberModel.create({
        mayaId: proof.testEnrollment ? localCustomerMayaId(phone) : generateMayaId(),
        fullName: input.fullName.trim(),
        phone_number: phone,
        preferredLanguage: 'en',
        isActive: true,
        phoneVerified: !proof.testEnrollment,
        ...(proof.testEnrollment
          ? {}
          : {
              phone_verified_at: new Date(proof.verifiedAt),
              verified_via: 'sms',
            }),
        ...enrollment,
        consentAcceptedAt: new Date(proof.consentAcceptedAt),
        ...('staffId' in actor && { currentVitals: vitalSnapshot(input.vitals, 'pharmacist') }),
      });
      return response(member);
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
      const retry = await this.memberModel.findOne(enrollment);
      if (retry && matchesEnrollment(retry))
        return response(retry);
      throw new ConflictException(
        'Customer already exists. Use customer lookup.',
      );
    }
  }

  async getPartnerCustomerPoints(partnerId: string, memberId: string) {
    if (!isObjectIdOrHexString(memberId))
      throw new NotFoundException('Customer not found');

    const customer = await this.memberModel.exists({
      _id: memberId,
      createdByPartnerId: partnerId,
      isActive: { $ne: false },
    });
    if (!customer) throw new NotFoundException('Customer not found');

    const customerId = String(customer._id);
    return {
      memberId: customerId,
      points: await this.rewardsService.getTotalPoints(customerId),
    };
  }

  async getProfile(memberId: string) {
    const member = await this.memberModel.findById(memberId);
    if (!member) throw new NotFoundException('Member not found');
    return { ...memberProfile(member), organizations: await this.organizations?.forMember(memberId) ?? [] };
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
        ? normalizePhone(updateProfileDto.phone.trim().replace(/^\+977\s+/, '+977'))
        : '';
      if (phone === null)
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

    if (updateProfileDto.gender !== undefined) {
      update.gender = updateProfileDto.gender;
    }

    if (updateProfileDto.bloodGroup !== undefined) {
      update.bloodGroup = updateProfileDto.bloodGroup;
    }

    if (updateProfileDto.allergies !== undefined) {
      update.allergies = updateProfileDto.allergies;
    }

    if (updateProfileDto.allergiesConfirmed !== undefined) {
      update.allergiesConfirmedAt = updateProfileDto.allergiesConfirmed
        ? new Date()
        : null;
    } else if (updateProfileDto.allergies !== undefined) {
      // Editing the list requires a new explicit confirmation.
      update.allergiesConfirmedAt = null;
    }

    if (updateProfileDto.avatarUrl !== undefined) {
      update.avatarUrl = updateProfileDto.avatarUrl;
    }

    const member = await this.memberModel.findByIdAndUpdate(
      memberId,
      { $set: update },
      {
        returnDocument: 'after',
        runValidators: true,
      },
    );

    if (!member) {
      throw new NotFoundException('Member not found');
    }

    await this.rewardsService.evaluateProfile(memberId);

    return { ...memberProfile(member), organizations: await this.organizations?.forMember(memberId) ?? [] };
  }

  async getFamily(memberId: string): Promise<FamilyMember[]> {
    return this.family.getFamily(memberId);
  }

  async createFamilyMember(
    _memberId: string,
    _data: CreateFamilyMemberDto,
  ): Promise<FamilyMember> {
    throw new GoneException(
      'Family profile creation has retired. Update the app to invite an independent account.',
    );
  }

  async resendFamilyInvite(_memberId: string, _familyMemberId: string) {
    throw new GoneException(
      'Legacy family profiles cannot receive invitations. Update the app to send a new phone invitation.',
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
        returnDocument: 'after',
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
    const normalized = normalizePhone(phone);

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
