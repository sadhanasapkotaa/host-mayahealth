import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const output = resolve(process.argv[2] ?? 'eval/synthetic-smoke');
await mkdir(output, { recursive: true });
const samples = [];
for (let i = 0; i < 12; i++) {
  const drug = {
    n: 'Example medicine',
    s: '10 mg',
    f: 'tablet',
    d: '1 tablet',
    fr: ['bd', 'tds', '1-0-1', 'sos'][i % 4],
    du: '5 days',
    q: '10',
  };
  const svg = `<svg width="1000" height="1400"><rect width="100%" height="100%" fill="white"/><g fill="black" font-size="32" font-family="sans-serif"><text x="60" y="100">SYNTHETIC SAMPLE - NOT FOR DISPENSING</text><text x="60" y="180">Patient: Synthetic Patient</text><text x="60" y="240">Doctor: Synthetic Doctor</text><text x="60" y="300">Date: 2026-10-04</text><text x="60" y="440">${drug.n} ${drug.s} ${drug.f}</text><text x="60" y="500">Dose: ${drug.d}; frequency: ${drug.fr}</text><text x="60" y="560">Duration: ${drug.du}; quantity: ${drug.q}</text></g></svg>`;
  const image = `sample-${i}.jpg`;
  await sharp(Buffer.from(svg))
    .rotate(((i % 3) - 1) * 2, { background: 'white' })
    .resize({ width: 1000 })
    .jpeg({ quality: 80 })
    .toFile(resolve(output, image));
  samples.push({
    id: `smoke-${i}`,
    image,
    provenance: 'synthetic',
    split: 'smoke',
    writerGroup: 'generated-print',
    tags: ['printed', 'english', 'synthetic'],
    expected: {
      patient: 'Synthetic Patient',
      doctor: 'Synthetic Doctor',
      date: '2026-10-04',
      drugs: [drug],
    },
    catalogIds: [null],
  });
}
await writeFile(
  resolve(output, 'samples.jsonl'),
  samples.map((s) => JSON.stringify(s)).join('\n') + '\n',
);
