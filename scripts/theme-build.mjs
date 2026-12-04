import { readFileSync, writeFileSync } from 'node:fs';
import { Colors, semanticColors, radius, spacingScale, typography, websiteTokens } from '../packages/theme/src/tokens.ts';

const css = [':root {'];
for (const [key, value] of Object.entries(semanticColors)) css.push(`  --${key}: ${value};`);
for (const [key, value] of Object.entries(radius)) css.push(`  --radius-${key}: ${value}px;`);
css.push(`  --radius: ${radius.card}px;`);
for (const [key, value] of Object.entries(spacingScale)) css.push(`  --space-${key}: ${value}px;`);
for (const key of ['h1', 'h2', 'h3', 'body', 'caption']) {
  css.push(`  --type-${key}-size: ${typography[key].fontSize}px;`);
  css.push(`  --type-${key}-leading: ${typography[key].lineHeight}px;`);
}
for (const [key, value] of Object.entries(websiteTokens)) css.push(`  --site-${key}: ${value};`);
css.push('}', '', '@theme inline {', '  --color-*: initial;');
for (const key of Object.keys(semanticColors)) css.push(`  --color-${key}: var(--${key});`);
css.push('}', '');
const output = css.join('\n');
const target = new URL('../packages/theme/src/theme.css', import.meta.url);
if (process.argv.includes('--check')) {
  if (readFileSync(target, 'utf8') !== output) throw new Error('theme.css is stale; run pnpm theme:generate');
} else writeFileSync(target, output);

if (Colors.light !== Colors.dark) throw new Error('the reference has one palette');
