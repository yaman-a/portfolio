// Build-time photo helpers (run once per photo while the site is built):
// - a tiny blurred copy, shown while the real photo loads
// - where to crop a photo so its subject stays in a box of a given shape
import sharp from 'sharp';

type Base = { buf: Buffer; w: number; h: number };
const bases = new Map<string, Promise<Base | null>>();
const blurs = new Map<string, Promise<string | null>>();
const crops = new Map<string, Promise<string | null>>();

// A small, upright copy of the photo to work from (fast, and EXIF rotation applied)
function base(file: string) {
  if (!bases.has(file)) {
    bases.set(file, sharp(file).rotate().resize(480, 480, { fit: 'inside' }).toBuffer({ resolveWithObject: true })
      .then(({ data, info }) => ({ buf: data, w: info.width, h: info.height }))
      .catch(() => null));
  }
  return bases.get(file)!;
}

// A 24-pixel-wide blurred copy as a data URL (a few hundred bytes)
export function blurOf(file: string) {
  if (!blurs.has(file)) {
    blurs.set(file, base(file).then((b) => !b ? null
      : sharp(b.buf).resize(24, 24, { fit: 'inside' }).blur(.6).webp({ quality: 45 }).toBuffer()
        .then((d) => `data:image/webp;base64,${d.toString('base64')}`))
      .catch(() => null));
  }
  return blurs.get(file)!;
}

// CSS object-position that keeps the most interesting part of the photo in a box of
// shape `ratio` (width / height), e.g. "50% 12%". Uses sharp's "attention" crop, which
// looks for faces, skin tones, contrast and saturation.
export function cropOf(file: string, ratio: number) {
  const key = `${file}|${ratio.toFixed(3)}`;
  if (!crops.has(key)) {
    crops.set(key, base(file).then(async (b) => {
      if (!b) return null;
      const wide = b.w / b.h > ratio;
      const tw = wide ? Math.round(b.h * ratio) : b.w;
      const th = wide ? b.h : Math.round(b.w / ratio);
      const spareX = b.w - tw, spareY = b.h - th;
      if (spareX < 2 && spareY < 2) return '50% 50%';
      const { info } = await sharp(b.buf).resize(tw, th, { fit: 'cover', position: sharp.strategy.attention })
        .toBuffer({ resolveWithObject: true }) as any;
      const pct = (offset: number | undefined, spare: number) =>
        spare < 2 ? 50 : Math.round(Math.min(100, Math.max(0, (Math.abs(offset ?? 0) / spare) * 100)));
      return `${pct(info.cropOffsetLeft, spareX)}% ${pct(info.cropOffsetTop, spareY)}%`;
    }).catch(() => null));
  }
  return crops.get(key)!;
}

// `focus:` written in a content file: top, bottom, left, right, center, "top left",
// or two percentages like "50% 20%" (left-right, then top-bottom)
export function focusToPosition(focus?: string) {
  if (!focus) return null;
  const f = String(focus).trim().toLowerCase();
  const words: Record<string, string> = {
    top: '50% 0%', bottom: '50% 100%', left: '0% 50%', right: '100% 50%', center: '50% 50%', centre: '50% 50%',
    'top left': '0% 0%', 'left top': '0% 0%', 'top right': '100% 0%', 'right top': '100% 0%',
    'bottom left': '0% 100%', 'left bottom': '0% 100%', 'bottom right': '100% 100%', 'right bottom': '100% 100%',
  };
  if (words[f]) return words[f];
  const m = f.match(/^(\d{1,3})%?\s+(\d{1,3})%?$/);
  return m ? `${Math.min(100, +m[1])}% ${Math.min(100, +m[2])}%` : null;
}
