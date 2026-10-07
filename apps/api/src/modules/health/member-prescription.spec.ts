import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import {
  Module,
  HttpException,
  ServiceUnavailableException,
  type INestApplication,
} from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { getModelToken } from '@nestjs/mongoose';
import { ConfigService } from '@nestjs/config';
import sharp from 'sharp';
import type { Model } from 'mongoose';
import {
  MemberPrescriptionController,
  MemberPrescriptionLimitGuard,
  memberPrescriptionActor,
} from './member-prescription.controller.js';
import { PrescriptionService } from './prescription.service.js';
import { PrescriptionCatalogService } from './prescription-catalog.service.js';
import { JwtStrategy } from '../auth/strategies/jwt.strategy.js';
import { RefreshTokenService } from '../auth/refresh-token.service.js';
import { randomUUID as newExtractionId } from 'node:crypto';

const memberId = '507f1f77bcf86cd799439011';
const config = new ConfigService({
  JWT_SECRET: 'member-test-secret',
  PRESCRIPTION_MODE: 'synthetic',
  PRESCRIPTION_AUDIT_KEY: Buffer.alloc(32, 3).toString('base64'),
});
const draftCreate = jest
  .fn<(...args: any[]) => Promise<any>>()
  .mockResolvedValue({});
const draftUpdate = jest
  .fn<(...args: any[]) => Promise<any>>()
  .mockResolvedValue({});
const loadCatalog = jest
  .fn<(...args: any[]) => Promise<any>>()
  .mockResolvedValue({ entries: [], version: 'empty' });
const service = new PrescriptionService(
  config,
  {
    load: loadCatalog,
    match: (raw: any, lineId: string) => ({
      raw,
      normalized: raw,
      lineId,
      flags: raw.n ? [] : ['unreadable'],
      candidates: [],
    }),
  } as unknown as PrescriptionCatalogService,
  { create: draftCreate, updateOne: draftUpdate } as unknown as Model<any>,
  {} as Model<any>,
  {} as Model<any>,
);
const reserve = jest
  .spyOn(service, 'reserve')
  .mockResolvedValue('00000000-0000-4000-8000-000000000001');
const release = jest.spyOn(service, 'release').mockResolvedValue(undefined);
const provider = jest.fn<(...args: any[]) => Promise<any>>();
jest
  .spyOn(service as any, 'createClient')
  .mockReturnValue({ models: { generateContentStream: provider } });
const drug = {
  n: 'Synthetic Medicine',
  s: '10 mg',
  f: 'tablet',
  d: '1 tablet',
  fr: 'twice daily',
  du: '7 days',
  q: '14',
};
const unreadable = {
  n: null,
  s: null,
  f: null,
  d: null,
  fr: null,
  du: null,
  q: null,
};
@Module({
  controllers: [MemberPrescriptionController],
  providers: [
    MemberPrescriptionLimitGuard,
    JwtStrategy,
    {
      provide: getModelToken('Member'),
      useValue: {
        findById: async () => ({ isActive: true, passwordVersion: 0 }),
      },
    },
    { provide: PrescriptionService, useValue: service },
    { provide: ConfigService, useValue: config },
    {
      provide: RefreshTokenService,
      useValue: {
        validateSession: async (_memberId: string, sessionId: string) => {
          if (sessionId !== 'test-session') throw new Error('Revoked');
        },
      },
    },
  ],
})
class TestModule {}

