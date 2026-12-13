import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import { type INestApplication, Logger, UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { MembersController } from './members.controller.js';
import { MembersService } from './members.service.js';
import { MemberCardService } from './member-card.service.js';
import { EnrollmentVerificationService } from './enrollment-verification.service.js';
import { StaffJwtGuard } from '../staff/staff-jwt.guard.js';
import { OtpRateLimitException } from '../auth/otp.service.js';
import { configureApp } from '../../app.setup.js';

const phone = '9812345678';
const requestId = 'd00e8c63-1234-4234-8234-123456789abc';
const actor = { staffId: 'staff-a', pharmacyId: 'pharmacy-a' };
const requestBody = { phone, requestId, consentAccepted: true };
describe('staff enrollment HTTP flow', () => {
  let app: INestApplication;
  let url: string;
  const otp = {
    request: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    verify: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
  };
  let stored: Record<string, unknown> | null = null;
  const model = {
    exists: async () => (stored ? { _id: 'member-a' } : null),
    findOne: async () => stored,
    create: async (value: Record<string, unknown>) => {
      stored = { ...value, _id: 'member-a' };
      return stored;
    },
  };
  beforeAll(async () => {
    const verification = new EnrollmentVerificationService(
      { getOrThrow: () => Buffer.alloc(32, 9).toString('base64') } as never,
      otp as never,
      model as never,
    );
    const members = new MembersService(
      verification,
      model as never,
      {} as never,
      {} as never,
    );
    const module = await Test.createTestingModule({
      controllers: [MembersController],
      providers: [
        { provide: MembersService, useValue: members },
        { provide: MemberCardService, useValue: {} },
        { provide: EnrollmentVerificationService, useValue: verification },
      ],
    })
      .overrideGuard(StaffJwtGuard)
      .useValue({
        canActivate: (context: any) => {
          const req = context.switchToHttp().getRequest();
          if (req.headers.authorization !== 'Bearer staff-session')
            throw new UnauthorizedException();
          req.user = actor;
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    configureApp(app);
    await app.listen(0, '127.0.0.1');
    url = await app.getUrl();
  });
  afterAll(async () => {
    await app?.close();
  });
  beforeEach(() => {
    stored = null;
    otp.request
      .mockReset()
      .mockResolvedValue({ expiresIn: 300, retryAfter: 60 });
    otp.verify
      .mockReset()
      .mockResolvedValue({
        phone,
        verifiedVia: 'sms',
        consentAcceptedAt: new Date(),
      });
  });
  function post(path: string, body: object, authenticated = true) {
    return fetch(url + path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(authenticated ? { Authorization: 'Bearer staff-session' } : {}),
      },
      body: JSON.stringify(body),
    });
  }
  it('requires a staff session for every enrollment endpoint', async () => {
    const log = jest.spyOn(Logger.prototype, 'error');
    try {
      const path = '/members/enrollment/otp/request';
      expect((await post(path + '?secret=private', requestBody, false)).status).toBe(401);
      expect(log).toHaveBeenCalledTimes(1);
      const entry = String(log.mock.calls[0][0]);
      expect(entry).toContain(`POST ${path} - 401 (UnauthorizedException`);
      expect(entry).not.toContain('private');
      expect(entry).not.toContain(phone);
    } finally {
      log.mockRestore();
    }
    for (const path of [
      '/members/enrollment/otp/request',
      '/members/enrollment/otp/verify',
      '/members/enroll',
    ])
      expect((await post(path, requestBody, false)).status).toBe(401);
    expect(otp.request).not.toHaveBeenCalled();
    expect(stored).toBeNull();
  });
  it('validates consent, phone and OTP format before sending or verifying', async () => {
    expect(
      (
        await post('/members/enrollment/otp/request', {
          ...requestBody,
          consentAccepted: false,
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await post('/members/enrollment/otp/request', {
          ...requestBody,
          phone: '1234567890',
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await post('/members/enrollment/otp/verify', {
          ...requestBody,
          otp: '123',
        })
      ).status,
    ).toBe(400);
    expect(otp.request).not.toHaveBeenCalled();
    expect(otp.verify).not.toHaveBeenCalled();
  });
  it('sends and verifies without issuing customer credentials, then saves a verified enrollment idempotently', async () => {
    const sent = await post('/members/enrollment/otp/request', requestBody);
    expect(sent.status).toBe(200);
    expect(await sent.json()).toEqual({ expiresIn: 300, retryAfter: 60 });
    const verified = await post('/members/enrollment/otp/verify', {
      ...requestBody,
      otp: '123456',
    });
    expect(verified.status).toBe(200);
    const proof = (await verified.json()) as { verificationProof: string };
    expect(proof).not.toHaveProperty('accessToken');
    expect(proof).not.toHaveProperty('refreshToken');
    expect(stored).toBeNull();
    const details = {
      ...requestBody,
      verificationProof: proof.verificationProof,
      fullName: 'New Customer',
      vitals: { pulse: 72 },
    };
    const created = await post('/members/enroll', details);
    const result = await created.json();
    expect({ status: created.status, result }).toMatchObject({ status: 201, result: { phoneVerified: true } });
    expect(result).toMatchObject({
      phone,
      phoneVerified: true,
      memberId: 'member-a',
    });
    expect(stored).toMatchObject({
      verified_via: 'sms',
      enrollmentStaffId: actor.staffId,
      enrollmentPharmacyId: actor.pharmacyId,
      currentVitals: expect.any(Object),
    });
    const retried = await post('/members/enroll', details);
    expect(await retried.json()).toEqual(result);
  });
  it('rejects missing or forged proof and retires demo enrollment', async () => {
    const details = { ...requestBody, fullName: 'New Customer', vitals: {} };
    expect((await post('/members/enroll', details)).status).toBe(400);
    expect(
      (
        await post('/members/enroll', {
          ...details,
          verificationProof: 'forged',
        })
      ).status,
    ).toBe(401);
    expect((await post('/members/demo-enroll', details)).status).toBe(404);
    expect(stored).toBeNull();
  });
  it('propagates resend cooldowns with Retry-After', async () => {
    otp.request.mockRejectedValueOnce(new OtpRateLimitException(45));
    const response = await post('/members/enrollment/otp/request', requestBody);
    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('45');
    expect(await response.json()).toMatchObject({ retryAfter: 45 });
  });
});
