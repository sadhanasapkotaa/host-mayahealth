import { describe, expect, it, jest } from '@jest/globals';
import {
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { MembersService } from './members.service.js';
import { EnrollmentVerificationService } from './enrollment-verification.service.js';

const actor = { staffId: 'staff-a', pharmacyId: 'pharmacy-a', role: 'pharmacist' } as const;
const input = {
  requestId: 'd00e8c63-1234-4234-8234-123456789abc',
  fullName: 'Customer',
  phone: '9812345678',
  consentAccepted: true,
  vitals: {},
  verificationProof: 'proof',
};
function setup() {
  const verification = {
    assert: jest.fn<() => object>().mockReturnValue({
      verifiedAt: 1700000000000,
      consentAcceptedAt: 1699999990000,
    }),
  };
  const model = {
    findOne: jest.fn<() => Promise<unknown>>().mockResolvedValue(null),
    exists: jest.fn<() => Promise<unknown>>().mockResolvedValue(null),
    create: jest
      .fn<(value: Record<string, unknown>) => Promise<object>>()
      .mockImplementation(async (value) => ({ ...value, _id: 'member-a' })),
  };
  return {
    verification,
    model,
    service: new MembersService(
      verification as never,
      model as never,
      {} as never,
      {} as never,
    ),
  };
}
describe('verified enrollment', () => {
  it('saves and retries a test enrollment with an unverified phone', async () => {
    const { verification, model, service } = setup();
    verification.assert.mockReturnValue({
      testEnrollment: true,
      consentAcceptedAt: Date.now(),
    });
    const result = await service.enroll(actor, input);
    expect(result.phoneVerified).toBe(false);
    const saved = model.create.mock.calls[0][0];
    expect(saved).not.toHaveProperty('verified_via');
    expect(saved).not.toHaveProperty('phone_verified_at');
    model.findOne.mockResolvedValue({ ...saved, _id: result.memberId });
    await expect(service.enroll(actor, input)).resolves.toEqual(result);
    expect(model.create).toHaveBeenCalledTimes(1);
  });
  it.each(['9812345678', '+9779812345678'])(
    'saves verified SMS ownership for %s',
    async (phone) => {
      const { model, service } = setup();
      const result = await service.enroll(actor, { ...input, phone });
      expect(result.phoneVerified).toBe(true);
      expect(model.create).toHaveBeenCalledWith(
        expect.objectContaining({
          phone_number: '9812345678',
          phoneVerified: true,
          verified_via: 'sms',
          phone_verified_at: new Date(1700000000000),
          consentAcceptedAt: new Date(1699999990000),
          enrollmentStaffId: actor.staffId,
        }),
      );
    },
  );
  it.each(['1234567890', '0000000000', '981234567', ''])(
    'rejects invalid phone %s',
    async (phone) => {
      const { model, service } = setup();
      await expect(service.enroll(actor, { ...input, phone })).rejects.toThrow(
        BadRequestException,
      );
      expect(model.create).not.toHaveBeenCalled();
    },
  );
  it('requires verification even on a repeated request', async () => {
    const { verification, model, service } = setup();
    verification.assert.mockImplementation(() => {
      throw new UnauthorizedException();
    });
    await expect(service.enroll(actor, input)).rejects.toThrow(
      UnauthorizedException,
    );
    expect(model.create).not.toHaveBeenCalled();
  });
  it('rejects existing customers', async () => {
    const { model, service } = setup();
    model.exists.mockResolvedValue({ _id: 'other' });
    await expect(service.enroll(actor, input)).rejects.toThrow(
      ConflictException,
    );
    expect(model.create).not.toHaveBeenCalled();
  });
  it('returns the same verified member on retry', async () => {
    const { model, service } = setup();
    model.findOne.mockResolvedValue({
      _id: 'member-a',
      phone_number: input.phone,
      phoneVerified: true,
    });
    expect((await service.enroll(actor, input)).memberId).toBe('member-a');
    expect(model.create).not.toHaveBeenCalled();
  });
  it('rejects reusing a request for a different phone', async () => {
    const { model, service } = setup();
    model.findOne.mockResolvedValue({
      _id: 'member-a',
      phone_number: '9800000000',
      phoneVerified: true,
    });
    await expect(service.enroll(actor, input)).rejects.toThrow(
      ConflictException,
    );
  });
  it('recovers a concurrent successful insert', async () => {
    const { model, service } = setup();
    model.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce({
      _id: 'member-a',
      phone_number: input.phone,
      phoneVerified: true,
    });
    model.create.mockRejectedValue({ code: 11000 });
    expect((await service.enroll(actor, input)).memberId).toBe('member-a');
  });
  it('requires consent and paired blood pressure readings', async () => {
    const { service } = setup();
    await expect(
      service.enroll(actor, { ...input, consentAccepted: false }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.enroll(actor, { ...input, vitals: { systolic: 120 } }),
    ).rejects.toThrow(BadRequestException);
  });
});

describe('enrollment verification', () => {
  function setupProof(useSms = true) {
    const otp = {
      request: jest
        .fn<(...args: unknown[]) => Promise<unknown>>()
        .mockResolvedValue({ expiresIn: 300, retryAfter: 60 }),
      verify: jest.fn<() => Promise<unknown>>().mockResolvedValue({
        phone: input.phone,
        verifiedVia: 'sms',
        consentAcceptedAt: new Date(),
      }),
    };
    const members = {
      exists: jest.fn<() => Promise<unknown>>().mockResolvedValue(null),
    };
    const config: Record<string, unknown> = {
      USE_SMS: useSms,
      LOCAL_ENROLLMENT_PHONE: [input.phone, '9800000008'],
      LOCAL_CUSTOMER_PHONE: ['9800000001', '9800000009'],
      LOCAL_TEST_OTP: '999999',
      OTP_HMAC_SECRET: Buffer.alloc(32, 1).toString('base64'),
    };
    const service = new EnrollmentVerificationService(
      {
        getOrThrow: (key: string) => config[key],
      } as never,
      otp as never,
      members as never,
    );
    return { service, otp, members };
  }
  it('uses the self-registration fixture for local partner enrollment and sign-in', async () => {
    const partner = { partnerId: 'partner-a' };
    const customer = { ...input, phone: '9800000009' };
    const { service, otp } = setupProof(false);
    await expect(service.request(partner, input, 'ip')).rejects.toThrow(UnauthorizedException);
    const requested = await service.request(partner, customer, 'ip');
    expect(requested).toMatchObject({
      message: 'Use the test verification code in this response.',
      otp: '999999',
      expiresIn: 300,
      retryAfter: 60,
    });
    if (!('otp' in requested)) throw new Error('Missing local test OTP');
    otp.verify.mockResolvedValue({
      phone: customer.phone, verifiedVia: 'test', consentAcceptedAt: new Date(),
    });
    const { verificationProof } = await service.verify(
      partner,
      { ...customer, otp: requested.otp },
      'ip',
    );
    const proof = service.assert(verificationProof, partner, customer.phone, customer.requestId);
    expect(proof.testEnrollment).toBe(true);
    expect(() => setupProof(true).service.assert(verificationProof, partner, customer.phone, customer.requestId))
      .toThrow(UnauthorizedException);
    const members = setup();
    members.verification.assert.mockReturnValue(proof);
    const created = await members.service.enroll(partner, { ...customer, verificationProof });
    expect(created).toMatchObject({ mayaId: expect.stringMatching(/^MAYA-LOCAL-CUSTOMER-/), phoneVerified: false });
    expect(members.model.create.mock.calls[0][0]).toMatchObject({ createdByPartnerId: partner.partnerId });
  });
  it('limits staff test enrollment to superadmins and rejects its proof in SMS mode', async () => {
    const { service, otp } = setupProof(false);
    const superadmin = { ...actor, role: 'superadmin' } as const;
    const code = { ...input, otp: '999999' };
    for (const other of [
      { staffId: 'pharmacist01', pharmacyId: 'city-care-01', role: 'pharmacist' },
      { ...actor, role: 'admin' },
    ] as const) {
      await expect(service.request(other, input, 'ip')).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(service.verify(other, code, 'ip')).rejects.toThrow(
        UnauthorizedException,
      );
    }
    await expect(
      service.request(superadmin, { ...input, phone: '9800000003' }, 'ip'),
    ).rejects.toThrow(UnauthorizedException);
    expect(otp.request).not.toHaveBeenCalled();
    const enrollment = { ...input, phone: '9800000008' };
    await service.request(superadmin, enrollment, 'ip');
    otp.verify.mockResolvedValue({
      phone: enrollment.phone,
      verifiedVia: 'test',
      consentAcceptedAt: new Date(),
    });
    const { verificationProof } = await service.verify(
      superadmin,
      { ...enrollment, otp: code.otp },
      'ip',
    );
    expect(
      service.assert(
        verificationProof,
        superadmin,
        enrollment.phone,
        input.requestId,
      ).testEnrollment,
    ).toBe(true);
    expect(() =>
      setupProof().service.assert(
        verificationProof,
        superadmin,
        enrollment.phone,
        input.requestId,
      ),
    ).toThrow(UnauthorizedException);
    expect(() => service.assert(verificationProof, actor, enrollment.phone, input.requestId))
      .toThrow(UnauthorizedException);
  });
  it('binds challenges and proof to staff, pharmacy, phone and request', async () => {
    const { service, otp } = setupProof();
    await service.request(actor, input, 'ip');
    expect(otp.request).toHaveBeenCalledWith(
      { phoneNumber: input.phone, purpose: 'enrollment' },
      'ip',
      true,
      JSON.stringify([actor.staffId, actor.pharmacyId, input.requestId]),
    );
    const result = await service.verify(
      actor,
      { ...input, otp: '123456' },
      'ip',
    );
    expect(
      service.assert(
        result.verificationProof,
        actor,
        input.phone,
        input.requestId,
      ).phone,
    ).toBe(input.phone);
    for (const other of [
      { ...actor, staffId: 'other' },
      { ...actor, pharmacyId: 'other' },
    ])
      expect(() =>
        service.assert(
          result.verificationProof,
          other,
          input.phone,
          input.requestId,
        ),
      ).toThrow(UnauthorizedException);
    expect(() =>
      service.assert(
        result.verificationProof,
        actor,
        '9800000000',
        input.requestId,
      ),
    ).toThrow(UnauthorizedException);
    expect(() =>
      service.assert(result.verificationProof, actor, input.phone, 'other'),
    ).toThrow(UnauthorizedException);
    expect(() =>
      service.assert(
        result.verificationProof + 'x',
        actor,
        input.phone,
        input.requestId,
      ),
    ).toThrow(UnauthorizedException);
    expect(() =>
      service.assert('', actor, input.phone, input.requestId),
    ).toThrow(UnauthorizedException);
    const now = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 1800001);
    try {
      expect(() =>
        service.assert(
          result.verificationProof,
          actor,
          input.phone,
          input.requestId,
        ),
      ).toThrow(UnauthorizedException);
    } finally {
      now.mockRestore();
    }
  });
  it('does not send to an existing customer', async () => {
    const { service, otp, members } = setupProof();
    members.exists.mockResolvedValue({ _id: 'existing' });
    await expect(service.request(actor, input, 'ip')).rejects.toThrow(
      ConflictException,
    );
    expect(otp.request).not.toHaveBeenCalled();
  });
  it('propagates SMS failures without a proof', async () => {
    const { service, otp } = setupProof();
    otp.request.mockRejectedValue(new Error('send failed'));
    await expect(service.request(actor, input, 'ip')).rejects.toThrow(
      'send failed',
    );
    otp.verify.mockRejectedValue(new UnauthorizedException());
    await expect(
      service.verify(actor, { ...input, otp: '123456' }, 'ip'),
    ).rejects.toThrow(UnauthorizedException);
  });
});
