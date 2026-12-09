// App details for "Add to home screen" on Android. Name comes from content/site.yaml.
// display "browser" keeps it opening as a normal browser tab (and stops desktop
// browsers from offering an "Install app" button).
import { getEntry } from 'astro:content';

export async function GET() {
  const id = (await getEntry('site', 'identity'))!.data as any;
  const manifest = {
    name: `${id.name} | Portfolio`,
    short_name: id.name,
    start_url: './',
    scope: './',
    display: 'browser',
    background_color: '#0b0b0b',
    theme_color: '#e5202e',
    icons: [
      { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
  return new Response(JSON.stringify(manifest, null, 2), { headers: { 'Content-Type': 'application/manifest+json' } });
}
