import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { MembersService } from './members.service.js';
import { memberProfile } from './member-profile.js';
const id = '507f1f77bcf86cd799439011';
function setup() {
  const member: any = {
    _id: id,
    mayaId: 'MAYA-TEST',
    fullName: 'Existing Customer',
    phone_number: '9800000001',
    email: '',
    preferredLanguage: 'en',
    isActive: true,
    allergies: [],
  };
  const update = jest
    .fn<(...args: any[]) => Promise<any>>()
    .mockImplementation(async (_id, patch) => {
      Object.assign(member, patch.$set);
      return member;
    });
  const model = {
    findById: jest
      .fn<(...args: any[]) => Promise<any>>()
      .mockResolvedValue(member),
    findByIdAndUpdate: update,
  };
  return {
    member,
    model,
    service: new MembersService(
      {} as never,
      model as never,
      { evaluateProfile: async () => {} } as never,
      {} as never,
    ),
  };
}
describe('editable Maya card profile', () => {
  beforeAll(() => {
    jest.useFakeTimers({
      doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout'],
    });
    jest.setSystemTime(new Date('2026-10-05T06:00:00Z'));
  });
  afterAll(() => {
    jest.useRealTimers();
  });
  it('returns saved profile details, contact phone fallback and excludes secrets', async () => {
    const { service, member } = setup();
    member.passwordHash = 'secret';
    const profile = await service.getProfile(id);
    expect(profile.fullName).toBe('Existing Customer');
    expect(profile.phone).toBe('9800000001');
    expect(profile.dateOfBirth).toBeNull();
    expect(profile).not.toHaveProperty('passwordHash');
    expect(profile.memberId).toBe(id);
  });
  it('saves all editable card fields without changing Maya ID or sign-in number', async () => {
    const { service, model, member } = setup();
    const profile = await service.updateProfile(id, {
      fullName: ' Updated Name ',
      dateOfBirth: '1990-10-06',
      phone: '+977 9800000002',
      address: ' Kathmandu ',
      bloodGroup: 'O+',
    });
    expect(profile).toEqual(
      expect.objectContaining({
        fullName: 'Updated Name',
        phone: '9800000002',
        address: 'Kathmandu',
        dateOfBirth: '1990-10-06',
        dob: '1990-10-06',
        age: 35,
        bloodGroup: 'O+',
      }),
    );
    expect(member.phone_number).toBe('9800000001');
    expect(member.mayaId).toBe('MAYA-TEST');
    expect(
      model.findByIdAndUpdate.mock.calls[0][1].$set.dateOfBirth,
    ).toBeInstanceOf(Date);
  });
  it('calculates age after the birthday', () => {
    const { member } = setup();
    member.dateOfBirth = new Date('1990-10-05T00:00:00Z');
    expect(memberProfile(member).age).toBe(36);
  });
  it('clears optional details without leaving cached birthday or age aliases', async () => {
    const { service, member } = setup();
    member.dateOfBirth = new Date('1990-01-01');
    member.phone = '9800000002';
    member.address = 'Old';
    const profile = await service.updateProfile(id, {
      dateOfBirth: null,
      phone: '',
      address: '',
    });
    expect(profile.dateOfBirth).toBeNull();
    expect(profile.dob).toBeNull();
    expect(profile.age).toBeNull();
    expect(profile.phone).toBe('');
    expect(profile.address).toBe('');
  });
  it.each(['2026-02-30', '2027-01-01', 'not-a-date', '1990-1-01'])(
    'rejects invalid or future date %s',
    async (dateOfBirth) => {
      const { service, model } = setup();
      await expect(service.updateProfile(id, { dateOfBirth })).rejects.toThrow(
        BadRequestException,
      );
      expect(model.findByIdAndUpdate).not.toHaveBeenCalled();
    },
  );
  it('rejects invalid phone and an empty name before saving', async () => {
    const { service, model } = setup();
    await expect(service.updateProfile(id, { phone: '123' })).rejects.toThrow(
      BadRequestException,
    );
    await expect(
      service.updateProfile(id, { fullName: '   ' }),
    ).rejects.toThrow(BadRequestException);
    expect(model.findByIdAndUpdate).not.toHaveBeenCalled();
  });
  it('does not erase unrelated fields in partial profile updates', async () => {
    const { service, model } = setup();
    await service.updateProfile(id, { preferredLanguage: 'ne' });
    expect(model.findByIdAndUpdate.mock.calls[0][1].$set).toEqual({
      preferredLanguage: 'ne',
    });
  });
  it('keeps personal details, health details and language independent', async () => {
    const { service, member, model } = setup();
    member.bloodGroup = 'O+';
    member.allergies = [{ type: 'food', value: 'Peanuts' }];
    member.allergiesConfirmedAt = new Date();
    const confirmedAt = member.allergiesConfirmedAt;
    const personal = {
      fullName: 'Updated Customer',
      dateOfBirth: '1990-10-06',
      phone: '9800000002',
      address: 'Kathmandu',
    };
    await service.updateProfile(id, personal);
    expect(member.bloodGroup).toBe('O+');
    expect(member.allergies).toEqual([{ type: 'food', value: 'Peanuts' }]);
    expect(member.allergiesConfirmedAt).toBe(confirmedAt);
    expect(member.preferredLanguage).toBe('en');
    expect(model.findByIdAndUpdate.mock.calls[0][1].$set).not.toHaveProperty(
      'bloodGroup',
    );
    await service.updateProfile(id, {
      bloodGroup: 'A+',
      allergies: [],
      allergiesConfirmed: true,
    });
    expect(member.fullName).toBe(personal.fullName);
    expect(member.phone).toBe(personal.phone);
    expect(member.address).toBe(personal.address);
    expect(member.dateOfBirth.toISOString().slice(0, 10)).toBe(
      personal.dateOfBirth,
    );
    expect(member.preferredLanguage).toBe('en');
    expect(model.findByIdAndUpdate.mock.calls[1][1].$set).not.toHaveProperty(
      'fullName',
    );
    await service.updateProfile(id, { preferredLanguage: 'ne' });
    expect(member.bloodGroup).toBe('A+');
    expect(member.allergies).toEqual([]);
    expect(member.allergiesConfirmedAt).toBeInstanceOf(Date);
    expect(member.fullName).toBe(personal.fullName);
  });
  it('requires explicit confirmation of an allergy list, including none', async () => {
    const { service, member } = setup();
    await service.updateProfile(id, { allergies: [] });
    expect(member.allergiesConfirmedAt).toBeNull();
    await service.updateProfile(id, {
      allergies: [],
      allergiesConfirmed: true,
    });
    expect(member.allergiesConfirmedAt).toBeInstanceOf(Date);
    expect(memberProfile(member).allergiesConfirmed).toBe(true);
    await service.updateProfile(id, { allergiesConfirmed: false });
    expect(memberProfile(member).allergiesConfirmed).toBe(false);
  });
  it('reports missing members', async () => {
    const { service, model } = setup();
    model.findById.mockResolvedValue(null);
    await expect(service.getProfile(id)).rejects.toThrow(NotFoundException);
  });
});
