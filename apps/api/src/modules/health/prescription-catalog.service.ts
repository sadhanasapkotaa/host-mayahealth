import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import type {
  Candidate,
  Drug,
  ExtractedLine,
} from '@mayahealth/types/prescription';

type CatalogEntry = {
  _id: unknown;
  name: string;
  generic?: string;
  aliases?: string[];
  strength?: string;
  form?: string;
  controlled?: boolean;
  version?: string;
  maxDoseMg?: number;
  route?: string;
};
const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const grams = (s: string) => [
  ...new Set(
    Array.from({ length: Math.max(0, s.length - 2) }, (_, i) =>
      s.slice(i, i + 3),
    ),
  ),
];
type SearchIndex = {
  exact: Map<string, Set<CatalogEntry>>;
  fuzzy: Map<string, Set<CatalogEntry>>;
  phonetic: Map<string, Set<CatalogEntry>>;
};
function similarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(
        next[j - 1] + 1,
        row[j] + 1,
        row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    row = next;
  }
  return 1 - row[b.length] / Math.max(a.length, b.length);
}
function phonetic(s: string): string {
  const groups: Record<string, string> = {
    b: '1',
    f: '1',
    p: '1',
    v: '1',
    c: '2',
    g: '2',
    j: '2',
    k: '2',
    q: '2',
    s: '2',
    x: '2',
    z: '2',
    d: '3',
    t: '3',
    l: '4',
    m: '5',
    n: '5',
    r: '6',
  };
  const chars = key(s);
  return (
    chars[0] +
    [...chars.slice(1)]
      .map((c) => groups[c] ?? '')
      .join('')
      .replace(/(.)\1+/g, '$1')
      .slice(0, 3)
      .padEnd(3, '0')
  );
}
export function normalizeUnits(s: string | null): string | null {
  return (
    s
      ?.replace(/\b(milligrams?|milligrammes?)\b/gi, 'mg')
      .replace(/\b(micrograms?)\b/gi, 'mcg')
      .replace(/\b(millilitres?|milliliters?)\b/gi, 'mL')
      .replace(/\bgrams?\b/gi, 'g')
      .trim() ?? null
  );
}

@Injectable()
export class PrescriptionCatalogService {
  private indexes = new WeakMap<CatalogEntry[], SearchIndex>();
  private cache = new Map<
    string,
    { until: number; entries: CatalogEntry[]; version: string }
  >();
  constructor(
    @InjectModel('PrescriptionCatalog') private readonly catalog: Model<any>,
  ) {}

  private index(entries: CatalogEntry[]) {
    const existing = this.indexes.get(entries);
    if (existing) return existing;
    const index: SearchIndex = {
      exact: new Map(),
      fuzzy: new Map(),
      phonetic: new Map(),
    };
    const add = (
      map: Map<string, Set<CatalogEntry>>,
      token: string,
      entry: CatalogEntry,
    ) => {
      if (!token) return;
      if (!map.has(token)) map.set(token, new Set());
      map.get(token)!.add(entry);
    };
    for (const entry of entries)
      for (const name of [
        entry.name,
        entry.generic ?? '',
        ...(entry.aliases ?? []),
      ]) {
        const normalized = key(name);
        add(index.exact, normalized, entry);
        for (const gram of grams(normalized)) add(index.fuzzy, gram, entry);
        if (normalized) add(index.phonetic, phonetic(name), entry);
      }
    this.indexes.set(entries, index);
    return index;
  }

