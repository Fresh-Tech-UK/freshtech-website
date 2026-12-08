// Cuts the content image renditions a build references.
//
// Usage: node scripts/generate-content-images.mjs <outputDir>
//
// Scans every text file in the output for /images/content/ references (see
// src/lib/content-image.mjs for the naming rule), then writes each rendition
// from its master in image-sources/ to <outputDir>/images/content/. It fails
// on a reference that breaks the naming rule or has no master, so a page can
// never ship pointing at an image that does not exist. Images are never
// enlarged: a rendition wider than its master is cut at the master's size.
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { CONTENT_IMAGE_DIR, parseContentImage } from '../src/lib/content-image.mjs';

const projectDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sourceDir = resolve(projectDir, 'image-sources');
const cacheDir = resolve(projectDir, 'node_modules', '.cache', 'content-images');
const outputDir = resolve(process.argv[2] ?? 'dist');
const TEXT_EXTENSIONS = new Set(['.html', '.xml', '.json', '.css', '.js', '.txt', '.webmanifest']);
const REFERENCE = /\/images\/content\/[^\s"'<>)\\,]*/g;
// Bump when an encoder setting below changes, so cached renditions are recut.
const RECIPE = 'v1';

const masters = new Map();
for (const file of await readdir(sourceDir)) {
  const extension = extname(file);
  if (!['.jpg', '.png'].includes(extension)) throw new Error(`image-sources/${file}: masters must be .jpg or .png`);
  const stem = file.slice(0, -extension.length);
  if (!parseContentImage(`${CONTENT_IMAGE_DIR}${stem}.100.webp`)) throw new Error(`image-sources/${file}: name must be lower-case letters, digits and hyphens`);
  if (masters.has(stem)) throw new Error(`image-sources: two masters named ${stem}`);
  masters.set(stem, file);
}

const references = new Map();
const problems = [];
for (const entry of await readdir(outputDir, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !TEXT_EXTENSIONS.has(extname(entry.name))) continue;
  const text = await readFile(resolve(entry.parentPath, entry.name), 'utf8');
  for (const raw of text.match(REFERENCE) ?? []) {
    const reference = raw.replace(/&amp;.*$/, '');
    const parsed = parseContentImage(reference);
    if (!parsed) problems.push(`${entry.name}: ${reference} does not follow the content image naming rule`);
    else if (!masters.has(parsed.stem)) problems.push(`${entry.name}: ${reference} has no master in image-sources/`);
    else references.set(reference, parsed);
  }
}
if (problems.length) {
  console.error([...new Set(problems)].join('\n'));
  process.exit(1);
}

async function cut(master, { width, height, format }) {
  const image = sharp(master, { failOn: 'error' }).rotate();
  const { width: masterWidth, height: masterHeight, hasAlpha } = await image.metadata();
  // Keep the requested shape but never enlarge.
  const scale = Math.min(1, masterWidth / width, height ? masterHeight / height : 1);
  const target = { width: Math.max(1, Math.round(width * scale)), ...(height && { height: Math.max(1, Math.round(height * scale)), fit: 'cover', position: 'centre' }) };
  let pipeline = image.resize(target);
  if (format === 'jpg') return pipeline.flatten({ background: '#ffffff' }).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  if (format === 'png') return pipeline.png({ compressionLevel: 9, palette: false }).toBuffer();
  // Logos and other transparent artwork keep crisp edges at a higher quality.
  return pipeline.webp(hasAlpha ? { quality: 90, alphaQuality: 100, effort: 6 } : { quality: 76, effort: 6 }).toBuffer();
}

await mkdir(resolve(outputDir, 'images', 'content'), { recursive: true });
await mkdir(cacheDir, { recursive: true });
let cached = 0;
let bytes = 0;
for (const [reference, spec] of [...references].sort(([a], [b]) => a.localeCompare(b))) {
  const master = await readFile(resolve(sourceDir, masters.get(spec.stem)));
  const key = createHash('sha256').update(RECIPE).update(sharp.versions.sharp).update(JSON.stringify(spec)).update(master).digest('hex');
  const cachePath = resolve(cacheDir, `${key}.${spec.format}`);
  let output = await readFile(cachePath).catch(() => null);
  if (output) cached += 1;
  else {
    output = await cut(master, spec);
    await writeFile(cachePath, output);
  }
  bytes += output.length;
  await writeFile(resolve(outputDir, `.${reference}`), output);
}
console.log(`Content images: ${references.size} renditions from ${new Set([...references.values()].map(spec => spec.stem)).size} masters (${cached} cached), ${Math.round(bytes / 1024)} KB`);
