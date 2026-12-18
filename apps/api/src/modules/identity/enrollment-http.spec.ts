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
import { CustomersController } from '../midas/customers/customers.controller.js';
import { PartnerAuthGuard } from '../midas/auth/guards/partner-auth.guard.js';
import { StaffJwtGuard } from '../staff/staff-jwt.guard.js';
import { OtpRateLimitException } from '../auth/otp.service.js';
import { configureApp } from '../../app.setup.js';

const phone = '9812345678';
const requestId = 'd00e8c63-1234-4234-8234-123456789abc';
const actor = { staffId: 'staff-a', pharmacyId: 'pharmacy-a', role: 'pharmacist' };
const requestBody = { phone, requestId, consentAccepted: true };
describe('staff enrollment HTTP flow', () => {
  let app: INestApplication;
  let url: string;
  const otp = {
    request: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    verify: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
  };
  let stored: Record<string, unknown> | null = null;
  const rewards = {
    getTotalPoints: jest.fn<(memberId: string) => Promise<number>>(),
  };
  const model = {
    exists: async (filter: {
      _id?: string;
      createdByPartnerId?: string;
      isActive?: { $ne: boolean };
    }) => {
      if (!stored) return null;
      if (
        filter._id !== undefined &&
        (filter._id !== stored._id ||
          filter.createdByPartnerId !== stored.createdByPartnerId ||
          (stored.isActive === false && filter.isActive?.$ne === false))
      ) {
        return null;
      }
      return { _id: stored._id };
    },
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
      rewards as never,
      {} as never,
    );
    const module = await Test.createTestingModule({
      controllers: [MembersController, CustomersController],
      providers: [
        { provide: MembersService, useValue: members },
        { provide: MemberCardService, useValue: {} },
        { provide: EnrollmentVerificationService, useValue: verification },
      ],
    })
      .overrideGuard(PartnerAuthGuard)
      .useValue({
        canActivate: (context: any) => {
          const req = context.switchToHttp().getRequest();
          const id = req.headers.authorization?.split(' ')[1];
          if (id === 'partner-a-read') {
            req.midasPartner = { id: 'partner-a', scopes: ['points:read'] };
            return true;
          }
          if (!['partner-a', 'partner-b', 'read-only'].includes(id)) throw new UnauthorizedException();
          req.midasPartner = { id, scopes: id === 'read-only' ? ['points:read'] : ['customers:create'] };
          return true;
        },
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
    rewards.getTotalPoints.mockReset().mockResolvedValue(42.5);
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
  function post(path: string, body: object, authenticated = true, token = 'staff-session') {
    return fetch(url + path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(authenticated ? { Authorization: 'Bearer ' + token } : {}),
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
  it('requires partner scope and a proof bound to the creating partner', async () => {
    const path = '/midas/v1/customers';
    const send = (suffix: string, body: object, token = 'partner-a') =>
      post(path + suffix, body, true, token);
    for (const suffix of ['/otp/request', '/otp/verify', '']) {
      expect((await send(suffix, requestBody, 'staff-session')).status).toBe(401);
      expect((await send(suffix, requestBody, 'read-only')).status).toBe(403);
    }
    expect((await send('/otp/request', requestBody)).status).toBe(200);
    const verified = await send('/otp/verify', { ...requestBody, otp: '123456' });
    expect(verified.status).toBe(200);
    const { verificationProof } = await verified.json() as { verificationProof: string };
    const details = { ...requestBody, fullName: 'New Customer', verificationProof };
    expect((await send('', details, 'partner-b')).status).toBe(401);
    expect((await post('/members/enroll', { ...details, vitals: {} })).status).toBe(401);
    expect((await send('', { ...details, createdByPartnerId: 'partner-b' })).status).toBe(400);
    expect(stored).toBeNull();
    const created = await send('', details);
    expect(created.status).toBe(201);
    expect(stored).toMatchObject({ createdByPartnerId: 'partner-a', phoneVerified: true });
    expect(stored).not.toHaveProperty('enrollmentStaffId');
    expect(await (await send('', details)).json()).toEqual(await created.json());
  });
  it('only returns points to a partner with read scope for its active customer', async () => {
    const memberId = '507f1f77bcf86cd799439011';
    stored = { _id: memberId, createdByPartnerId: 'partner-a', isActive: true };
    const getPoints = (token?: string, id = memberId) =>
      fetch(`${url}/midas/v1/customers/${id}/points`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

    expect((await getPoints()).status).toBe(401);
    expect((await getPoints('partner-a')).status).toBe(403);
    const otherPartner = await getPoints('read-only');
    expect(otherPartner.status).toBe(404);
    const unknownCustomer = await getPoints(
      'partner-a-read',
      '507f1f77bcf86cd799439012',
    );
    expect(unknownCustomer.status).toBe(404);
    expect(await otherPartner.json()).toEqual(await unknownCustomer.json());
    expect((await getPoints('partner-a-read', 'invalid')).status).toBe(404);
    expect(rewards.getTotalPoints).not.toHaveBeenCalled();

    const response = await getPoints('partner-a-read');
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await response.json()).toEqual({ memberId, points: 42.5 });
    expect(rewards.getTotalPoints).toHaveBeenCalledWith(memberId);

    rewards.getTotalPoints.mockResolvedValueOnce(0);
    expect(await (await getPoints('partner-a-read')).json()).toEqual({
      memberId,
      points: 0,
    });
    stored.isActive = false;
    expect((await getPoints('partner-a-read')).status).toBe(404);
    expect(rewards.getTotalPoints).toHaveBeenCalledTimes(2);
  });
  it('propagates resend cooldowns with Retry-After', async () => {
    otp.request.mockRejectedValueOnce(new OtpRateLimitException(45));
    const response = await post('/members/enrollment/otp/request', requestBody);
    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('45');
    expect(await response.json()).toMatchObject({ retryAfter: 45 });
  });
});
