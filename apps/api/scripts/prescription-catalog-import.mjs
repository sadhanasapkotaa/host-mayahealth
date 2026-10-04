import { readFile } from 'node:fs/promises';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { getModelToken } from '@nestjs/mongoose';
import { AppModule } from '../dist/app.module.js';

const [path, pharmacyId] = process.argv.slice(2);
if (!path || !pharmacyId)
  throw new Error(
    'usage: node scripts/prescription-catalog-import.mjs reviewed-catalog.json pharmacyId',
  );
const entries = JSON.parse(await readFile(path, 'utf8'));
if (!Array.isArray(entries) || !entries.length)
  throw new Error('nonempty catalog array required');
for (const e of entries) {
  if (
    typeof e.name !== 'string' ||
    !e.name.trim() ||
    e.reviewed !== true ||
    !e.source ||
    !e.version ||
    typeof e.controlled !== 'boolean'
  )
    throw new Error(
      'reviewed entries need name, source, version, and explicit controlled status',
    );
  if (
    e.aliases &&
    (!Array.isArray(e.aliases) || e.aliases.some((a) => typeof a !== 'string'))
  )
    throw new Error('aliases must be strings');
}
const app = await NestFactory.createApplicationContext(AppModule, {
  logger: ['error'],
});
try {
  const config = app.get(ConfigService);
  if (
    config.get('PRESCRIPTION_MODE') !== 'synthetic' &&
    entries.some((e) => e.synthetic)
  )
    throw new Error('synthetic catalog cannot be imported into patient mode');
  const catalog = app.get(getModelToken('PrescriptionCatalog'));
  await catalog.bulkWrite(
    entries.map((e) => ({
      updateOne: {
        filter: {
          pharmacyId,
          name: e.name,
          strength: e.strength,
          form: e.form,
        },
        update: {
          $set: {
            pharmacyId,
            name: e.name,
            generic: e.generic,
            aliases: e.aliases ?? [],
            ingredients: e.ingredients ?? [],
            strength: e.strength,
            form: e.form,
            controlled: e.controlled,
            reviewed: true,
            source: e.source,
            version: e.version,
          },
        },
        upsert: true,
      },
    })),
  );
} finally {
  await app.close();
}
