import { describe, expect, it, jest } from '@jest/globals';
import { UnauthorizedException } from '@nestjs/common';
import { validate } from 'class-validator';
import { StaffAuthService, type StaffAuthUser } from './staff-auth.service.js';
import { StaffPreferencesDto } from './dto/staff-auth.dto.js';

describe('staff language preference', () => {
  const user = { staffId: 'staff-a' } as StaffAuthUser;
  function setup(result: object | null) {
    const model = {
      findOne: jest.fn<() => Promise<object | null>>().mockResolvedValue(result),
      findOneAndUpdate: jest.fn<(filter: object, update: object, options: object) => Promise<object | null>>().mockResolvedValue(result),
    };
    const service = new StaffAuthService(model as never, {} as never, {} as never, {} as never, {} as never);
    return { model, service };
  }

  it('leaves existing staff without a saved choice eligible for the device locale', async () => {
    const { service } = setup({});
    await expect(service.preferences(user)).resolves.toEqual({ preferredLanguage: null });
  });

  it('changes only the authenticated active staff locale', async () => {
    const { model, service } = setup({ preferredLanguage: 'ne' });
    await expect(service.updatePreferences(user, { preferredLanguage: 'ne' })).resolves.toEqual({ preferredLanguage: 'ne' });
    expect(model.findOneAndUpdate).toHaveBeenCalledWith(
      { staffId: 'staff-a', isActive: true },
      { $set: { preferredLanguage: 'ne' } },
      { returnDocument: 'after', runValidators: true },
    );
  });

  it('rejects a missing or inactive account', async () => {
    const { service } = setup(null);
    await expect(service.updatePreferences(user, { preferredLanguage: 'en' })).rejects.toThrow(UnauthorizedException);
  });

  it('accepts only en and ne', async () => {
    for (const value of ['en', 'ne', 'es', undefined]) {
      const dto = Object.assign(new StaffPreferencesDto(), { preferredLanguage: value });
      expect((await validate(dto)).length).toBe(value === 'en' || value === 'ne' ? 0 : 1);
    }
  });
});
