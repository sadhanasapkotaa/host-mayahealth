import { jest } from '@jest/globals';
import { OrganizationInvitationsService } from './organization-invitations.service.js';

const org = '111111111111111111111111';
const id = '222222222222222222222222';
const phone = '9800000001';
const query = <T>(result: T) => ({
  select: () => ({ lean: async () => result }),
  lean: async () => result,
});

it('previews roster changes and imports only verified Maya IDs and phone invitations', async () => {
  const db = {
    find: jest.fn(() => query([])),
    updateOne: jest.fn(async () => ({ upsertedCount: 1 })),
  };
  const members = {
    find: () =>
      query([
        { _id: 'confirmed', mayaId: 'MAYA-ONE', phoneVerified: true },
        { _id: 'unverified', mayaId: 'MAYA-TWO', phoneVerified: false },
      ]),
  };
  const roster = {
    requireManager: jest.fn(),
    linkMember: jest.fn(async () => true),
  };
  const service = new OrganizationInvitationsService(
    db as never,
    {} as never,
    { distinct: async () => [] } as never,
    members as never,
    roster as never,
  );
  const rows = [
    { mayaId: 'MAYA-ONE' },
    { mayaId: 'MAYA-TWO' },
    { phone: '+9779800000001' },
    { phone },
  ];
  expect(
    (await service.import(org, 'manager', rows, false)).map(
      (row) => row.status,
    ),
  ).toEqual([
    'ready_member',
    'verification_required',
    'ready_invite',
    'duplicate',
  ]);
  expect(db.updateOne).not.toHaveBeenCalled();
  expect(roster.linkMember).not.toHaveBeenCalled();
  expect(
    (await service.import(org, 'manager', rows, true)).map((row) => row.status),
  ).toEqual(['added', 'verification_required', 'invited', 'duplicate']);
  expect(roster.linkMember).toHaveBeenCalledTimes(1);
  expect(db.updateOne).toHaveBeenCalledTimes(1);
});

it('creates membership only after verified acceptance and treats replays as complete', async () => {
  let verified = false;
  const invitation = {
    organizationId: org,
    open: true,
    addedBy: 'manager',
    acceptedBy: '',
    acceptedAt: undefined as Date | undefined,
  };
  const db = {
    findOne: () => query(invitation),
    findOneAndUpdate: jest.fn(() => query(invitation)),
    updateOne: jest.fn(async () => {
      invitation.open = false;
      invitation.acceptedAt = new Date();
      invitation.acceptedBy = 'member';
    }),
  };
  const roster = { linkMember: jest.fn(async () => true) };
  const service = new OrganizationInvitationsService(
    db as never,
    { exists: async () => true } as never,
    {} as never,
    {
      findOne: () => query(verified ? { phone_number: phone } : null),
    } as never,
    roster as never,
  );
  await expect(service.accept(id, 'member')).rejects.toThrow('verified phone');
  expect(roster.linkMember).not.toHaveBeenCalled();
  verified = true;
  await service.accept(id, 'member');
  await service.accept(id, 'member');
  expect(roster.linkMember).toHaveBeenCalledWith(org, 'member', 'manager', id);
  expect(roster.linkMember).toHaveBeenCalledTimes(1);
});
