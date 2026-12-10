// The link-preview picture's file name includes a short code made from your name and the
// picture's design, e.g. "share-3f9a1c2b7d.png". When either changes, the address changes,
// so chat apps and social sites fetch the new picture instead of showing an old saved copy.
// Bump DESIGN after changing how src/pages/share-[v].png.ts draws the picture.
import { createHash } from 'node:crypto';

const DESIGN = '2';
export const shareKey = (name: string) => createHash('sha1').update(`${DESIGN}|${name}`).digest('hex').slice(0, 10);
