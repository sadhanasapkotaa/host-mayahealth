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
  BadGatewayException,
  GatewayTimeoutException,
  ServiceUnavailableException,
  Module,
  type INestApplication,
} from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { getModelToken } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { ReportService } from './report.service.js';
import { ReportController } from './report.controller.js';
import { MedicalRecord } from './medical-record.schema.js';
import { MemberPrescriptionLimitGuard } from './member-prescription.controller.js';
import { PrescriptionService } from './prescription.service.js';
import { JwtStrategy } from '../auth/strategies/jwt.strategy.js';
import { RefreshTokenService } from '../auth/refresh-token.service.js';

const memberId = '507f1f77bcf86cd799439011';
const otherId = '507f1f77bcf86cd799439012';
const config = new ConfigService({
  JWT_SECRET: 'report-test',
  GEMINI_PRESCRIPTION_MODEL: 'test-model',
});
const saved = new Map<string, any>();
const key = (q: any) => `${q.memberId}:${q.reportRequestId}`;
const records = {
  findOne: (q: any) => ({ lean: async () => saved.get(key(q)) ?? null }),
  findOneAndUpdate: (q: any, update: any) => ({
    lean: async () => {
      if (!saved.has(key(q)))
        saved.set(key(q), { _id: randomUUID(), ...update.$setOnInsert });
      return saved.get(key(q));
    },
  }),
};
const service = new ReportService(
  config,
  records as unknown as Model<MedicalRecord>,
);
const provider = jest.spyOn(service as any, 'transcribe');
const reserve = jest.fn<() => Promise<string>>().mockResolvedValue('lease');
const release = jest.fn<() => Promise<void>>().mockResolvedValue(undefined);

@Module({
  controllers: [ReportController],
  providers: [
    MemberPrescriptionLimitGuard,
    JwtStrategy,
    { provide: ReportService, useValue: service },
    { provide: ConfigService, useValue: config },
    { provide: PrescriptionService, useValue: { reserve, release } },
    {
      provide: getModelToken('Member'),
      useValue: {
        findById: async () => ({ isActive: true, passwordVersion: 0 }),
      },
    },
    {
      provide: RefreshTokenService,
      useValue: { validateSession: async () => undefined },
    },
  ],
})
class TestModule {}

// Small valid, synthetic PDF with an embedded text layer; no fixture files are written.
function pdfFixture(pages = 1, text = 'Glucose: 95 mg/dL Reference: 70-100') {
  const objects: string[] = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${Array.from({ length: pages }, (_, i) => `${4 + i * 2} 0 R`).join(' ')}] /Count ${pages} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  for (let i = 0; i < pages; i++) {
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`,
    );
    const stream = `BT /F1 12 Tf 50 700 Td (${text}) Tj ET`;
    objects.push(
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    );
  }
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((obj, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets
    .slice(1)
    .map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`)
    .join('');
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf);
}

