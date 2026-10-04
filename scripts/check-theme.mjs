import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const roots = process.argv.slice(2).length ? process.argv.slice(2) : ['apps/web', 'apps/pharmacist-mobile', 'apps/mobile', 'packages'];
const forbidden = /#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\(|\b(?:bg|text|border|ring|fill|stroke|shadow|outline|divide|from|via|to|decoration|placeholder|caret|accent)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)(?:-\d{2,3})?\b|\b(?:bg|text|border|ring|fill|stroke|shadow|outline)-(?:white|black)\b/g;
let failures = 0;
function walk(dir) {
  if (dir.replaceAll('\\', '/') === 'packages/theme') return;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.next', '.expo', 'dist', 'build'].includes(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path);
    else if (/\.(?:[cm]?[jt]sx?|css|json)$/.test(path) && !/(?:package|lock|tsconfig|components)\.json$/.test(path)) {
      const source = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
      for (const match of source.matchAll(forbidden)) {
        console.error(`${path}: ${match[0]}`);
        failures++;
      }
    }
  }
}
roots.forEach(walk);
if (failures) process.exitCode = 1;
else console.log('theme guard: no raw colors or palette classes');
