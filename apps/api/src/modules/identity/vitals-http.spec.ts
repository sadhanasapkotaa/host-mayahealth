import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { Module, type INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { getModelToken } from '@nestjs/mongoose';
import { HealthController } from '../health/health.controller.js';
import { HealthService } from '../health/health.service.js';
import { VisitService } from '../health/visit.service.js';
import { MedicationOcrService } from '../health/medication-ocr.service.js';
import { JwtStrategy } from '../auth/strategies/jwt.strategy.js';
import { StaffJwtStrategy } from '../staff/staff-jwt.strategy.js';
import { RefreshTokenService } from '../auth/refresh-token.service.js';
import { VitalsService } from './vitals.service.js';
import type { CurrentVitals } from '@mayahealth/types/customer';
const id = '507f1f77bcf86cd799439011';
const other = '507f1f77bcf86cd799439012';
const snapshots = new Map<string, CurrentVitals>([
  [id, {}],
  [other, { pulse: 60 }],
]);
const model = {
  findById: (memberId: string) => {
    const member = snapshots.has(memberId)
      ? {
          isActive: true,
          passwordVersion: 0,
          currentVitals: structuredClone(snapshots.get(memberId)),
        }
      : null;
    return Object.assign(Promise.resolve(member), {
      select: () => ({ lean: async () => member }),
    });
  },
  findByIdAndUpdate: (
    memberId: string,
    update: { $set: Record<string, any> },
  ) => ({
    select: () => ({
      lean: async () => {
        const current = snapshots.get(memberId);
        if (!current) return null;
        for (const [key, value] of Object.entries(update.$set)) {
          const parts = key.split('.');
          if (parts[1] === 'metadata') {
            current.metadata ??= {};
            (current.metadata as Record<string, unknown>)[parts[2]] = value;
          } else (current as Record<string, unknown>)[parts[1]] = value;
        }
        return { currentVitals: structuredClone(current) };
      },
    }),
  }),
};
const createRecord = jest
  .fn<(...args: any[]) => Promise<any>>()
  .mockResolvedValue({ _id: 'record' });
@Module({
  controllers: [HealthController],
  providers: [
    VitalsService,
    JwtStrategy,
    StaffJwtStrategy,
    { provide: getModelToken('Member'), useValue: model },
    { provide: getModelToken('Staff'), useValue: { exists: async () => true } },
    {
      provide: ConfigService,
      useValue: new ConfigService({
        JWT_SECRET: 'member-test',
        JWT_ACCESS_SECRET: 'staff-test',
      }),
    },
    {
      provide: RefreshTokenService,
      useValue: { validateSession: async () => {} },
    },
    { provide: HealthService, useValue: { createRecord } },
    { provide: VisitService, useValue: {} },
    { provide: MedicationOcrService, useValue: {} },
  ],
})
class TestModule {}
describe('vitals authenticated HTTP flows', () => {
  let app: INestApplication, url: string;
  const memberToken = new JwtService({ secret: 'member-test' }).sign({
    sub: id,
    mayaId: 'TEST',
    sessionId: 'test',
  });
  const staffToken = new JwtService({ secret: 'staff-test' }).sign({
    sub: 'staff',
    staffId: 'staff',
    pharmacyId: 'pharmacy',
    role: 'pharmacist',
  });
  const request = (path: string, token?: string, body?: unknown) =>
    fetch(`${url}${path}`, {
      method: body === undefined ? 'GET' : 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  beforeAll(async () => {
    app = await NestFactory.create(TestModule, { logger: false });
    await app.listen(0, '127.0.0.1');
    url = await app.getUrl();
  });
  afterAll(async () => {
    await app?.close();
  });
  it('rejects unauthenticated access and role crossover', async () => {
    expect((await request('/health/vitals')).status).toBe(401);
    expect((await request('/health/vitals', staffToken)).status).toBe(401);
    expect(
      (await request(`/health/members/${id}/vitals`, memberToken)).status,
    ).toBe(401);
  });
  it('customer saves become available to staff and preserve other customers', async () => {
    expect(
      (await request('/health/vitals', memberToken, { pulse: 75 })).status,
    ).toBe(200);
    const result = await (
      await request(`/health/members/${id}/vitals`, staffToken)
    ).json();
    expect(result.pulse).toBe(75);
    expect(result.metadata.pulse.source).toBe('customer');
    expect(
      (
        await (
          await request(`/health/members/${other}/vitals`, staffToken)
        ).json()
      ).pulse,
    ).toBe(60);
  });
  it('staff updates appear in customer reads', async () => {
    expect(
      (
        await request(`/health/members/${id}/vitals`, staffToken, {
          systolic: 120,
          diastolic: 80,
        })
      ).status,
    ).toBe(200);
    const result = await (await request('/health/vitals', memberToken)).json();
    expect(result.systolic).toBe(120);
    expect(result.diastolic).toBe(80);
    expect(result.metadata.systolic.source).toBe('pharmacist');
  });
  it('concurrent edits to different measurements survive', async () => {
    await Promise.all([
      request('/health/vitals', memberToken, { pulse: 81 }),
      request(`/health/members/${id}/vitals`, staffToken, { weight: 64.5 }),
    ]);
    const result = await (await request('/health/vitals', memberToken)).json();
    expect(result.pulse).toBe(81);
    expect(result.weight).toBe(64.5);
    expect(result.systolic).toBe(120);
  });
  it('rejects member ID injection and malformed measurement pairs', async () => {
    expect(
      (
        await request('/health/vitals', memberToken, {
          memberId: other,
          pulse: 95,
        })
      ).status,
    ).toBe(400);
    expect(
      (await request('/health/vitals', memberToken, { systolic: 130 })).status,
    ).toBe(400);
    expect(
      (await request('/health/vitals', memberToken, { spo2: 101 })).status,
    ).toBe(400);
  });
  it('saves numeric BP through screening and updates the same snapshot', async () => {
    const response = await fetch(`${url}/health/screenings`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${staffToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        memberId: id,
        measurements: { bloodPressure: '125/85 mmHg', pulse: '78 bpm' },
      }),
    });
    expect(response.status).toBe(201);
    expect(createRecord).toHaveBeenCalledWith(
      id,
      expect.objectContaining({ systolic: 125, diastolic: 85, pulse: 78 }),
    );
    expect(
      (await (await request('/health/vitals', memberToken)).json()).systolic,
    ).toBe(125);
  });
});
