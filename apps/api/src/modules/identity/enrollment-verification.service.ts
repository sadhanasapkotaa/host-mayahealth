import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { Model } from 'mongoose';
import { OtpService } from '../auth/otp.service.js';
import { Member } from './member.schema.js';
import type {
  EnrollmentOtpRequestDto,
  EnrollmentOtpVerifyDto,
} from './enrollment-otp.dto.js';
import { normalizePhone } from '../../common/phone.util.js';
import type { StaffAuthUser } from '../staff/staff-auth.service.js';

type PartnerEnrollmentActor = { partnerId: string };
type StaffEnrollmentIdentity = Pick<StaffAuthUser, 'staffId' | 'pharmacyId'>;
type EnrollmentIdentity = StaffEnrollmentIdentity | PartnerEnrollmentActor;
export type EnrollmentActor = StaffAuthUser | PartnerEnrollmentActor;
type Proof = EnrollmentIdentity & {
  testEnrollment?: true;
  phone: string;
  requestId: string;
  verifiedAt: number;
  consentAcceptedAt: number;
  expiresAt: number;
};
@Injectable()
export class EnrollmentVerificationService {
  private readonly key: Buffer;
  private readonly testMode: boolean;
  private readonly enrollmentTestPhones: string[];
  private readonly customerTestPhones: string[];
  constructor(
    private readonly config: ConfigService,
    private readonly otp: OtpService,
    @InjectModel(Member.name) private readonly members: Model<Member>,
  ) {
    this.testMode = config.getOrThrow<boolean>('USE_SMS') === false;
    this.enrollmentTestPhones = this.testMode
      ? config.getOrThrow<string[]>('LOCAL_ENROLLMENT_PHONE')
      : [];
    this.customerTestPhones = this.testMode
      ? config.getOrThrow<string[]>('LOCAL_CUSTOMER_PHONE')
      : [];
    this.key = createHmac(
      'sha256',
      Buffer.from(config.getOrThrow<string>('OTP_HMAC_SECRET'), 'base64'),
    )
      .update('mayahealth:pharmacist-enrollment:v1')
      .digest();
  }
  private context(actor: EnrollmentIdentity, requestId: string) {
    if ('partnerId' in actor)
      return JSON.stringify({ partnerId: actor.partnerId, requestId });
    return JSON.stringify([actor.staffId, actor.pharmacyId, requestId]);
  }
  private checkTestEnrollment(actor: EnrollmentActor, phone: string | null) {
    if (!this.testMode) return;
    if ('partnerId' in actor) {
      if (!phone || !this.customerTestPhones.includes(phone))
        throw new UnauthorizedException('Use the configured local customer phone.');
      return;
    }
    if (
      actor.role !== 'superadmin' ||
      !phone ||
      !this.enrollmentTestPhones.includes(phone)
    )
      throw new UnauthorizedException(
        'Use a superadmin account and a configured test enrollment phone.',
      );
  }
  private signature(payload: string) {
    return createHmac('sha256', this.key).update(payload).digest();
  }
  async request(
    actor: EnrollmentActor,
    input: EnrollmentOtpRequestDto,
    ip: string,
  ) {
    const phone = normalizePhone(input.phone);
    if (!phone || input.consentAccepted !== true)
      throw new BadRequestException('Valid phone and consent required');
    this.checkTestEnrollment(actor, phone);
    if (await this.members.exists({ phone_number: phone }))
      throw new ConflictException(
        'Customer already exists. Use customer lookup.',
      );
    const result = await this.otp.request(
      { phoneNumber: phone, purpose: 'enrollment' },
      ip,
      true,
      this.context(actor, input.requestId),
    );
    if (this.testMode && 'partnerId' in actor)
      return {
        ...result,
        message: 'Use the test verification code in this response.',
        otp: this.config.getOrThrow<string>('LOCAL_TEST_OTP'),
      };
    return result;
  }
  async verify(
    actor: EnrollmentActor,
    input: EnrollmentOtpVerifyDto,
    ip: string,
  ) {
    this.checkTestEnrollment(actor, normalizePhone(input.phone));
    const result = await this.otp.verify(
      { phoneNumber: input.phone, purpose: 'enrollment', otp: input.otp },
      ip,
      this.context(actor, input.requestId),
    );
    const testEnrollment = this.testMode;
    if (
      result.verifiedVia !== (testEnrollment ? 'test' : 'sms') ||
      !result.consentAcceptedAt
    )
      throw new UnauthorizedException('Phone verification is required');
    const now = Date.now();
    const proof: Proof = {
      ...(testEnrollment ? { testEnrollment: true } : {}),
      ...('partnerId' in actor
        ? { partnerId: actor.partnerId }
        : { staffId: actor.staffId, pharmacyId: actor.pharmacyId }),
      phone: result.phone,
      requestId: input.requestId,
      verifiedAt: now,
      consentAcceptedAt: new Date(result.consentAcceptedAt).getTime(),
      expiresAt: now + 30 * 60_000,
    };
    const payload = Buffer.from(JSON.stringify(proof)).toString('base64url');
    return {
      verificationProof: `${payload}.${this.signature(payload).toString('base64url')}`,
      expiresIn: 1800,
    };
  }
  assert(
    token: string,
    actor: EnrollmentActor,
    phone: string,
    requestId: string,
  ): Proof {
    try {
      this.checkTestEnrollment(actor, phone);
      const [payload, signature, extra] = token.split('.');
      if (!payload || !signature || extra) throw new Error();
      const expected = this.signature(payload);
      const supplied = Buffer.from(signature, 'base64url');
      if (
        expected.length !== supplied.length ||
        !timingSafeEqual(expected, supplied)
      )
        throw new Error();
      const proof = JSON.parse(
        Buffer.from(payload, 'base64url').toString(),
      ) as Proof;
      if (
        (proof.testEnrollment === true) !== this.testMode ||
        proof.phone !== phone ||
        this.context(proof, proof.requestId) !==
          this.context(actor, requestId) ||
        !Number.isFinite(proof.expiresAt) ||
        proof.expiresAt <= Date.now() ||
        !Number.isFinite(proof.verifiedAt) ||
        !Number.isFinite(proof.consentAcceptedAt)
      )
        throw new Error();
      return proof;
    } catch {
      throw new UnauthorizedException(
        'Enrollment verification expired or invalid. Verify the phone again.',
      );
    }
  }
}
