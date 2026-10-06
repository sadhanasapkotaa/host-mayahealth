import { describe, expect, it, jest } from '@jest/globals';
import sharp from 'sharp';
import { ConfigService } from '@nestjs/config';
import type { Model } from 'mongoose';
import { PrescriptionParser } from './prescription-parser.js';
import { PrescriptionCatalogService } from './prescription-catalog.service.js';
import { PrescriptionService } from './prescription.service.js';
import { seal, unseal } from './prescription-crypto.js';
import { extractionSchema, reviewSchema } from '@mayahealth/types/prescription';
import type { Drug, ExtractionResult } from '@mayahealth/types/prescription';
import { validateEnvironment } from '../../prescription.config.js';

const drug: Drug = {
  n: 'Example',
  s: '10 mg',
  f: 'tablet',
  d: null,
  fr: '1-0-1',
  du: null,
  q: '10',
};
const key = Buffer.alloc(32, 9).toString('base64');
const requestId = 'c2b1dd9e-265c-4b57-9c45-ab6bb4cd2041';
const actor = { staffId: 'staff', pharmacyId: 'pharmacy' };

describe('prescription safety boundaries', () => {
  it('streams only closed lines across escaped and arbitrary token boundaries', () => {
    const parser = new PrescriptionParser();
    const extraction = {
      patient: 'Synthetic "Patient"',
      doctor: null,
      date: null,
      drugs: [{ ...drug, n: 'Example } [ \\ drug' }, drug],
    };
    const text = JSON.stringify(extraction);
    const events = [...text].flatMap((c) => parser.push(c));
    expect(
      events.filter((e) => e.field === 'drug').map((e) => e.value),
    ).toEqual(extraction.drugs);
    expect(
      events.filter((e) => e.field === 'patient').map((e) => e.value),
    ).toEqual([extraction.patient]);
    expect(parser.finish()).toEqual(extraction);
  });
  it('does not publish truncated lines or accept guessed missing fields', () => {
    const parser = new PrescriptionParser();
    expect(parser.push('{"drugs":[{"n":"Example"')).toEqual([]);
    expect(() => parser.finish()).toThrow();
    expect(
      extractionSchema.safeParse({
        patient: null,
        doctor: null,
        date: null,
        drugs: [{ n: 'Example' }],
      }).success,
    ).toBe(false);
    expect(() => parser.push('x'.repeat(40_000))).toThrow();
  });
  it('preserves unreadable values and exact written frequency', () => {
    expect(
      extractionSchema.parse({
        patient: null,
        doctor: null,
        date: null,
        drugs: [drug],
      }).drugs[0].fr,
    ).toBe('1-0-1');
  });
  it('authenticates encrypted data and rejects tampering', () => {
    const encrypted = seal({ secret: 'synthetic value' }, key);
    expect(encrypted).not.toContain('synthetic value');
    expect(unseal(encrypted, key)).toEqual({ secret: 'synthetic value' });
    const buffer = Buffer.from(encrypted, 'base64');
    buffer[30] ^= 1;
    expect(() => unseal(buffer.toString('base64'), key)).toThrow();
  });
  it('requires configuration and explicit patient approval', () => {
    expect(validateEnvironment({}).PRESCRIPTION_ENABLED).toBe(false);
    expect(() =>
      validateEnvironment({ PRESCRIPTION_ENABLED: 'true' }),
    ).toThrow();
    expect(() =>
      validateEnvironment({
        PRESCRIPTION_ENABLED: 'true',
        GEMINI_API_KEY: 'test',
        PRESCRIPTION_AUDIT_KEY: key,
        PRESCRIPTION_MODE: 'paid-pilot',
      }),
    ).toThrow();
  });
  it('flags unknown and ambiguous controlled candidates without changing raw drug', () => {
    const catalog = new PrescriptionCatalogService({} as Model<any>);
    const unknown = catalog.match(drug, 'line', []);
    expect(unknown.flags).toContain('no-match');
    expect(unknown.raw).toEqual(drug);
    const matched = catalog.match(drug, 'line', [
      { _id: 'one', name: 'Example', strength: '10 mg', controlled: true },
      { _id: 'two', name: 'Example', strength: '20 mg' },
    ]);
    expect(matched.flags).toContain('controlled');
    expect(matched.flags).toContain('strength-form-conflict');
    expect(matched.flags).toContain('dose-not-assessed');
  });
  it('rejects missing and duplicate review lines and absent safety acknowledgement', async () => {
    const line = {
      lineId: `${requestId}:0`,
      raw: drug,
      normalized: drug,
      candidates: [],
      flags: ['controlled'],
    };
    const result: ExtractionResult = {
      extraction: { patient: null, doctor: null, date: null, drugs: [drug] },
      lines: [line],
      timings: {},
      model: 'test',
      catalogVersion: 'test',
    };
    const drafts = {
      findOne: async () => ({ requestId, sealed: seal(result, key) }),
    };
    const service = new PrescriptionService(
      new ConfigService({ PRESCRIPTION_AUDIT_KEY: key }),
      {
        load: async () => ({ entries: [] }),
        match: () => ({ flags: [] }),
      } as unknown as PrescriptionCatalogService,
      drafts as unknown as Model<any>,
      {} as Model<any>,
      {} as Model<any>,
    );
    await expect(
      service.validateReview(actor, { requestId, lines: [] }),
    ).rejects.toThrow('REVIEW_EVERY_LINE');
    await expect(
      service.validateReview(actor, {
        requestId,
        lines: [
          {
            lineId: line.lineId,
            value: drug,
            disposition: 'confirmed',
            reason: '',
            safetyAcknowledged: false,
          },
        ],
      }),
    ).rejects.toThrow('SAFETY_ACKNOWLEDGEMENT_REQUIRED');
    const approved = {
      requestId,
      lines: [
        {
          lineId: line.lineId,
          value: drug,
          disposition: 'confirmed',
          reason: 'Manually verified',
          safetyAcknowledged: true,
        },
      ],
    };
    expect(reviewSchema.safeParse(approved).success).toBe(true);
    await expect(
      service.validateReview(actor, approved),
    ).resolves.toHaveProperty('review');
    await expect(
      service.validateReview(actor, {
        ...approved,
        lines: [approved.lines[0], approved.lines[0]],
      }),
    ).rejects.toThrow('REVIEW_EVERY_LINE');
  });
  it('requires safety verification when a pharmacist edits a safe name into a controlled drug', async () => {
    const line = {
      lineId: `${requestId}:0`,
      raw: drug,
      normalized: drug,
      candidates: [],
      flags: [],
    };
    const result: ExtractionResult = {
      extraction: { patient: null, doctor: null, date: null, drugs: [drug] },
      lines: [line],
      timings: {},
      model: 'test',
      catalogVersion: 'test',
    };
    const drafts = {
      findOne: async () => ({ requestId, sealed: seal(result, key) }),
    };
    const catalog = {
      load: async () => ({ entries: [] }),
      match: (value: Drug) => ({
        flags: value.n === 'Controlled example' ? ['controlled'] : [],
      }),
    };
    const service = new PrescriptionService(
      new ConfigService({ PRESCRIPTION_AUDIT_KEY: key }),
      catalog as unknown as PrescriptionCatalogService,
      drafts as unknown as Model<any>,
      {} as Model<any>,
      {} as Model<any>,
    );
    await expect(
      service.validateReview(actor, {
        requestId,
        lines: [
          {
            lineId: line.lineId,
            value: { ...drug, n: 'Controlled example' },
            disposition: 'confirmed',
            reason: '',
            safetyAcknowledged: false,
          },
        ],
      }),
    ).rejects.toThrow('SAFETY_ACKNOWLEDGEMENT_REQUIRED');
  });
  it('uses one provider call, streams valid closed lines, and persists completion', async () => {
    const extraction = {
      patient: null,
      doctor: null,
      date: null,
      drugs: [drug],
    };
    const generate = jest.fn(async () =>
      (async function* () {
        for (const text of [...JSON.stringify(extraction)]) yield { text };
        yield { candidates: [{ finishReason: 'STOP' }] };
      })(),
    );
    const updates: unknown[] = [];
    const drafts = {
      create: async () => undefined,
      updateOne: async (...args: unknown[]) => {
        updates.push(args);
      },
    };
    const catalog = {
      load: async () => ({ version: 'empty', entries: [] }),
      match: (raw: Drug, lineId: string) => ({
        raw,
        normalized: raw,
        lineId,
        flags: ['no-match'],
        candidates: [],
      }),
    };
    const service = new PrescriptionService(
      new ConfigService({
        PRESCRIPTION_AUDIT_KEY: key,
        GEMINI_API_KEY: 'synthetic-test',
        PRESCRIPTION_MODE: 'synthetic',
      }),
      catalog as unknown as PrescriptionCatalogService,
      drafts as unknown as Model<any>,
      {} as Model<any>,
      {} as Model<any>,
    );
    const factory = jest
      .spyOn(service as any, 'createClient')
      .mockReturnValue({ models: { generateContentStream: generate } });
    try {
      const buffer = await sharp({
        create: { width: 10, height: 10, channels: 3, background: '#fff' },
      })
        .jpeg()
        .toBuffer();
      const events: any[] = [];
      await service.extract(
        {
          buffer,
          size: buffer.length,
          mimetype: 'image/jpeg',
        } as Express.Multer.File,
        actor,
        { clientRequestId: requestId, sampleKind: 'synthetic' },
        new AbortController().signal,
        (event) => events.push(event),
      );
      expect(generate).toHaveBeenCalledTimes(1);
      expect(events.map((e) => e.type)).toEqual([
        'accepted',
        'header',
        'header',
        'header',
        'line',
        'complete',
      ]);
      expect(events.at(-1).result.extraction).toEqual(extraction);
      expect(JSON.stringify(updates)).not.toContain('Example');
    } finally {
      factory.mockRestore();
    }
  });
});
