import { describe, expect, it, jest } from '@jest/globals';
import {
  GoneException,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { InviteFamilyDto, FamilyLabelDto } from './family.dto.js';
import { MembersService } from './members.service.js';
import { AuthService } from '../auth/auth.service.js';
import { FamilyService } from './family.service.js';

const member = {
  _id: 'b',
  fullName: 'Bob',
  email: 'private@example.com',
  phone_number: '9812345678',
  dateOfBirth: new Date(),
  mayaId: 'PRIVATE',
  isActive: true,
};
describe('family privacy contracts', () => {
  it('normalizes the phone and trims a private label', async () => {
    const dto = plainToInstance(InviteFamilyDto, {
      phone: '+9779812345678',
      relationship: ' Sibling ',
    });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto).toMatchObject({ phone: '9812345678', relationship: 'Sibling' });
    expect(
      await validate(plainToInstance(InviteFamilyDto, { phone: '9812345678' })),
    ).toHaveLength(0);
  });
  it.each([
    { phone: '123' },
    { phone: 9812345678 },
    { relationship: 'x'.repeat(81) },
    { relationship: 1 },
  ])('rejects invalid invitation details %j', async (input) => {
    expect(
      (
        await validate(
          plainToInstance(InviteFamilyDto, { phone: '9812345678', ...input }),
        )
      ).length,
    ).toBeGreaterThan(0);
  });
  it.each([InviteFamilyDto, FamilyLabelDto])(
    'rejects ownership, profile and permission fields',
    async (metatype) => {
      const pipe = new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      });
      await expect(
        pipe.transform(
          {
            phone: '9812345678',
            memberId: 'other',
            primaryMemberId: 'parent',
            fullName: 'Other',
            permissions: ['records'],
          },
          { type: 'body', metatype },
        ),
      ).rejects.toThrow();
    },
  );
  it('returns only the connection ID, display name and caller label', async () => {
    const links = {
      find: jest.fn().mockReturnValue({
        lean: async () => [
          {
            _id: 'internal',
            invitationId: 'connection',
            inviterId: 'a',
            recipientId: 'b',
            inviterLabel: 'my label',
            recipientLabel: 'their secret label',
            recipientPhone: '9812345678',
          },
        ],
      }),
    };
    const members = {
      find: jest
        .fn()
        .mockReturnValue({ select: () => ({ lean: async () => [member] }) }),
    };
    const service = new FamilyService(
      links as never,
      {} as never,
      members as never,
      {} as never,
      {} as never,
    );
    expect(await service.getFamily('a')).toEqual([
      { _id: 'connection', fullName: 'Bob', relationship: 'my label' },
    ]);
    expect(links.find).toHaveBeenCalledWith({
      status: 'accepted',
      $or: [{ inviterId: 'a' }, { recipientId: 'a' }],
    });
  });
  it('requires the authenticated verified phone before accepting an invitation', async () => {
    const findOne = jest.fn().mockReturnValue(null);
    const links = { findOne, findOneAndUpdate: jest.fn() };
    const members = { findOne: async () => ({ phone_number: '9812345679' }) };
    const service = new FamilyService(
      links as never,
      {} as never,
      members as never,
      {} as never,
      {} as never,
    );
    await expect(service.accept('b', 'invite')).rejects.toThrow();
    expect(findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        recipientPhone: '9812345679',
        status: 'pending',
      }),
    );
    expect(links.findOneAndUpdate).not.toHaveBeenCalled();
  });
  it('retires legacy creation and resend without touching saved profiles', async () => {
    const service = new MembersService(
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    await expect(
      service.createFamilyMember('a', {
        fullName: 'Legacy',
        relationship: 'Child',
      }),
    ).rejects.toThrow(GoneException);
    await expect(service.resendFamilyInvite('a', 'legacy')).rejects.toThrow(
      GoneException,
    );
  });
  it.each([{ isActive: false }, { isActive: true, primaryMemberId: 'a' }])(
    'preserves legacy login and refresh restrictions %j',
    async (legacy) => {
      const model = {
        findOne: async () => legacy,
        findById: async () => legacy,
      };
      const auth = new AuthService(
        model as never,
        {} as never,
        {
          rotate: async () => ({ memberId: 'legacy', sessionId: 's' }),
        } as never,
        {} as never,
      );
      await expect(
        auth.authenticateOtp({
          phone: '9812345678',
          purpose: 'login',
          verifiedVia: 'sms',
        }),
      ).rejects.toThrow(UnauthorizedException);
      await expect(auth.refresh('refresh')).rejects.toThrow(
        UnauthorizedException,
      );
    },
  );
});
