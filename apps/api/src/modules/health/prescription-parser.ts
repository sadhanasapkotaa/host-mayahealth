import { BadGatewayException } from '@nestjs/common';
import type { Drug } from '@mayahealth/types/prescription';

export function separateDrugStrength(raw: Drug): Drug {
  const match = raw.n?.match(
    /^(.+?)\s+(\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml)(?:\/\d+(?:\.\d+)?\s*ml)?)$/i,
  );
  if (!match) return raw;
  const compact = (value: string) => value.toLowerCase().replace(/\s/g, '');
  // split only explicit trailing strengths; preserve conflicting model fields.
  if (raw.s && compact(raw.s) !== compact(match[2])) return raw;
  return { ...raw, n: match[1].trim(), s: raw.s ?? match[2] };
}

export class PrescriptionParser {
  private buffer = '';
  private emitted = new Set<string>();

  push(chunk: string): Array<{ field: string; value: unknown }> {
    this.buffer += chunk;
    if (this.buffer.length > 32_768)
      throw new BadGatewayException('OUTPUT_TOO_LARGE');
    const output: Array<{ field: string; value: unknown }> = [];
    let string = false,
      escaped = false,
      depth = 0,
      start = -1;
    for (let i = 0; i < this.buffer.length; i++) {
      const c = this.buffer[i];
      if (string) {
        if (escaped) escaped = false;
        else if (c === '\\') escaped = true;
        else if (c === '"') string = false;
        continue;
      }
      if (c === '"') {
        string = true;
        continue;
      }
      if (c === '{' || c === '[') {
        depth++;
        if (depth === 3 && c === '{') start = i;
      }
      if (c === '}' || c === ']') {
        if (depth === 3 && c === '}' && start >= 0) {
          const key = `line:${start}`;
          if (!this.emitted.has(key)) {
            this.emitted.add(key);
            output.push({
              field: 'drug',
              value: JSON.parse(this.buffer.slice(start, i + 1)),
            });
          }
          start = -1;
        }
        depth--;
      }
    }
    // only closed header scalars are exposed; drug strings remain inside their line.
    const prefix = this.buffer.split(/"drugs"\s*:/)[0];
    for (const match of prefix.matchAll(
      /"(patient|doctor|date)"\s*:\s*(null|"(?:[^"\\]|\\.)*")(?=\s*[,}])/g,
    )) {
      if (!this.emitted.has(match[1])) {
        this.emitted.add(match[1]);
        output.push({ field: match[1], value: JSON.parse(match[2]) });
      }
    }
    return output;
  }

  finish(): unknown {
    return JSON.parse(this.buffer);
  }
}
