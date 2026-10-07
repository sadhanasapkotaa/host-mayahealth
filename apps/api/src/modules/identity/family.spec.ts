import { describe, expect, it, jest } from '@jest/globals';
import {
  ConflictException,
  GoneException,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import * as bcrypt from 'bcrypt';
import { CreateFamilyMemberDto } from './create-family-member.dto.js';
import { MembersService } from './members.service.js';
import { AuthService } from '../auth/auth.service.js';

function setup() {
  const documents: Record<string, unknown>[] = [];
  const sort = jest
    .fn<() => Promise<object[]>>()
    .mockImplementation(async () => documents);
  const select = jest.fn().mockReturnValue({ sort });
  const model = {
    exists: jest.fn<() => Promise<object | null>>().mockResolvedValue(null),
    create: jest
      .fn<(value: Record<string, unknown>) => Promise<object>>()
      .mockImplementation(async (value) => {
        const member = { ...value, _id: 'family-a' };
        documents.push(member);
        return member;
      }),
    find: jest.fn().mockReturnValue({ select }),
    findOne: jest
      .fn<() => Promise<object | null>>()
      .mockResolvedValue({ _id: 'family-a' }),
  };
  const rewards = {
    award: jest
      .fn<(memberId: string, type: string, eventId: string) => Promise<void>>()
      .mockResolvedValue(undefined),
  };
  const service = new MembersService(
    {} as never,
    model as never,
    rewards as never,
  );
  return { service, model, rewards, select, documents };
}

describe('saved family profiles', () => {
  it('saves a linked profile with no optional fields or invitations and lists it without credentials', async () => {
    const { service, model, rewards, select } = setup();
    const result = await service.createFamilyMember('parent-a', {
      fullName: ' Child ',
      relationship: ' Daughter ',
    });
    expect(model.create).toHaveBeenCalledWith(
      expect.objectContaining({
        fullName: 'Child',
        relationship: 'Daughter',
        primaryMemberId: 'parent-a',
        isActive: false,
        phoneVerified: false,
        familyStatus: 'active',
      }),
    );
    const stored = model.create.mock.calls[0][0];
    for (const key of [
      'email',
      'phone',
      'dateOfBirth',
      'invitationTokenHash',
      'invitationExpiresAt',
    ])
      expect(stored).not.toHaveProperty(key);
    expect(stored).not.toHaveProperty('passwordHash');
    expect(result.mayaId).toMatch(/^MAYA-/);
    expect(result).not.toHaveProperty('passwordHash');
    expect(result).not.toHaveProperty('inviteToken');
    expect(rewards.award).not.toHaveBeenCalled();
    await expect(service.getFamily('parent-a')).resolves.toEqual([result]);
    expect(model.find).toHaveBeenCalledWith({ primaryMemberId: 'parent-a' });
    expect(select).toHaveBeenCalledWith(
      '_id mayaId fullName relationship email phone dateOfBirth familyStatus',
    );
  });

  it('normalizes optional details and preserves birth date', async () => {
    const { service } = setup();
    const dto = plainToInstance(CreateFamilyMemberDto, {
      fullName: 'Relative',
      relationship: 'Parent',
      email: ' PERSON@example.com ',
      phone: '+9779812345678',
      dateOfBirth: '1980-02-01',
    });
    expect(await validate(dto)).toHaveLength(0);
    const result = await service.createFamilyMember('parent-a', dto);
    expect(result).toMatchObject({
      email: 'person@example.com',
      phone: '9812345678',
      dateOfBirth: '1980-02-01T00:00:00.000Z',
    });
  });

  it('omits blank optional inputs', async () => {
    const dto = plainToInstance(CreateFamilyMemberDto, {
      fullName: 'Child',
      relationship: 'Son',
      email: ' ',
      phone: '',
      dateOfBirth: '',
    });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.email).toBeUndefined();
    expect(dto.phone).toBeUndefined();
    expect(dto.dateOfBirth).toBeUndefined();
  });

  it.each([
    { fullName: ' ' },
    { relationship: '' },
    { email: 'bad' },
    { phone: '123' },
    { dateOfBirth: '2026-02-30' },
  ])('rejects invalid input %j', async (invalid) => {
    const dto = plainToInstance(CreateFamilyMemberDto, {
      fullName: 'Child',
      relationship: 'Son',
      ...invalid,
    });
    expect((await validate(dto)).length).toBeGreaterThan(0);
  });

  it('rejects a client-supplied parent ID', async () => {
    const pipe = new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    await expect(
      pipe.transform(
        {
          fullName: 'Child',
          relationship: 'Son',
          primaryMemberId: 'other-parent',
        },
        {
          type: 'body',
          metatype: CreateFamilyMemberDto,
        },
      ),
    ).rejects.toThrow();
  });

  it('handles existing email conflicts and database duplicate races', async () => {
    const { model, service } = setup();
    model.exists.mockResolvedValue({ _id: 'existing' });
    await expect(
      service.createFamilyMember('parent-a', {
        fullName: 'Child',
        relationship: 'Son',
        email: 'child@example.com',
      }),
    ).rejects.toThrow(ConflictException);
    expect(model.create).not.toHaveBeenCalled();
    model.exists.mockResolvedValue(null);
    model.create.mockRejectedValue({ code: 11000 });
    await expect(
      service.createFamilyMember('parent-a', {
        fullName: 'Child',
        relationship: 'Son',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('does not generate invitations for existing profiles', async () => {
    const { service } = setup();
    await expect(
      service.resendFamilyInvite('parent-a', 'family-a'),
    ).rejects.toThrow(GoneException);
  });

  it('blocks login even with a known matching password and blocks refresh', async () => {
    const member = {
      isActive: false,
      passwordHash: await bcrypt.hash('Known-test-password!', 4),
    };
    const model = {
      findOne: jest.fn().mockReturnValue({ select: async () => member }),
      findById: jest.fn<() => Promise<object>>().mockResolvedValue(member),
    };
    const refresh = {
      rotate: jest
        .fn<() => Promise<object>>()
        .mockResolvedValue({ memberId: 'family-a', sessionId: 'session-a' }),
    };
    const auth = new AuthService(
      model as never,
      {} as never,
      refresh as never,
      { evaluateProfile: async () => {} } as never,
      {} as never,
    );
    await expect(
      auth.login({
        phoneNumber: '9812345678',
        password: 'Known-test-password!',
      }),
    ).rejects.toThrow(UnauthorizedException);
    await expect(auth.refresh('test-refresh')).rejects.toThrow(
      UnauthorizedException,
    );
  });
});
