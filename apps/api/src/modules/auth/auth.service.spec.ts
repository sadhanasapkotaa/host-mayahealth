import { describe, expect, it, jest } from '@jest/globals';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service.js';
import { JwtStrategy } from './strategies/jwt.strategy.js';
import type { OtpPurpose } from '@mayahealth/types/customer';
import { validNewPassword } from '@mayahealth/types/password';
import { PasswordActionDto } from './dto/password-action.dto.js';
import { RequestOtpDto, VerifyOtpDto } from './dto/otp.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

const phone = '9812345678';
const password = 'A long passphrase!';
const token = 'a'.repeat(64);
const enrolled = {
  _id: 'member-a',
  mayaId: 'MAYA-existing',
  fullName: 'Existing name',
  phone_number: phone,
  isActive: true,
  phoneVerified: false,
  passwordVersion: 0,
};
type TestMember = typeof enrolled & {
  passwordHash?: string;
  primaryMemberId?: string;
};
function setup(initial: TestMember | null = null) {
  let member = initial;
  const grants: Record<string, unknown>[] = [];
  const query = <T>(get: () => T) => {
    const promise = Promise.resolve().then(get);
    return Object.assign(promise, { select: () => promise });
  };
  const members = {
    findOne: jest.fn().mockImplementation(() => query(() => member)),
    findById: jest.fn().mockImplementation(() => query(() => member)),
    create: jest
      .fn<(input: Record<string, unknown>) => Promise<TestMember>>()
      .mockImplementation(async (input) => {
        if (member) throw { code: 11000 };
        member = { ...input, _id: 'member-new' } as TestMember;
        return member;
      }),
    findOneAndUpdate: jest
      .fn<
        (
          filter: Record<string, unknown>,
          update: {
            $set: Partial<TestMember>;
            $inc: { passwordVersion: number };
          },
        ) => Promise<TestMember | null>
      >()
      .mockImplementation(async (filter, update) => {
        if (
          !member ||
          !member.isActive ||
          member.primaryMemberId ||
          (filter.passwordHash ?? undefined) !== member.passwordHash
        )
          return null;
        member = {
          ...member,
          ...update.$set,
          passwordVersion: member.passwordVersion + update.$inc.passwordVersion,
        };
        return member;
      }),
  };
  const actions = {
    create: jest
      .fn<(value: Record<string, unknown>) => Promise<void>>()
      .mockImplementation(async (value) => {
        grants.push(value);
      }),
    findOneAndDelete: jest
      .fn<(filter: Record<string, unknown>) => unknown>()
      .mockImplementation((filter) =>
        query(() => {
          const index = grants.findIndex(
            (grant) =>
              grant.tokenHash === filter.tokenHash &&
              grant.purpose === filter.purpose &&
              (grant.expiresAt as Date) > new Date(),
          );
          return index === -1 ? null : grants.splice(index, 1)[0];
        }),
      ),
  };
  const refresh = {
    create: jest
      .fn<() => Promise<object>>()
      .mockResolvedValue({ token: 'refresh', sessionId: 'session' }),
    revokeAllForMember: jest
      .fn<() => Promise<void>>()
      .mockResolvedValue(undefined),
    rotate: jest.fn<() => Promise<object>>().mockResolvedValue({
      memberId: 'member-a',
      sessionId: 'session',
      passwordVersion: 0,
    }),
  };
  const jwt = {
    signAsync: jest
      .fn<(payload: object) => Promise<string>>()
      .mockResolvedValue('access'),
  };
  const rewards = {
    evaluateProfile: jest
      .fn<() => Promise<void>>()
      .mockResolvedValue(undefined),
  };
  const auth = new AuthService(
    members as never,
    jwt as never,
    refresh as never,
    rewards as never,
    actions as never,
  );
  const seedGrant = (
    purpose: OtpPurpose,
    extras: Record<string, unknown> = {},
  ) =>
    grants.push({
      tokenHash: createHash('sha256').update(token).digest('hex'),
      purpose,
      phone,
      fullName: 'New name',
      verifiedVia: 'sms',
      expiresAt: new Date(Date.now() + 600000),
      ...(initial
        ? { memberId: initial._id, previousPasswordHash: initial.passwordHash }
        : {}),
      ...extras,
    });
  return {
    auth,
    members,
    actions,
    refresh,
    jwt,
    rewards,
    grants,
    seedGrant,
    getMember: () => member,
    setMember: (next: TestMember | null) => {
      member = next;
    },
  };
}

