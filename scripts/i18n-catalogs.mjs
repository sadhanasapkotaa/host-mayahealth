import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const root = process.cwd();
const directory = path.join(root, 'packages/i18n/locales');
const packageRequire = createRequire(path.join(root, 'packages/i18n/package.json'));
const icuRequire = createRequire(packageRequire.resolve('i18next-icu'));
const { IntlMessageFormat } = icuRequire('intl-messageformat');
const namespaces = fs.readdirSync(path.join(directory, 'en')).filter(name => name.endsWith('.json')).map(name => name.slice(0, -5)).sort();
const sources = [];
function walk(directory) {
  for (const item of fs.readdirSync(directory, { withFileTypes: true })) {
    if (['node_modules', '.next', 'dist', '.expo'].includes(item.name)) continue;
    const name = path.join(directory, item.name);
    if (item.isDirectory()) walk(name);
    else if (/\.[jt]sx?$/.test(name) && !name.endsWith('catalogs.ts')) sources.push(fs.readFileSync(name, 'utf8'));
  }
}
walk(path.join(root, 'apps'));
walk(path.join(root, 'packages/i18n/src'));
walk(path.join(root, 'packages/types/src'));
const source = sources.join('\n');
const review = {};
const imports = [];
const resources = { en: [], ne: [] };
const errors = [];
const nepaliNamespaces = fs.readdirSync(path.join(directory, 'ne')).filter(name => name.endsWith('.json')).map(name => name.slice(0, -5)).sort();
if (JSON.stringify(namespaces) !== JSON.stringify(nepaliNamespaces)) errors.push('language namespaces differ');
let count = 0;
for (const [index, namespace] of namespaces.entries()) {
  const catalogs = {};
  for (const language of ['en', 'ne']) catalogs[language] = JSON.parse(fs.readFileSync(path.join(directory, language, `${namespace}.json`), 'utf8'));
  if (JSON.stringify(Object.keys(catalogs.en).sort()) !== JSON.stringify(Object.keys(catalogs.ne).sort())) errors.push(`${namespace}: language keys differ`);
  for (const key of Object.keys(catalogs.en)) {
    if (!source.includes(`${namespace}:${key}`)) {
      if (process.argv.includes('--prune')) { delete catalogs.en[key]; delete catalogs.ne[key]; }
      else errors.push(`${namespace}:${key}: unused`);
      continue;
    }
    const placeholders = value => [...value.matchAll(/\{\s*(\w+)\s*[,}]/g)].map(match => match[1]).sort().join(',');
    if (placeholders(catalogs.en[key]) !== placeholders(catalogs.ne[key])) errors.push(`${namespace}:${key}: placeholders differ`);
    if (!catalogs.ne[key]) errors.push(`${namespace}:${key}: empty Nepali translation`);
    for (const language of ['en', 'ne']) {
      try { new IntlMessageFormat(catalogs[language][key], `${language}-NP-u-nu-latn`); }
      catch (error) { errors.push(`${namespace}:${key}: invalid ${language} ICU message: ${error.message}`); }
    }
    count++;
  }
  review[namespace] = Object.fromEntries(Object.keys(catalogs.en).map(key => [key, 'draft']));
  for (const language of ['en', 'ne']) {
    const name = `${language}${index}`;
    imports.push(`import ${name} from "../locales/${language}/${namespace}.json";`);
    resources[language].push(`"${namespace}": ${name}`);
    if (process.argv.includes('--prune')) fs.writeFileSync(path.join(directory, language, `${namespace}.json`), JSON.stringify(catalogs[language], null, 2) + '\n');
  }
}
for (const match of source.matchAll(/["']((?:web|pharmacist|mobile)-[\w-]+|common):([\w-]+)["']/g)) {
  const catalog = JSON.parse(fs.readFileSync(path.join(directory, 'en', `${match[1]}.json`), 'utf8'));
  if (!Object.hasOwn(catalog, match[2])) errors.push(`${match[1]}:${match[2]}: missing key`);
}
const generated = imports.join('\n') + '\n\nexport const catalogs = {\n' + ['en', 'ne'].map(language => `  ${language}: { ${resources[language].join(', ')} },`).join('\n') + '\n} as const;\n\nexport type Namespace = keyof typeof catalogs.en;\nexport type MessageKey = { [N in Namespace]: `${N}:${Extract<keyof typeof catalogs.en[N], string>}` }[Namespace];\n';
const target = path.join(root, 'packages/i18n/src/catalogs.ts');
if (process.argv.includes('--generate') || process.argv.includes('--prune')) {
  fs.writeFileSync(target, generated);
  fs.writeFileSync(path.join(directory, 'review-status.json'), JSON.stringify(review, null, 2) + '\n');
} else if (fs.readFileSync(target, 'utf8').replace(/\r\n/g, '\n') !== generated) errors.push('catalog types are stale; run i18n:generate');
if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }
else console.log(`${count} English/Nepali keys match; no unused keys`);
