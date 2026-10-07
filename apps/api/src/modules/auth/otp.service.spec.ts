import { describe, expect, it, jest } from '@jest/globals';
import { UnauthorizedException } from '@nestjs/common';
import { OtpService, OtpRateLimitException } from './otp.service.js';
import { AuthController } from './auth.controller.js';
import type { OtpPurpose } from '@mayahealth/types/customer';

const phone = '9812345678';
type Challenge = {
  phone: string;
  purpose: OtpPurpose;
  fullName?: string;
  state: string;
  generation: string;
  attempts: number;
  expiresAt: Date;
  requestedAt?: Date[];
  resendAfter?: Date;
  digest?: string;
  salt?: string;
};
function setup() {
  let stored: Challenge | null = null;
  let sentCode = '';
  const challenges = {
    updateOne: jest
      .fn<
        (
          filter: Record<string, unknown>,
          update: {
            $set?: Record<string, unknown>;
            $unset?: Record<string, unknown>;
          },
        ) => Promise<{ modifiedCount: number }>
      >()
      .mockImplementation(async (filter, update) => {
        if (
          !stored ||
          (filter.generation && stored.generation !== filter.generation) ||
          (filter.state && stored.state !== filter.state) ||
          (filter.attempts !== undefined && stored.attempts !== filter.attempts)
        )
          return { modifiedCount: 0 };
        Object.assign(stored, update.$set);
        for (const key of Object.keys(update.$unset ?? {}))
          delete (stored as unknown as Record<string, unknown>)[key];
        return { modifiedCount: 1 };
      }),
    findOneAndUpdate: jest
      .fn<
        (
          filter: object,
          pipeline: { $set: Record<string, unknown> }[],
        ) => Promise<object>
      >()
      .mockImplementation(async (_filter, pipeline) => {
        const values = pipeline[0].$set;
        stored = {
          ...values,
          phone,
          fullName: (values.fullName as { $literal: string }).$literal,
          requestedAt: [new Date()],
          purpose: (values.purpose as { $literal: OtpPurpose }).$literal,
        } as Challenge;
        return stored;
      }),
    findOne: jest
      .fn<(filter: Record<string, unknown>) => unknown>()
      .mockImplementation((filter) => {
        const snapshot =
          stored &&
          (!filter.purpose || stored.purpose === filter.purpose) &&
          (!filter.state || stored.state === filter.state) &&
          (!filter.expiresAt || stored.expiresAt > new Date()) &&
          stored.attempts < 5
            ? { ...stored }
            : null;
        const promise = Promise.resolve(snapshot);
        return Object.assign(promise, { select: () => promise });
      }),
  };
  const ipLimits = {
    updateOne: jest.fn<() => Promise<object>>().mockResolvedValue({}),
    findOneAndUpdate: jest
      .fn<
        (
          filter: object,
          pipeline: object[],
          options: object,
        ) => Promise<object | null>
      >()
      .mockResolvedValue({}),
    findOne: jest
      .fn<() => Promise<{ requestedAt: Date[] }>>()
      .mockResolvedValue({ requestedAt: [new Date()] }),
  };
  const channel = {
    verifiedVia: 'sms',
    send: jest
      .fn<(phone: string, text: string) => Promise<void>>()
      .mockImplementation(async (_phone, text) => {
        sentCode = text.match(/\b\d{6}\b/)![0];
      }),
  };
  const config = { getOrThrow: () => Buffer.alloc(32, 7).toString('base64') };
  const service = new OtpService(
    challenges as never,
    ipLimits as never,
    channel as never,
    config as never,
  );
  return {
    service,
    channel,
    challenges,
    ipLimits,
    getCode: () => sentCode,
    getStored: () => stored!,
    setStored: (value: Challenge) => {
      stored = value;
    },
  };
}