describe('customer password authentication', () => {
  it('verification creates only a hashed action grant, without creating an account or issuing a session', async () => {
    const { auth, actions, members, refresh } = setup();
    const result = await auth.authorizePassword({
      phone,
      fullName: 'New name',
      purpose: 'register',
      verifiedVia: 'sms',
    });
    expect(result).toMatchObject({ expiresIn: 600 });
    expect(result.actionToken).toMatch(/^[a-f0-9]{64}$/);
    expect(actions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        tokenHash: createHash('sha256')
          .update(result.actionToken)
          .digest('hex'),
        purpose: 'register',
      }),
    );
    expect(actions.create.mock.calls[0][0]).not.toHaveProperty('actionToken');
    expect(members.create).not.toHaveBeenCalled();
    expect(refresh.create).not.toHaveBeenCalled();
  });
  it('registers after verification and saves bcrypt credentials without leaking them', async () => {
    const { auth, seedGrant, getMember } = setup();
    seedGrant('register');
    const result = await auth.completePassword(
      { actionToken: token, password },
      'register',
    );
    expect(result).toHaveProperty('accessToken', 'access');
    expect(result).not.toHaveProperty('member.passwordHash');
    expect(await bcrypt.compare(password, getMember()!.passwordHash!)).toBe(
      true,
    );
    expect(bcrypt.getRounds(getMember()!.passwordHash!)).toBe(12);
    expect(getMember()).toMatchObject({
      phoneVerified: true,
      passwordVersion: 1,
    });
  });
  it.each(['register', 'password_setup'] as const)(
    'claims an enrolled member in place through %s',
    async (purpose) => {
      const { auth, seedGrant, members, getMember } = setup({ ...enrolled });
      seedGrant(purpose);
      await auth.completePassword({ actionToken: token, password }, purpose);
      expect(members.create).not.toHaveBeenCalled();
      expect(getMember()).toMatchObject({
        _id: enrolled._id,
        mayaId: enrolled.mayaId,
        fullName: enrolled.fullName,
        passwordVersion: 1,
      });
    },
  );
  it.each(['register', 'password_setup', 'password_reset'] as const)(
    'rejects missing proof for %s',
    async (purpose) => {
      const { auth, members } = setup();
      await expect(
        auth.completePassword({ actionToken: token, password }, purpose),
      ).rejects.toThrow(UnauthorizedException);
      expect(members.create).not.toHaveBeenCalled();
    },
  );
  it('rejects expired and wrong-purpose grants without consuming a valid different-purpose grant', async () => {
    const { auth, seedGrant, grants } = setup();
    seedGrant('register');
    await expect(
      auth.completePassword({ actionToken: token, password }, 'password_reset'),
    ).rejects.toThrow(UnauthorizedException);
    expect(grants).toHaveLength(1);
    grants[0].expiresAt = new Date(0);
    await expect(
      auth.completePassword({ actionToken: token, password }, 'register'),
    ).rejects.toThrow(UnauthorizedException);
  });
  it('allows only one simultaneous completion and rejects later replay', async () => {
    const { auth, seedGrant, members } = setup();
    seedGrant('register');
    const results = await Promise.allSettled([
      auth.completePassword({ actionToken: token, password }, 'register'),
      auth.completePassword({ actionToken: token, password }, 'register'),
    ]);
    expect(
      results.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);
    expect(members.create).toHaveBeenCalledTimes(1);
    await expect(
      auth.completePassword({ actionToken: token, password }, 'register'),
    ).rejects.toThrow(UnauthorizedException);
  });
  it('does not overwrite a password established after verification', async () => {
    const stored = {
      ...enrolled,
      phoneVerified: true,
      passwordHash: await bcrypt.hash('old-password', 4),
    };
    const { auth, seedGrant, setMember, getMember } = setup(stored);
    seedGrant('password_reset');
    const newer = {
      ...stored,
      passwordHash: await bcrypt.hash('newer-password', 4),
      passwordVersion: 1,
    };
    setMember(newer);
    await expect(
      auth.completePassword({ actionToken: token, password }, 'password_reset'),
    ).rejects.toThrow(UnauthorizedException);
    expect(getMember()!.passwordHash).toBe(newer.passwordHash);
  });
  it('resets a password, revokes sessions and requires a fresh login', async () => {
    const stored = {
      ...enrolled,
      phoneVerified: true,
      passwordHash: await bcrypt.hash('old-password', 4),
    };
    const { auth, seedGrant, refresh, jwt, getMember } = setup(stored);
    seedGrant('password_reset');
    await expect(
      auth.completePassword({ actionToken: token, password }, 'password_reset'),
    ).resolves.toEqual({ success: true });
    expect(refresh.revokeAllForMember).toHaveBeenCalled();
    expect(refresh.create).not.toHaveBeenCalled();
    expect(jwt.signAsync).not.toHaveBeenCalled();
    expect(getMember()!.passwordVersion).toBe(1);
  });
  it('does not create accounts through reset or setup', async () => {
    const { auth, actions, members } = setup();
    for (const purpose of ['password_setup', 'password_reset'] as const) {
      expect(await auth.canRequestOtp(phone, purpose)).toBe(false);
      await expect(
        auth.authorizePassword({ phone, purpose, verifiedVia: 'sms' }),
      ).rejects.toThrow(UnauthorizedException);
    }
    expect(actions.create).not.toHaveBeenCalled();
    expect(members.create).not.toHaveBeenCalled();
  });
  it('accepts an existing shorter password on login without granting OTP setup access', async () => {
    const stored = {
      ...enrolled,
      phoneVerified: true,
      passwordHash: await bcrypt.hash('legacy8!', 4),
    };
    const { auth, actions, jwt, refresh } = setup(stored);
    expect(await auth.canRequestOtp(phone, 'register')).toBe(false);
    expect(await auth.canRequestOtp(phone, 'password_setup')).toBe(false);
    expect(await auth.canRequestOtp(phone, 'password_reset')).toBe(true);
    await expect(
      auth.login({ phoneNumber: phone, password: 'legacy8!' }),
    ).resolves.toHaveProperty('accessToken');
    expect(actions.create).not.toHaveBeenCalled();
    expect(jwt.signAsync).toHaveBeenCalledWith(
      expect.objectContaining({ passwordVersion: 0 }),
    );
    expect(refresh.create).toHaveBeenCalled();
    await expect(
      auth.login({ phoneNumber: phone, password: 'incorrect' }),
    ).rejects.toThrow('Invalid phone number or password');
  });
  it.each([
    { isActive: false },
    { primaryMemberId: 'parent' },
    { phoneVerified: false },
  ])('blocks password login for ineligible accounts %j', async (flags) => {
    const { auth } = setup({
      ...enrolled,
      phoneVerified: true,
      passwordHash: await bcrypt.hash(password, 4),
      ...flags,
    });
    await expect(auth.login({ phoneNumber: phone, password })).rejects.toThrow(
      UnauthorizedException,
    );
  });
  it('rechecks inactive and family eligibility after verification', async () => {
    for (const flags of [{ isActive: false }, { primaryMemberId: 'parent' }]) {
      const { auth, seedGrant, setMember, members } = setup({ ...enrolled });
      seedGrant('password_setup');
      setMember({ ...enrolled, ...flags });
      await expect(
        auth.completePassword(
          { actionToken: token, password },
          'password_setup',
        ),
      ).rejects.toThrow(UnauthorizedException);
      expect(members.findOneAndUpdate).not.toHaveBeenCalled();
    }
  });
  it('requires current-password proof to change credentials and revokes existing sessions', async () => {
    const { auth, refresh, getMember } = setup({
      ...enrolled,
      phoneVerified: true,
      passwordHash: await bcrypt.hash('old-password', 4),
    });
    await expect(
      auth.changePassword(enrolled._id, {
        currentPassword: 'wrong',
        newPassword: password,
      }),
    ).rejects.toThrow(UnauthorizedException);
    await expect(
      auth.changePassword(enrolled._id, {
        currentPassword: 'old-password',
        newPassword: password,
      }),
    ).resolves.toEqual({ success: true });
    expect(refresh.revokeAllForMember).toHaveBeenCalled();
    expect(getMember()!.passwordVersion).toBe(1);
  });
  it('rejects refresh tokens from before a password change', async () => {
    const { auth } = setup({ ...enrolled, passwordVersion: 1 });
    await expect(auth.refresh('old-refresh')).rejects.toThrow(
      UnauthorizedException,
    );
  });
  it('rejects old access tokens even if a simultaneous login created a session after reset', async () => {
    const members = {
      findById: async () => ({ ...enrolled, passwordVersion: 1 }),
    };
    const strategy = new JwtStrategy(
      members as never,
      { getOrThrow: () => 'test-secret' } as never,
      { validateSession: async () => true } as never,
    );
    await expect(
      strategy.validate({
        sub: enrolled._id,
        mayaId: enrolled.mayaId,
        sessionId: 'session',
        passwordVersion: 0,
      }),
    ).rejects.toThrow(UnauthorizedException);
    await expect(
      strategy.validate({
        sub: enrolled._id,
        mayaId: enrolled.mayaId,
        sessionId: 'session',
        passwordVersion: 1,
      }),
    ).resolves.toHaveProperty('memberId');
  });
  it('rejects duplicate registration races without claiming another new account', async () => {
    const { auth, seedGrant, setMember } = setup();
    seedGrant('register');
    setMember({ ...enrolled });
    await expect(
      auth.completePassword({ actionToken: token, password }, 'register'),
    ).rejects.toThrow(UnauthorizedException);
  });
});

