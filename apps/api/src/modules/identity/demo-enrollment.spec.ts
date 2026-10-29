import { describe, expect, it, jest } from '@jest/globals';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { MembersService } from './members.service.js';

describe('demo enrollment', () => {
  const actor = { staffId: 'staff-a', pharmacyId: 'pharmacy-a' };
  const input = {
    requestId: 'd00e8c63-1234-4234-8234-123456789abc',
    fullName: 'Demo Customer',
    phone: '1234567890',
    consentAccepted: true,
    vitals: {},
  };

  function setup(environment = 'development', enabled = 'true') {
    const config = { get: (key: string) => key === 'NODE_ENV' ? environment : enabled };
    const model = {
      findOne: jest.fn<() => Promise<null>>().mockResolvedValue(null),
      exists: jest.fn<() => Promise<object | null>>().mockResolvedValue(null),
      create: jest.fn<(value: Record<string, unknown>) => Promise<object>>()
        .mockImplementation(async (value) => ({ ...value, _id: 'member-a' })),
    };
    return { model, service: new MembersService(config as never, model as never, {} as never, {} as never) };
  }

  it.each(['1234567890', '0000000000', '9812345678', '+977 1234567890'])
    ('accepts %s without verifying ownership', async (phone) => {
      const { model, service } = setup();
      const result = await service.enrollDemo(actor, { ...input, phone });
      expect(result.phone).toMatch(/^\d{10}$/);
      expect(result.phoneVerified).toBe(false);
      expect(model.create).toHaveBeenCalledWith(expect.objectContaining({
        phone_number: result.phone, phoneVerified: false,
      }));
    });

  it.each(['123456789', '12345678901', ''])('rejects invalid length: %s', async (phone) => {
    const { model, service } = setup();
    await expect(service.enrollDemo(actor, { ...input, phone })).rejects.toThrow(BadRequestException);
    expect(model.create).not.toHaveBeenCalled();
  });

  it('rejects duplicate numbers', async () => {
    const { model, service } = setup();
    model.exists.mockResolvedValue({ _id: 'existing' });
    await expect(service.enrollDemo(actor, input)).rejects.toThrow(ConflictException);
    expect(model.create).not.toHaveBeenCalled();
  });

  it.each([['production', 'true'], ['development', 'false']])
    ('remains unavailable in %s with flag %s', async (environment, enabled) => {
      const { model, service } = setup(environment, enabled);
      await expect(service.enrollDemo(actor, input)).rejects.toThrow(NotFoundException);
      expect(model.create).not.toHaveBeenCalled();
    });
});