describe('report upload and persistence', () => {
  let app: INestApplication, url: string, jpeg: Buffer, png: Buffer;
  const token = (id = memberId) =>
    new JwtService({ secret: 'report-test' }).sign({
      sub: id,
      sessionId: 'test-session',
    });
  beforeAll(async () => {
    app = await NestFactory.create(TestModule, { logger: false });
    await app.listen(0, '127.0.0.1');
    url = await app.getUrl();
    const image = sharp({
      create: { width: 16, height: 16, channels: 3, background: 'white' },
    });
    jpeg = await image.jpeg().toBuffer();
    png = await image.png().toBuffer();
  });
  afterAll(async () => {
    await app?.close();
  });
  beforeEach(() => {
    saved.clear();
    jest.clearAllMocks();
    provider.mockResolvedValue('Glucose\t95\tmg/dL\t70–100\n[unreadable]');
  });
  async function upload(
    options: {
      auth?: string;
      bytes?: Buffer;
      mime?: string;
      requestId?: string;
      kind?: string;
      omitFile?: boolean;
      filename?: string;
    } = {},
  ) {
    const form = new FormData();
    if (!options.omitFile)
      form.append(
        'file',
        new Blob([new Uint8Array(options.bytes ?? jpeg)], {
          type: options.mime ?? 'image/jpeg',
        }),
        options.filename ?? 'report',
      );
    form.append('clientRequestId', options.requestId ?? randomUUID());
    form.append('sampleKind', options.kind ?? 'synthetic');
    return fetch(`${url}/health/reports/extract`, {
      method: 'POST',
      body: form,
      headers: options.auth ? { Authorization: `Bearer ${options.auth}` } : {},
    });
  }
  it('requires member authentication before accepting uploads', async () => {
    expect((await upload()).status).toBe(401);
    expect((await upload({ auth: 'invalid' })).status).toBe(401);
    expect(reserve).not.toHaveBeenCalled();
  });
  it('saves image text and provenance with server-derived ownership, without bytes', async () => {
    const response = await upload({ auth: token() });
    expect(response.status).toBe(201);
    const result: any = await response.json();
    expect(result.memberId).toBe(memberId);
    expect(result.extractedText).toContain('95\tmg/dL');
    expect(result.extractionProvider).toBe('gemini');
    expect(result.extractionModel).toBe('test-model');
    expect(Object.keys(result).sort()).toEqual(
      [
        '_id',
        'memberId',
        'reportRequestId',
        'reportSourceHash',
        'title',
        'type',
        'recordDate',
        'extractedText',
        'extractionProvider',
        'extractionModel',
      ].sort(),
    );
    expect(release).toHaveBeenCalled();
  });
  it('returns a specific unavailable response when extraction is disabled', async () => {
    reserve.mockRejectedValueOnce(
      new ServiceUnavailableException('EXTRACTION_DISABLED'),
    );
    const response = await upload({ auth: token() });
    expect(response.status).toBe(503);
    expect(((await response.json()) as any).message).toBe(
      'EXTRACTION_DISABLED',
    );
    expect(provider).not.toHaveBeenCalled();
    expect(saved.size).toBe(0);
  });
  it('names reports from filenames and keeps the saved title on retry', async () => {
    const requestId = randomUUID();
    const first = await upload({
      auth: token(),
      requestId,
      filename: 'Blood_test-October.PDF',
    });
    expect(((await first.json()) as any).title).toBe('Blood test October');
    const retry = await upload({
      auth: token(),
      requestId,
      filename: 'renamed.jpg',
    });
    expect(((await retry.json()) as any).title).toBe('Blood test October');
  });
  it('falls back when the filename has no usable title', async () => {
    const response = await upload({ auth: token(), filename: '__.png' });
    expect(((await response.json()) as any).title).toBe('Uploaded report');
  });
  it('accepts PNG and transcribes a normalized JPEG', async () => {
    expect(
      (await upload({ auth: token(), bytes: png, mime: 'image/png' })).status,
    ).toBe(201);
    expect(provider.mock.calls[0]?.[1]).toBe('image/jpeg');
  });
  it('extracts digital PDF pages locally and preserves order', async () => {
    const response = await upload({
      auth: token(),
      bytes: pdfFixture(2),
      mime: 'application/pdf',
    });
    expect(response.status).toBe(201);
    const result: any = await response.json();
    expect(result.extractionProvider).toBe('pdfjs');
    expect(result.extractedText.split('\n\n')).toHaveLength(2);
    expect(result.extractedText).toContain('95 mg/dL');
    expect(provider).not.toHaveBeenCalled();
  });
  it('uses vision when a PDF page has no text', async () => {
    expect(
      (
        await upload({
          auth: token(),
          bytes: pdfFixture(2, ''),
          mime: 'application/pdf',
        })
      ).status,
    ).toBe(201);
    expect(provider.mock.calls[0]?.[1]).toBe('application/pdf');
  });
  it('rejects invalid, missing, oversized files and PDFs over 20 pages without saving', async () => {
    expect((await upload({ auth: token(), omitFile: true })).status).toBe(400);
    expect((await upload({ auth: token(), mime: 'text/plain' })).status).toBe(
      415,
    );
    expect(
      (await upload({ auth: token(), bytes: Buffer.from('invalid') })).status,
    ).toBe(400);
    expect(
      (
        await upload({
          auth: token(),
          bytes: Buffer.from('%PDF-broken'),
          mime: 'application/pdf',
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await upload({
          auth: token(),
          bytes: pdfFixture(21),
          mime: 'application/pdf',
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await upload({
          auth: token(),
          bytes: Buffer.alloc(10 * 1024 * 1024 + 1),
        })
      ).status,
    ).toBe(413);
    expect(saved.size).toBe(0);
    expect(provider).not.toHaveBeenCalled();
  });
  it('rejects patient uploads and invalid request IDs', async () => {
    expect((await upload({ auth: token(), kind: 'patient' })).status).toBe(400);
    expect((await upload({ auth: token(), requestId: 'invalid' })).status).toBe(
      400,
    );
    expect(provider).not.toHaveBeenCalled();
  });
  it('retries a completed request without invoking the provider or duplicating the record', async () => {
    const requestId = randomUUID();
    const first: any = await (
      await upload({ auth: token(), requestId })
    ).json();
    const second: any = await (
      await upload({ auth: token(), requestId })
    ).json();
    expect(second._id).toBe(first._id);
    expect(saved.size).toBe(1);
    expect(provider).toHaveBeenCalledTimes(1);
    expect(
      (
        await upload({
          auth: token(),
          requestId,
          bytes: png,
          mime: 'image/png',
        })
      ).status,
    ).toBe(409);
  });
  it('scopes duplicate detection to the authenticated member', async () => {
    const requestId = randomUUID();
    await upload({ auth: token(), requestId });
    const second: any = await (
      await upload({ auth: token(otherId), requestId })
    ).json();
    expect(second.memberId).toBe(otherId);
    expect(saved.size).toBe(2);
  });
  it('does not save empty extraction or provider failures and allows retry', async () => {
    const requestId = randomUUID();
    provider.mockResolvedValueOnce('  ');
    expect((await upload({ auth: token(), requestId })).status).toBe(400);
    provider.mockRejectedValueOnce(
      new BadGatewayException('REPORT_EXTRACTION_FAILED'),
    );
    expect((await upload({ auth: token(), requestId })).status).toBe(502);
    expect(saved.size).toBe(0);
    expect((await upload({ auth: token(), requestId })).status).toBe(201);
  });
});

describe('report provider responses', () => {
  const rawService = new ReportService(
    config,
    records as unknown as Model<MedicalRecord>,
  );
  const generate = jest.fn<(...args: any[]) => Promise<any>>();
  jest
    .spyOn(rawService as any, 'createClient')
    .mockReturnValue({ models: { generateContent: generate } });
  it('rejects truncated output instead of persisting partial results', async () => {
    generate.mockResolvedValueOnce({
      text: 'partial',
      candidates: [{ finishReason: 'MAX_TOKENS' }],
    });
    await expect(
      (rawService as any).transcribe(
        Buffer.from('synthetic'),
        'application/pdf',
        'test-model',
      ),
    ).rejects.toBeInstanceOf(BadGatewayException);
  });
  it('returns a retryable timeout without exposing provider errors', async () => {
    generate.mockRejectedValueOnce(new Error('request timed out'));
    await expect(
      (rawService as any).transcribe(
        Buffer.from('synthetic'),
        'image/jpeg',
        'test-model',
      ),
    ).rejects.toBeInstanceOf(GatewayTimeoutException);
  });
  it('returns provider failure without exposing sensitive errors', async () => {
    generate.mockRejectedValueOnce(new Error('secret provider detail'));
    await expect(
      (rawService as any).transcribe(
        Buffer.from('synthetic'),
        'image/jpeg',
        'test-model',
      ),
    ).rejects.toThrow('REPORT_EXTRACTION_FAILED');
  });
});
