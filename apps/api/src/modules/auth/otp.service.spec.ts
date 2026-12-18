import { describe, expect, it, jest } from '@jest/globals';
import { UnauthorizedException } from '@nestjs/common';
import { OtpService, OtpRateLimitException } from './otp.service.js';
import type { OtpPurpose } from '@mayahealth/types/customer';

const phone = '9812345678';
type Challenge = {
  phone: string;
  purpose: OtpPurpose | 'enrollment';
  context?: string;
  consentAcceptedAt?: Date;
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
function setup(useSms = true) {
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
          phone: (_filter as { phone: string }).phone,
          context: (values.context as { $literal: string }).$literal,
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
          stored.phone === filter.phone &&
          (!filter.purpose || stored.purpose === filter.purpose) &&
          (!filter.context || stored.context === filter.context) &&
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
  const settings: Record<string, unknown> = {
    USE_SMS: useSms,
    LOCAL_TEST_OTP: '999999',
    LOCAL_CUSTOMER_PHONE: [phone, '9800000009'],
    LOCAL_ENROLLMENT_PHONE: ['9800000002', '9800000008'],
    OTP_HMAC_SECRET: Buffer.alloc(32, 7).toString('base64'),
  };
  const config = { getOrThrow: (name: string) => settings[name] };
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
  it.each(['login', 'register'] as const)(
    'checks the local test code for %s without sending SMS',
    async (purpose) => {
      const { service, channel } = setup(false);
      const request = { phoneNumber: phone, purpose };
      const verify = (otp: string) => service.verify({ ...request, otp }, 'ip');
      await expect(verify('999999')).rejects.toThrow(UnauthorizedException);
      await service.request(request, 'ip');
      expect(channel.send).not.toHaveBeenCalled();
      await expect(verify('000000')).rejects.toThrow(UnauthorizedException);
      await expect(verify('999999')).resolves.toHaveProperty(
        'verifiedVia',
        'test',
      );
      await expect(verify('999999')).rejects.toThrow(UnauthorizedException);
    },
  );

  it.each([
    { phoneNumber: '9800000009', purpose: 'login', context: undefined },
    { phoneNumber: '9800000008', purpose: 'enrollment', context: 'enrollment-request' },
  ] as const)('uses the shared OTP for $phoneNumber', async ({ context, ...request }) => {
    const { service, channel } = setup(false);
    await service.request(request, 'ip', true, context);
    await expect(service.verify({ ...request, otp: '999999' }, 'ip', context))
      .resolves.toMatchObject({ phone: request.phoneNumber, verifiedVia: 'test' });
    expect(channel.send).not.toHaveBeenCalled();
  });

  it('rejects an outstanding test challenge after switching to SMS', async () => {
    const local = setup(false);
    const sms = setup();
    const request = { phoneNumber: phone, purpose: 'login' as const };
    await local.service.request(request, 'ip');
    sms.setStored(local.getStored());
    await expect(
      sms.service.verify({ ...request, otp: '999999' }, 'ip'),
    ).rejects.toThrow(UnauthorizedException);
    await sms.service.request(request, 'ip');
    local.setStored(sms.getStored());
    await expect(
      local.service.verify({ ...request, otp: sms.getCode() }, 'ip'),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('burns requests for other phone numbers in test mode', async () => {
    const { service, channel, getStored } = setup(false);
    await service.request(
      { phoneNumber: '9800000002', purpose: 'register' },
      'ip',
    );
    expect(channel.send).not.toHaveBeenCalled();
    expect(getStored().state).toBe('burned');
  });
  it.each(['register', 'login'] as const)(
    'verifies %s without requiring a name for login',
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
  it('cannot use a registration OTP for login', async () => {
    const { service, getCode, getStored } = setup();
    await service.request(
      { phoneNumber: phone, purpose: 'register', fullName: 'Name' },
      'ip',
    );
    await expect(
      service.verify(
        { phoneNumber: phone, purpose: 'login', otp: getCode() },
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
    await service.request({ phoneNumber: phone, purpose: 'login' }, 'ip');
    const expiry = getStored().expiresAt;
    getStored().expiresAt = new Date(0);
    await expect(
      service.verify(
        { phoneNumber: phone, purpose: 'login', otp: getCode() },
        'ip',
      ),
    ).rejects.toThrow(UnauthorizedException);
    getStored().expiresAt = expiry;
    const wrong = getCode() === '000000' ? '000001' : '000000';
    for (let attempt = 0; attempt < 5; attempt++)
      await expect(
        service.verify(
          { phoneNumber: phone, purpose: 'login', otp: wrong },
          'ip',
        ),
      ).rejects.toThrow(UnauthorizedException);
    expect(getStored().state).toBe('burned');
    await expect(
      service.verify(
        { phoneNumber: phone, purpose: 'login', otp: getCode() },
        'ip',
      ),
    ).rejects.toThrow(UnauthorizedException);
  });
  it('allows only one concurrent verification and rejects replay', async () => {
    const { service, getCode } = setup();
    await service.request({ phoneNumber: phone, purpose: 'login' }, 'ip');
    const input = {
      phoneNumber: phone,
      purpose: 'login' as const,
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
    await service.request({ phoneNumber: phone, purpose: 'login' }, 'ip');
    expect(getStored().generation).not.toBe(old.generation);
    expect(getStored().purpose).toBe('login');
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
      service.request({ phoneNumber: phone, purpose: 'login' }, 'ip'),
    ).rejects.toThrow(OtpRateLimitException);
  });
  it('does not spend SMS credits on ineligible identities and keeps a neutral response', async () => {
    const { service, channel, getStored, ipLimits } = setup();
    const result = await service.request(
      { phoneNumber: phone, purpose: 'login' },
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
      service.request({ phoneNumber: phone, purpose: 'login' }, 'ip'),
    ).rejects.toThrow('provider failed');
    expect(getStored().state).toBe('burned');
    expect(getStored()).not.toHaveProperty('digest');
    expect(getStored().resendAfter).toBeInstanceOf(Date);
  });
});

describe('staff-bound enrollment OTPs', () => {
  it.each([['9800000002', 'staff:pharmacy:request'], [phone, 'partner:request']])(
    'verifies the local enrollment code for %s within %s', async (phoneNumber, context) => {
    const { service, channel } = setup(false);
    const request = {
      phoneNumber,
      purpose: 'enrollment' as const,
    };
    const input = { ...request, otp: '999999' };
    await service.request(request, 'ip', true, context);
    expect(channel.send).not.toHaveBeenCalled();
    await expect(
      service.verify(input, 'ip', 'another:context'),
    ).rejects.toThrow(UnauthorizedException);
    await expect(
      service.verify(input, 'ip', context),
    ).resolves.toHaveProperty('verifiedVia', 'test');
    await expect(
      service.verify(input, 'ip', context),
    ).rejects.toThrow(UnauthorizedException);
  });
  it('rejects other staff/request contexts and customer purposes without consuming the code', async () => {
    const { service, getCode, getStored } = setup();
    await service.request(
      { phoneNumber: phone, purpose: 'enrollment' },
      'ip',
      true,
      'staff:pharmacy:request',
    );
    for (const context of [
      'other:pharmacy:request',
      'staff:other:request',
      'staff:pharmacy:other',
    ]) {
      await expect(
        service.verify(
          { phoneNumber: phone, purpose: 'enrollment', otp: getCode() },
          'ip',
          context,
        ),
      ).rejects.toThrow(UnauthorizedException);
    }
    await expect(
      service.verify(
        { phoneNumber: phone, purpose: 'register', otp: getCode() },
        'ip',
      ),
    ).rejects.toThrow(UnauthorizedException);
    expect(getStored().state).toBe('active');
    const result = await service.verify(
      { phoneNumber: phone, purpose: 'enrollment', otp: getCode() },
      'ip',
      'staff:pharmacy:request',
    );
    expect(result.consentAcceptedAt).toBeInstanceOf(Date);
    await expect(
      service.verify(
        { phoneNumber: phone, purpose: 'enrollment', otp: getCode() },
        'ip',
        'staff:pharmacy:request',
      ),
    ).rejects.toThrow(UnauthorizedException);
  });
});
