import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import sharp from 'sharp';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = process.argv[2];
if (!source) throw new Error('Usage: node art/publish_themes.mjs /path/to/reviewed/native/themes');
const themes = ['day', 'factory', 'white', 'asian'];
const images = [];
for (const theme of themes) {
  const stem = `pangea-diorama-${theme}`;
  const receipt = JSON.parse(await readFile(resolve(source, `${stem}.json`), 'utf8'));
  if (receipt.preview || !receipt.cameraUnchanged || receipt.desks !== 3 || receipt.levels !== 1 || receipt.renderSize.join('x') !== '2200x1300') throw new Error(`Invalid final receipt: ${theme}`);
  if (receipt.projectionChecks.some(check => check.maxError > .01)) throw new Error(`Projection mismatch: ${theme}`);
  const png = resolve(source, `${stem}.png`);
  const metadata = await sharp(png).metadata();
  if (metadata.width !== 2200 || metadata.height !== 1300 || !metadata.hasAlpha) throw new Error(`Invalid image: ${theme}`);
  const output = resolve(root, 'public/office', `${stem}.webp`);
  await mkdir(dirname(output), { recursive: true });
  await sharp(png).webp({ quality: 89, alphaQuality: 100, effort: 6 }).toFile(output);
  const bytes = await readFile(output);
  images.push({ ...receipt, image: `office/${stem}.webp`, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') });
}
await writeFile(resolve(root, 'docs/office-themes.json'), JSON.stringify({ generated: '2026-11-30', method: 'Native Blender geometry/material/light variants; reviewed before WebP conversion', images }, null, 2) + '\n');
console.log(JSON.stringify(images.map(({theme,image,bytes,sha256})=>({theme,image,bytes,sha256})),null,2));