describe('member prescription extraction', () => {
  let app: INestApplication, url: string, jpeg: Buffer;
  const token = new JwtService({ secret: 'member-test-secret' }).sign({
    sub: memberId,
    mayaId: 'SYNTHETIC',
    sessionId: 'test-session',
  });
  beforeAll(async () => {
    app = await NestFactory.create(TestModule, { logger: false });
    await app.listen(0, '127.0.0.1');
    url = await app.getUrl();
    jpeg = await sharp({
      create: { width: 16, height: 16, channels: 3, background: 'white' },
    })
      .jpeg()
      .toBuffer();
  });
  afterAll(async () => {
    await app?.close();
  });
  beforeEach(() => {
    jest.clearAllMocks();
    reserve.mockResolvedValue('00000000-0000-4000-8000-000000000001');
    provider.mockImplementation(async () =>
      (async function* () {
        yield {
          text: JSON.stringify({
            patient: 'Synthetic',
            doctor: 'Synthetic Doctor',
            date: null,
            drugs: [drug, unreadable],
          }),
          candidates: [{ finishReason: 'STOP' }],
        };
      })(),
    );
  });
  async function upload(
    options: {
      token?: string;
      kind?: string;
      bytes?: Buffer;
      type?: string;
      requestId?: string;
    } = {},
  ) {
    const form = new FormData();
    form.append(
      'file',
      new Blob([new Uint8Array(options.bytes ?? jpeg)], {
        type: options.type ?? 'image/jpeg',
      }),
      'prescription.jpg',
    );
    form.append('sampleKind', options.kind ?? 'synthetic');
    form.append('clientRequestId', options.requestId ?? newExtractionId());
    return fetch(`${url}/health/member-prescriptions/extract`, {
      method: 'POST',
      body: form,
      headers: options.token
        ? { Authorization: `Bearer ${options.token}` }
        : {},
    });
  }
  it('rejects missing authentication and staff tokens before reserving a lease', async () => {
    expect((await upload()).status).toBe(401);
    expect(
      (
        await upload({
          token: new JwtService({ secret: 'staff-secret' }).sign({
            staffId: memberId,
          }),
        })
      ).status,
    ).toBe(401);
    expect(reserve).not.toHaveBeenCalled();
  });
  it('extracts under the member namespace and preserves unreadable lines for review', async () => {
    const response = await upload({ token });
    expect(response.status).toBe(201);
    const data = await response.json();
    expect(data.v).toBe(1);
    expect(data.requestId).toMatch(/^[0-9a-f-]{36}$/);
    expect(reserve).toHaveBeenCalledWith(memberPrescriptionActor(memberId));
    expect(loadCatalog).toHaveBeenCalledWith('member-portal');
    expect(draftCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        staffId: `member:${memberId}`,
        pharmacyId: 'member-portal',
      }),
    );
    expect(data.result.lines.map((line: any) => line.raw)).toEqual([
      drug,
      unreadable,
    ]);
    expect(release).toHaveBeenCalledWith(
      memberPrescriptionActor(memberId),
      '00000000-0000-4000-8000-000000000001',
    );
    expect(response.headers.get('cache-control')).toBe('no-store');
  });
  it('isolates identities and creates UUIDs on HTTP origins', () => {
    expect(memberPrescriptionActor('other')).not.toEqual(
      memberPrescriptionActor(memberId),
    );
    const first = newExtractionId();
    expect(first).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(first).not.toBe(newExtractionId());
  });
  it('rejects patient uploads and invalid IDs without invoking the provider', async () => {
    expect((await upload({ token, kind: 'patient' })).status).toBe(400);
    expect((await upload({ token, requestId: 'invalid' })).status).toBe(400);
    expect(provider).not.toHaveBeenCalled();
    expect(release).toHaveBeenCalledTimes(2);
  });
  it('rejects corrupt, unsupported and oversized files and releases leases', async () => {
    expect(
      (await upload({ token, bytes: Buffer.from('not an image') })).status,
    ).toBe(415);
    expect((await upload({ token, type: 'image/png' })).status).toBe(415);
    expect(
      (await upload({ token, bytes: Buffer.alloc(2 * 1024 * 1024 + 1) }))
        .status,
    ).toBe(413);
    expect(provider).not.toHaveBeenCalled();
    expect(release).toHaveBeenCalledTimes(3);
  });
  it('returns disabled and rate-limit errors without allocating a lease', async () => {
    reserve.mockRejectedValueOnce(
      new ServiceUnavailableException('EXTRACTION_DISABLED'),
    );
    expect((await upload({ token })).status).toBe(503);
    reserve.mockRejectedValueOnce(new HttpException('RATE_LIMITED', 429));
    expect((await upload({ token })).status).toBe(429);
    expect(provider).not.toHaveBeenCalled();
    expect(release).not.toHaveBeenCalled();
  });
  it('returns model timeouts and releases the lease', async () => {
    config.set('PRESCRIPTION_MEMBER_MODEL_TIMEOUT_MS', 20);
    provider.mockImplementationOnce(
      async (input: any) =>
        new Promise((_resolve, reject) => {
          input.config.abortSignal.addEventListener(
            'abort',
            () => reject(new Error('Aborted')),
            { once: true },
          );
        }),
    );
    try {
      const response = await upload({ token });
      expect(response.status).toBe(504);
      expect((await response.json()).message).toBe('MODEL_TIMEOUT');
      expect(release).toHaveBeenCalledTimes(1);
    } finally {
      config.set('PRESCRIPTION_MEMBER_MODEL_TIMEOUT_MS', 10000);
    }
  });
  it('returns provider errors and releases the lease', async () => {
    provider.mockRejectedValueOnce(new Error('Provider unavailable'));
    const response = await upload({ token });
    expect(response.status).toBeGreaterThanOrEqual(500);
    expect(release).toHaveBeenCalledTimes(1);
  });
});
