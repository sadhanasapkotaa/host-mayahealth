import { describe, it, expect, jest } from '@jest/globals';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AuthService } from './auth.service.js';
import { AuthController } from './auth.controller.js';
import { RequestOtpDto } from './dto/otp.dto.js';
import { OtpRateLimitException } from './otp.service.js';
import { localCustomerMayaId } from '../../otp.config.js';
const phone = '9812345678';
const member = {
  _id: 'member',
  mayaId: 'MAYA123',
  fullName: 'Name',
  phone_number: phone,
  isActive: true,
};
function setup(existing: object | null = member) {
  const model = {
    findOne: jest
      .fn<() => Promise<object | null>>()
      .mockResolvedValue(existing),
    findOneAndUpdate: jest
      .fn<
        (
          filter: object,
          update: object,
          options: object,
        ) => Promise<object | null>
      >()
      .mockResolvedValue(existing),
    create: jest
      .fn<(input: object) => Promise<object>>()
      .mockResolvedValue(member),
  };
  const refresh = {
    revokeAllForMember: jest
      .fn<() => Promise<void>>()
      .mockResolvedValue(undefined),
    create: jest
      .fn<() => Promise<object>>()
      .mockResolvedValue({ token: 'refresh', sessionId: 'session' }),
  };
  const jwt = {
    signAsync: jest.fn<() => Promise<string>>().mockResolvedValue('access'),
  };
  const rewards = {
    evaluateProfile: jest
      .fn<() => Promise<void>>()
      .mockResolvedValue(undefined),
  };
  return {
    auth: new AuthService(
      model as never,
      jwt as never,
      refresh as never,
      rewards as never,
    ),
    model,
    refresh,
  };
}
describe('customer SMS authentication', () => {
  it('issues a test session only for the local fixture and preserves its verification status', async () => {
    const input = {
      phone,
      purpose: 'login' as const,
      verifiedVia: 'test' as const,
    };
    const fixture = setup({ ...member, mayaId: 'MAYA-LOCAL-CUSTOMER' });
    await expect(fixture.auth.authenticateOtp(input)).resolves.toHaveProperty(
      'accessToken',
    );
    expect(fixture.model.findOneAndUpdate).not.toHaveBeenCalled();
    await expect(setup().auth.authenticateOtp(input)).rejects.toThrow(
      'Unable to continue',
    );

    const registration = setup(null);
    await registration.auth.authenticateOtp({
      ...input,
      purpose: 'register',
      fullName: 'Tester',
    });
    expect(registration.model.create).toHaveBeenCalledWith(
      expect.objectContaining({
        mayaId: localCustomerMayaId(phone),
        phoneVerified: false,
      }),
    );
    expect(registration.model.create.mock.calls[0][0]).not.toHaveProperty(
      'verified_via',
    );
  });
  it('accepts newly registered test fixtures with distinct Maya IDs', async () => {
    const otherPhone = '9800000009';
    expect(localCustomerMayaId(otherPhone)).not.toBe(localCustomerMayaId(phone));
    const fixture = setup({ ...member, phone_number: otherPhone, mayaId: localCustomerMayaId(otherPhone) });
    await expect(fixture.auth.authenticateOtp({
      phone: otherPhone,
      purpose: 'login',
      verifiedVia: 'test',
    })).resolves.toHaveProperty('accessToken');
  });
  it('logs in existing members without passwords and marks their phone verified', async () => {
    const { auth, model } = setup();
    expect(await auth.canRequestOtp(phone, 'login')).toBe(true);
    expect(
      await auth.authenticateOtp({
        phone,
        purpose: 'login',
        verifiedVia: 'sms',
      }),
    ).toMatchObject({ accessToken: 'access', refreshToken: 'refresh' });
    expect(model.findOneAndUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ isActive: true }),
      {
        $set: expect.objectContaining({
          phoneVerified: true,
          verified_via: 'sms',
        }),
      },
      expect.anything(),
    );
    expect(model.create).not.toHaveBeenCalled();
  });
  it('registers directly without password credentials and rejects unknown login', async () => {
    const { auth, model } = setup(null);
    expect(await auth.canRequestOtp(phone, 'register')).toBe(true);
    expect(await auth.canRequestOtp(phone, 'login')).toBe(false);
    await expect(
      auth.authenticateOtp({ phone, purpose: 'login', verifiedVia: 'sms' }),
    ).rejects.toThrow('Unable to continue');
    await auth.authenticateOtp({
      phone,
      purpose: 'register',
      fullName: 'Name',
      verifiedVia: 'sms',
    });
    expect(model.create).toHaveBeenCalledWith(
      expect.objectContaining({
        phone_number: phone,
        fullName: 'Name',
        phoneVerified: true,
      }),
    );
    expect(model.create.mock.calls[0]?.[0]).not.toHaveProperty('passwordHash');
  });
  it('supports enrolled accounts without creating duplicate registrations', async () => {
    const { auth, model } = setup();
    await auth.authenticateOtp({
      phone,
      purpose: 'register',
      fullName: 'Other name',
      verifiedVia: 'sms',
    });
    expect(model.create).not.toHaveBeenCalled();
  });
  it.each([
    { ...member, isActive: false },
    { ...member, primaryMemberId: 'parent' },
  ])('blocks ineligible accounts', async (existing) => {
    const { auth } = setup(existing);
    expect(await auth.canRequestOtp(phone, 'login')).toBe(false);
    await expect(
      auth.authenticateOtp({ phone, purpose: 'login', verifiedVia: 'sms' }),
    ).rejects.toThrow('Unable to continue');
  });
  it('rejects non-SMS verification and accounts deactivated during verification', async () => {
    const { auth, model } = setup();
    await expect(
      auth.authenticateOtp({
        phone,
        purpose: 'login',
        verifiedVia: 'whatsapp',
      }),
    ).rejects.toThrow('SMS verification');
    model.findOneAndUpdate.mockResolvedValueOnce(null);
    await expect(
      auth.authenticateOtp({ phone, purpose: 'login', verifiedVia: 'sms' }),
    ).rejects.toThrow('Unable to continue');
  });
  it('rejects registration without a name and handles duplicate phone races', async () => {
    const { auth, model } = setup(null);
    await expect(
      auth.authenticateOtp({ phone, purpose: 'register', verifiedVia: 'sms' }),
    ).rejects.toThrow('Unable to continue');
    model.create.mockRejectedValueOnce({ code: 11000 });
    await expect(
      auth.authenticateOtp({
        phone,
        purpose: 'register',
        fullName: 'Name',
        verifiedVia: 'sms',
      }),
    ).rejects.toThrow('Unable to continue');
  });
  it.each(['password_setup', 'password_reset'])(
    'rejects obsolete purpose %s',
    async (purpose) => {
      expect(
        await validate(
          plainToInstance(RequestOtpDto, { phoneNumber: phone, purpose }),
        ),
      ).not.toHaveLength(0);
    },
  );
  it('returns sessions after OTP verification and forwards rate limits', async () => {
    const { auth } = setup();
    const verified = {
      phone,
      purpose: 'login' as const,
      verifiedVia: 'sms' as const,
    };
    const otp = {
      verify: jest
        .fn<() => Promise<typeof verified>>()
        .mockResolvedValue(verified),
    };
    const controller = new AuthController(auth, otp as never);
    const response = { setHeader: jest.fn() };
    const input = {
      phoneNumber: phone,
      purpose: 'login' as const,
      otp: '123456',
    };
    const request = { socket: { remoteAddress: 'ip' } };
    await expect(
      controller.verifyOtp(input, request as never, response as never),
    ).resolves.toHaveProperty('accessToken');
    otp.verify.mockRejectedValueOnce(new OtpRateLimitException(60));
    await expect(
      controller.verifyOtp(input, request as never, response as never),
    ).rejects.toThrow(OtpRateLimitException);
    expect(response.setHeader).toHaveBeenCalledWith('Retry-After', '60');
  });
});
