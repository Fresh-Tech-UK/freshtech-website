import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertArray, assertExactKeys, assertPlainObject, assertString } from './lib/literal-reader.mjs';

const projectDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repositoryRoot = resolve(projectDir, '..', '..');
const sourcePath = resolve(repositoryRoot, 'data', 'pricing.json');
const outputPath = resolve(projectDir, 'src', 'generated', 'pricing-data.mjs');
const fontDir = resolve(projectDir, 'public', 'fonts');
const fontFiles = [
  ['brand/fonts/bungee/bungee-v17-latin-headings.woff2', 'bungee-latin.woff2'],
  ['brand/fonts/bungee/bungee-v17-latin-ext.woff2', 'bungee-latin-ext.woff2'],
  ['brand/fonts/archivo/archivo-v25-latin.woff2', 'archivo-v25-latin.woff2'],
  ['brand/fonts/archivo/archivo-v25-latin-ext.woff2', 'archivo-v25-latin-ext.woff2'],
  ['brand/fonts/archivo-narrow/archivo-narrow-v35-latin.woff2', 'archivo-narrow-v35-latin.woff2'],
  ['brand/fonts/archivo-narrow/archivo-narrow-v35-latin-ext.woff2', 'archivo-narrow-v35-latin-ext.woff2'],
  ['public/fonts/bungee/OFL.txt', 'BUNGEE-OFL.txt'],
  ['public/fonts/bungee/PROVENANCE.md', 'BUNGEE-PROVENANCE.md'],
  ['public/fonts/archivo/OFL.txt', 'ARCHIVO-OFL.txt'],
  ['public/fonts/archivo/PROVENANCE.md', 'ARCHIVO-PROVENANCE.md'],
  ['public/fonts/archivo-narrow/OFL.txt', 'ARCHIVO-NARROW-OFL.txt'],
  ['public/fonts/archivo-narrow/PROVENANCE.md', 'ARCHIVO-NARROW-PROVENANCE.md'],
];
const source = assertPlainObject(JSON.parse(await readFile(sourcePath, 'utf8')), 'data/pricing.json');
assertExactKeys(source, ['plan', 'included', 'extras', 'agreement', 'objections'], 'data/pricing.json');

// One plan: a rate per person, a rate per computer and a monthly minimum. The
// page, the calculator and every other page that quotes a price read these.
const plan = assertPlainObject(source.plan, 'plan');
assertExactKeys(plan, ['name', 'perPerson', 'perComputer', 'minimumMonthly', 'note', 'minimumNote'], 'plan');
for (const key of ['name', 'note', 'minimumNote']) assertString(plan[key], `plan.${key}`);
for (const key of ['perPerson', 'perComputer', 'minimumMonthly']) {
  if (!Number.isInteger(plan[key]) || plan[key] <= 0) throw new Error(`plan.${key} must be a positive whole number of pounds`);
}

const titledList = (name, keys) => {
  const list = assertArray(source[name], name);
  if (!list.length) throw new Error(`${name} must not be empty`);
  for (const [index, item] of list.entries()) {
    assertExactKeys(item, keys, `${name}[${index}]`);
    for (const key of keys) assertString(item[key], `${name}[${index}].${key}`);
  }
  return list;
};
const included = titledList('included', ['title', 'desc']);
const extras = titledList('extras', ['title', 'price', 'desc']);
const agreement = titledList('agreement', ['title', 'desc']);
const objections = titledList('objections', ['q', 'a']);

await mkdir(dirname(outputPath), { recursive: true });
await mkdir(fontDir, { recursive: true });
await Promise.all(fontFiles.map(([source, destination]) => copyFile(resolve(repositoryRoot, source), resolve(fontDir, destination))));
await writeFile(
  outputPath,
  `// Generated from data/pricing.json. Do not edit.\n` +
    `export const pricing = ${JSON.stringify({ plan, included, extras, agreement, objections }, null, 2)};\n`,
  'utf8',
);

console.log(`Extracted pricing from ${sourcePath}`);