describe('purpose-bound customer OTPs', () => {
  it.each(['register', 'password_setup', 'password_reset'] as const)(
    'verifies %s without requiring a name for password operations',
    async (purpose) => {
      const { service, getCode, getStored } = setup();
      await service.request(
        {
          phoneNumber: phone,
          purpose,
          ...(purpose === 'register' ? { fullName: 'Name' } : {}),
        },
        '127.0.0.1',
      );
      const result = await service.verify(
        { phoneNumber: phone, purpose, otp: getCode() },
        '127.0.0.1',
      );
      expect(result).toMatchObject({ phone, purpose, verifiedVia: 'sms' });
      expect(result).not.toHaveProperty('accessToken');
      expect(getStored().state).toBe('consumed');
      expect(getStored()).not.toHaveProperty('digest');
    },
  );
  it('cannot use a registration OTP for password reset', async () => {
    const { service, getCode, getStored } = setup();
    await service.request(
      { phoneNumber: phone, purpose: 'register', fullName: 'Name' },
      'ip',
    );
    await expect(
      service.verify(
        { phoneNumber: phone, purpose: 'password_reset', otp: getCode() },
        'ip',
      ),
    ).rejects.toThrow(UnauthorizedException);
    expect(getStored().state).toBe('active');
    await expect(
      service.verify(
        { phoneNumber: phone, purpose: 'register', otp: getCode() },
        'ip',
      ),
    ).resolves.toHaveProperty('phone');
  });
  it('rejects expired codes and burns a code after five wrong guesses', async () => {
    const { service, getCode, getStored } = setup();
    await service.request(
      { phoneNumber: phone, purpose: 'password_setup' },
      'ip',
    );
    const expiry = getStored().expiresAt;
    getStored().expiresAt = new Date(0);
    await expect(
      service.verify(
        { phoneNumber: phone, purpose: 'password_setup', otp: getCode() },
        'ip',
      ),
    ).rejects.toThrow(UnauthorizedException);
    getStored().expiresAt = expiry;
    const wrong = getCode() === '000000' ? '000001' : '000000';
    for (let attempt = 0; attempt < 5; attempt++)
      await expect(
        service.verify(
          { phoneNumber: phone, purpose: 'password_setup', otp: wrong },
          'ip',
        ),
      ).rejects.toThrow(UnauthorizedException);
    expect(getStored().state).toBe('burned');
    await expect(
      service.verify(
        { phoneNumber: phone, purpose: 'password_setup', otp: getCode() },
        'ip',
      ),
    ).rejects.toThrow(UnauthorizedException);
  });
  it('allows only one concurrent verification and rejects replay', async () => {
    const { service, getCode } = setup();
    await service.request(
      { phoneNumber: phone, purpose: 'password_reset' },
      'ip',
    );
    const input = {
      phoneNumber: phone,
      purpose: 'password_reset' as const,
      otp: getCode(),
    };
    const results = await Promise.allSettled([
      service.verify(input, 'ip'),
      service.verify(input, 'ip'),
    ]);
    expect(
      results.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);
    await expect(service.verify(input, 'ip')).rejects.toThrow(
      UnauthorizedException,
    );
  });
  it('resending replaces the prior challenge even when the purpose changes', async () => {
    const { service, getCode, getStored, setStored } = setup();
    await service.request(
      { phoneNumber: phone, purpose: 'register', fullName: 'Name' },
      'ip',
    );
    const old = { ...getStored() };
    const code = getCode();
    await service.request(
      { phoneNumber: phone, purpose: 'password_setup' },
      'ip',
    );
    expect(getStored().generation).not.toBe(old.generation);
    expect(getStored().purpose).toBe('password_setup');
    // Even if a resend happens to produce the same six digits, the old purpose is invalid.
    await expect(
      service.verify(
        { phoneNumber: phone, purpose: 'register', otp: code },
        'ip',
      ),
    ).rejects.toThrow(UnauthorizedException);
    setStored(old);
  });
  it('reserves the same phone cooldown and hourly budget across purposes', async () => {
    const { service, challenges } = setup();
    await service.request(
      { phoneNumber: phone, purpose: 'register', fullName: 'Name' },
      'ip',
    );
    const [filter] = challenges.findOneAndUpdate.mock.calls[0];
    expect(filter).toEqual(
      expect.objectContaining({
        phone,
        $expr: expect.objectContaining({ $and: expect.any(Array) }),
      }),
    );
    expect(filter).not.toHaveProperty('purpose');
    challenges.findOneAndUpdate.mockResolvedValueOnce(null as never);
    await expect(
      service.request({ phoneNumber: phone, purpose: 'password_reset' }, 'ip'),
    ).rejects.toThrow(OtpRateLimitException);
  });
  it('does not spend SMS credits on ineligible identities and keeps a neutral response', async () => {
    const { service, channel, getStored, ipLimits } = setup();
    const result = await service.request(
      { phoneNumber: phone, purpose: 'password_reset' },
      'ip',
      false,
    );
    expect(result).toMatchObject({ expiresIn: 300, retryAfter: 60 });
    expect(channel.send).not.toHaveBeenCalled();
    expect(getStored().state).toBe('burned');
    expect(ipLimits.findOneAndUpdate).toHaveBeenCalled();
  });
  it('burns failed sends and preserves the reserved cooldown', async () => {
    const { service, channel, getStored } = setup();
    channel.send.mockRejectedValueOnce(new Error('provider failed'));
    await expect(
      service.request({ phoneNumber: phone, purpose: 'password_setup' }, 'ip'),
    ).rejects.toThrow('provider failed');
    expect(getStored().state).toBe('burned');
    expect(getStored()).not.toHaveProperty('digest');
    expect(getStored().resendAfter).toBeInstanceOf(Date);
  });
  it('uses persistent 10/phone and 30/IP password budgets without sending SMS', async () => {
    const { service, ipLimits, channel } = setup();
    await service.reserveLogin(phone, '::ffff:127.0.0.1');
    expect(
      ipLimits.findOneAndUpdate.mock.calls.map(
        ([filter]) => (filter as { $expr: { $lt: unknown[] } }).$expr.$lt[1],
      ),
    ).toEqual([10, 30]);
    expect(channel.send).not.toHaveBeenCalled();
    ipLimits.findOneAndUpdate.mockResolvedValueOnce(null);
    await expect(service.reserveLogin(phone, '127.0.0.1')).rejects.toThrow(
      OtpRateLimitException,
    );
  });
});

describe('authentication controller', () => {
  it('password login reserves a budget but never requests an OTP', async () => {
    const otp = {
      reserveLogin: jest.fn<() => Promise<void>>().mockResolvedValue(undefined),
      request: jest.fn(),
    };
    const auth = {
      login: jest
        .fn<() => Promise<object>>()
        .mockResolvedValue({ accessToken: 'session' }),
    };
    const controller = new AuthController(auth as never, otp as never);
    const response = { setHeader: jest.fn() };
    await controller.login(
      { phoneNumber: phone, password: 'password' },
      { socket: { remoteAddress: 'ip' } } as never,
      response as never,
    );
    expect(auth.login).toHaveBeenCalled();
    expect(otp.request).not.toHaveBeenCalled();
    otp.reserveLogin.mockRejectedValueOnce(new OtpRateLimitException(60));
    await expect(
      controller.login(
        { phoneNumber: phone, password: 'password' },
        { socket: { remoteAddress: 'ip' } } as never,
        response as never,
      ),
    ).rejects.toThrow(OtpRateLimitException);
    expect(response.setHeader).toHaveBeenCalledWith('Retry-After', '60');
    expect(auth.login).toHaveBeenCalledTimes(1);
  });
});
