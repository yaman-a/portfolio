// OPTIONAL: shrink the original photos in content/ so the repo stays small and builds stay fast.
// Visitors never download your originals (the build makes small WebP copies either way), so
// this only matters if the repo is getting big (GitHub Pages sites max out around 1 GB) or
// `npm run build` / `npm run dev` feel slow.
//
//   npm run shrink-photos            show what would change (nothing is written)
//   npm run shrink-photos -- --write shrink them for real
//
// JPG / PNG / WebP photos longer than 2400 px on their long side are resized to 2400 px
// (still sharp full-screen on big monitors), saved as high-quality JPG / PNG / WebP under the
// same name, with their rotation baked in. Commit first, so you can undo with git if needed.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const MAX = 2400;
const write = process.argv.includes('--write');
const exts = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (exts.has(path.extname(e.name).toLowerCase())) files.push(p);
  }
})('content');

let before = 0, after = 0, changed = 0;
for (const f of files) {
  const size = fs.statSync(f).size;
  const meta = await sharp(f).metadata();
  const long = Math.max(meta.width ?? 0, meta.height ?? 0);
  before += size;
  if (long <= MAX) { after += size; continue; }
  const ext = path.extname(f).toLowerCase();
  let img = sharp(f).rotate().resize(MAX, MAX, { fit: 'inside', withoutEnlargement: true });
  img = ext === '.png' ? img.png({ compressionLevel: 9 }) : ext === '.webp' ? img.webp({ quality: 88 }) : img.jpeg({ quality: 88, mozjpeg: true });
  const out = await img.toBuffer();
  after += out.length;
  changed++;
  console.log(`${write ? 'shrunk' : 'would shrink'}  ${f}  ${long}px → ${MAX}px  ${(size / 1e6).toFixed(1)} MB → ${(out.length / 1e6).toFixed(1)} MB`);
  if (write) fs.writeFileSync(f, out);
}
console.log(`\n${changed} of ${files.length} photos ${write ? 'shrunk' : 'would be shrunk'}: ${(before / 1e6).toFixed(1)} MB → ${(after / 1e6).toFixed(1)} MB`);
if (!write && changed) console.log('Run `npm run shrink-photos -- --write` to do it.');