  private shortlist(name: string, entries: CatalogEntry[]) {
    if (!name) return [];
    const index = this.index(entries);
    const exact = index.exact.get(key(name));
    if (exact) return [...exact].slice(0, 200);
    const overlaps = new Map<CatalogEntry, number>();
    const selectedGrams = grams(key(name))
      .sort(
        (a, b) =>
          (index.fuzzy.get(a)?.size ?? 0) - (index.fuzzy.get(b)?.size ?? 0),
      )
      .slice(0, 3);
    // rare postings bound fuzzy work for large pharmacy catalogs.
    for (const gram of selectedGrams) {
      let visited = 0;
      for (const entry of index.fuzzy.get(gram) ?? []) {
        if (++visited > 1000) break;
        overlaps.set(entry, (overlaps.get(entry) ?? 0) + 1);
      }
    }
    const fuzzy = [...overlaps]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 100)
      .map(([entry]) => entry);
    const phonetics = [...(index.phonetic.get(phonetic(name)) ?? [])].slice(
      0,
      100,
    );
    return [...new Set([...fuzzy, ...phonetics])];
  }

  async load(pharmacyId: string) {
    const cached = this.cache.get(pharmacyId);
    if (cached && cached.until > Date.now()) return cached;
    const entries = (await this.catalog
      .find({ pharmacyId, reviewed: true })
      .limit(10_000)
      .lean()) as unknown as CatalogEntry[];
    const version =
      [...new Set(entries.map((e) => e.version ?? 'unversioned'))]
        .sort()
        .join(',') || 'empty';
    const snapshot = { until: Date.now() + 60_000, entries, version };
    this.index(entries);
    if (this.cache.size >= 100)
      this.cache.delete(this.cache.keys().next().value!);
    this.cache.set(pharmacyId, snapshot);
    return snapshot;
  }

  match(raw: Drug, lineId: string, entries: CatalogEntry[]): ExtractedLine {
    const flags: string[] = [];
    const normalized = {
      ...raw,
      s: normalizeUnits(raw.s),
      d: normalizeUnits(raw.d),
    };
    const scored = this.shortlist(raw.n ?? '', entries)
      .map((entry) => {
        const names = [
          entry.name,
          entry.generic ?? '',
          ...(entry.aliases ?? []),
        ];
        const name = key(raw.n ?? '');
        let score = Math.max(...names.map((n) => similarity(name, key(n))));
        if (
          name &&
          /^[a-z\s-]+$/i.test(raw.n ?? '') &&
          names.some((n) => phonetic(n) === phonetic(raw.n!))
        )
          score = Math.max(score, 0.8);
        const conflict = Boolean(
          (raw.s &&
            entry.strength &&
            key(normalizeUnits(raw.s)!) !==
              key(normalizeUnits(entry.strength)!)) ||
          (raw.f && entry.form && key(raw.f) !== key(entry.form)),
        );
        if (conflict) score = Math.min(score, 0.85);
        return { entry, score, conflict };
      })
      .filter((x) => x.score >= 0.65)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
    const candidates: Candidate[] = scored.map((x) => ({
      id: String(x.entry._id),
      name: x.entry.name,
      score: x.score,
      controlled: Boolean(x.entry.controlled),
    }));
    if (Object.values(raw).some((v) => v === null)) flags.push('unreadable');
    if (!candidates.length) flags.push('no-match');
    else if (
      candidates[0].score < 0.92 ||
      (candidates[1] && candidates[0].score - candidates[1].score < 0.1)
    )
      flags.push('ambiguous-match');
    if (scored.some((x) => x.conflict)) flags.push('strength-form-conflict');
    const exact = this.index(entries).exact.get(key(raw.n ?? ''));
    if (
      candidates.some((x) => x.controlled) ||
      [...(exact ?? [])].some((e) => e.controlled)
    )
      flags.push('controlled');
    // context-free dose ceilings cannot establish clinical safety.
    flags.push('dose-not-assessed');
    const numericDose = normalized.d?.match(
      /^(-?\d+(?:\.\d+)?)\s*(mg|mcg|g|tablets?|capsules?|mL)\b/i,
    );
    const quantity = raw.q?.match(/^(-?\d+(?:\.\d+)?)$/);
    if (
      (numericDose &&
        (Number(numericDose[1]) <= 0 || Number(numericDose[1]) > 100_000)) ||
      (quantity && (Number(quantity[1]) <= 0 || Number(quantity[1]) > 100_000))
    )
      flags.push('implausible');
    return { lineId, raw, normalized, candidates, flags };
  }
}