describe('password and OTP validation', () => {
  it.each(['short', 'a'.repeat(73), 'ने'.repeat(20)])(
    'rejects invalid new passwords: %s',
    async (value) => {
      const dto = plainToInstance(PasswordActionDto, {
        actionToken: token,
        password: value,
      });
      expect((await validate(dto)).length).toBeGreaterThan(0);
      const { auth, seedGrant, grants } = setup();
      seedGrant('register');
      await expect(auth.completePassword(dto, 'register')).rejects.toThrow(
        BadRequestException,
      );
      expect(grants).toHaveLength(1);
    },
  );
  it('accepts passphrases, preserves spaces and handles Unicode byte length', async () => {
    expect(validNewPassword('  a passphrase  ')).toBe(true);
    expect(validNewPassword('a'.repeat(72))).toBe(true);
    expect(validNewPassword('क'.repeat(24))).toBe(true);
    expect(validNewPassword('क'.repeat(25))).toBe(false);
    expect(validNewPassword('😀'.repeat(12))).toBe(true);
    expect(validNewPassword('😀'.repeat(19))).toBe(false);
    expect(
      await validate(
        plainToInstance(LoginDto, { phoneNumber: phone, password: 'old8pass' }),
      ),
    ).toHaveLength(0);
  });
  it('requires an explicit supported purpose and a name only for registration', async () => {
    for (const purpose of ['password_setup', 'password_reset'])
      expect(
        await validate(
          plainToInstance(RequestOtpDto, { phoneNumber: phone, purpose }),
        ),
      ).toHaveLength(0);
    expect(
      (
        await validate(
          plainToInstance(RequestOtpDto, {
            phoneNumber: phone,
            purpose: 'register',
          }),
        )
      ).length,
    ).toBeGreaterThan(0);
    expect(
      (
        await validate(
          plainToInstance(RequestOtpDto, {
            phoneNumber: phone,
            fullName: 'Name',
          }),
        )
      ).length,
    ).toBeGreaterThan(0);
    expect(
      (
        await validate(
          plainToInstance(VerifyOtpDto, {
            phoneNumber: phone,
            otp: '123456',
            purpose: 'login',
          }),
        )
      ).length,
    ).toBeGreaterThan(0);
  });
});
