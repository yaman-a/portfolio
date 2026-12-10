// The link-preview picture (share-<code>.png, 1200 × 630) shown when the site is shared
// in chats and social posts. It is drawn when the site is built, from your name in
// content/site.yaml, so it always matches. You normally never need to edit this.
// (The <code> part of the name changes with your name: see src/og/version.ts.)
import type { APIRoute, GetStaticPaths } from 'astro';
import { getEntry } from 'astro:content';
import fs from 'node:fs';
import path from 'node:path';
import opentype from 'opentype.js';
import sharp from 'sharp';
import gearSvg from '../og/gear.svg?raw';
import apertureSvg from '../og/aperture.svg?raw';
import { shareKey } from '../og/version';

const W = 1200, H = 630;
const CREAM = '#fbf8f2', BLACK = '#0b0b0b', RED = '#e5202e';

const load = (f: string) => {
  const b = fs.readFileSync(path.join(process.cwd(), 'src/og/fonts', f));
  return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
const fonts = [load('anton.ttf'), load('archivo-black.ttf'), load('barlow-condensed-800-italic.ttf')];
const tagFont = fonts[2];

// Same cut-out pattern as the lettering on the site (see components/Ransom.astro)
const pick = (ch: string, i: number, seed: number) => {
  const c = ch.charCodeAt(0);
  return { v: (i * 7 + seed * 3 + c) % 4, f: (i + seed + c) % 3, rot: ((i * 37 + seed * 11 + c) % 9) - 4 };
};
const STYLE = [
  { bg: CREAM, ink: BLACK, ring: null, ringW: 0 },
  { bg: BLACK, ink: CREAM, ring: CREAM, ringW: .04 },
  { bg: RED, ink: CREAM, ring: BLACK, ringW: .05 },
  { bg: CREAM, ink: RED, ring: null, ringW: 0 },
];
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

type Letter = { ch: string; font: opentype.Font; size: number; w: number; v: number; rot: number };
// Lay out one word at a given font size
function word(text: string, size: number, seed: number, start: number): { letters: Letter[]; w: number } {
  const letters = [...text].map((ch, i) => {
    const p = pick(ch, start + i, seed);
    const font = fonts[p.f];
    const s = size * (i === 0 ? 1.16 : 1) * (p.f === 1 ? .86 : 1);
    const adv = font.getAdvanceWidth(ch, s);
    return { ch, font, size: s, w: adv + s * .18, v: p.v, rot: p.rot };
  });
  return { letters, w: letters.reduce((t, l) => t + l.w + size * .03, 0) };
}

function ransom(name: string) {
  const words = name.toUpperCase().split(/\s+/).filter(Boolean);
  const maxW = 640, maxH = 330;
  let size = 150;   // largest size; long names are made smaller to fit
  const lay = (s: number) => { let n = 0; return words.map((w) => { const r = word(w, s, 3, n); n += w.length; return r; }); };
  // Words go on one line if they fit at a good size, otherwise one word per line
  let laid = lay(size);
  const gap = (s: number) => s * .35;
  const oneLine = laid.reduce((t, w) => t + w.w, 0) + gap(size) * (laid.length - 1);
  let lines: (typeof laid)[] = [];
  if (oneLine * (70 / size) <= maxW || words.length === 1) {
    size = Math.min(size, size * maxW / oneLine);
    lines = [lay(size)];
  } else {
    const widest = Math.max(...laid.map((w) => w.w));
    size = Math.min(size, size * maxW / widest, maxH / (words.length * 1.3));
    lines = lay(size).map((w) => [w]);
  }
  return { size, lines, gap: gap(size) };
}

function letterSvg(l: Letter, x: number, top: number, h: number) {
  const st = STYLE[l.v];
  const cx = x + l.w / 2, cy = top + h / 2;
  const capH = ((l.font.tables.os2 as any)?.sCapHeight || l.font.unitsPerEm * .7) / l.font.unitsPerEm * l.size;
  const adv = l.font.getAdvanceWidth(l.ch, l.size);
  const p = l.font.getPath(l.ch, cx - adv / 2, cy + capH / 2, l.size).toPathData(2);
  const ring = st.ring ? `<rect x="${x - l.size * st.ringW}" y="${top - l.size * st.ringW}" width="${l.w + 2 * l.size * st.ringW}" height="${h + 2 * l.size * st.ringW}" fill="${st.ring}"/>` : '';
  return `<g transform="rotate(${l.rot} ${cx.toFixed(1)} ${cy.toFixed(1)})">${ring}<rect x="${x.toFixed(1)}" y="${top.toFixed(1)}" width="${l.w.toFixed(1)}" height="${h.toFixed(1)}" fill="${st.bg}"/><path d="${p}" fill="${st.ink}"/></g>`;
}

const emblem = (svg: string, x: number, y: number, size: number, rot: number) => {
  const inner = svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  return `<g transform="rotate(${rot} ${x + size / 2} ${y + size / 2})" filter="url(#shadow)"><svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="-50 -50 100 100">${inner}</svg></g>`;
};

export const getStaticPaths: GetStaticPaths = async () => {
  const id = (await getEntry('site', 'identity'))!.data as any;
  return [{ params: { v: shareKey(String(id.name || 'Portfolio')) } }];
};

export const GET: APIRoute = async () => {
  const id = (await getEntry('site', 'identity'))!.data as any;
  const name = String(id.name || 'Portfolio');
  const { size, lines, gap } = ransom(name);

  // The name, then a small "Portfolio" label under it; the block is centred vertically
  const lineH = size * 1.16 * 1.12, lineGap = size * .22;
  const tagSize = 26, tagH = tagSize * 1.35, tagGap = size * .3;
  const blockH = lines.length * lineH + (lines.length - 1) * lineGap + tagGap + tagH;
  let y = Math.max(40, (H - blockH) / 2);
  let letters = '';
  for (const line of lines) {
    let x = 70;
    for (const w of line) {
      for (const l of w.letters) { letters += letterSvg(l, x, y, lineH); x += l.w + size * .03; }
      x += gap;
    }
    y += lineH + lineGap;
  }
  y += tagGap - lineGap;
  const tagText = 'PORTFOLIO';
  const tagW = tagFont.getAdvanceWidth(tagText, tagSize) + tagSize * 1.1;
  const tagPath = tagFont.getPath(tagText, 70 + tagSize * .55, y + tagH / 2 + tagSize * .35, tagSize).toPathData(2);
  const tag = `<g transform="rotate(-2 ${70 + tagW / 2} ${y + tagH / 2})"><rect x="76" y="${y + 6}" width="${tagW}" height="${tagH}" fill="${RED}"/><rect x="70" y="${y}" width="${tagW}" height="${tagH}" fill="${CREAM}"/><path d="${tagPath}" fill="${BLACK}"/></g>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <pattern id="dots" width="11" height="11" patternUnits="userSpaceOnUse"><circle cx="5.5" cy="5.5" r="1.6" fill="rgba(229,32,46,.3)"/></pattern>
    <linearGradient id="fade" x1="0" y1="0" x2="1" y2=".45"><stop offset=".3" stop-color="#fff"/><stop offset=".7" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <mask id="dotmask"><rect width="${W}" height="${H}" fill="url(#fade)"/></mask>
    <pattern id="emblem-dots" width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".9" fill="${BLACK}"/></pattern>
    <filter id="shadow" x="-20%" y="-20%" width="150%" height="150%"><feFlood flood-color="${BLACK}"/><feComposite in2="SourceAlpha" operator="in"/><feOffset dx="12" dy="12"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <rect width="${W}" height="${H}" fill="${BLACK}"/>
  <rect width="${W}" height="${H}" fill="url(#dots)" mask="url(#dotmask)"/>
  <polygon points="690,0 ${W},0 ${W},${H} 590,${H}" fill="${CREAM}"/>
  <polygon points="712,0 ${W},0 ${W},${H} 612,${H}" fill="${RED}"/>
  <rect x="650" y="70" width="610" height="20" fill="${CREAM}" transform="rotate(-14 880 80)"/>
  ${emblem(gearSvg, 770, 70, 250, -10)}
  ${emblem(apertureSvg, 900, 300, 270, 8)}
  <g>${letters}</g>
  ${tag}
  <title>${esc(name)}</title>
</svg>`;
  const png = await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
