// @ts-check
import { defineConfig } from 'astro/config';

// The whole site builds to ONE page (dist/index.html) whose "screens" are
// switched with #hash links, like menus in a game. That keeps transitions
// instant and lets the site be hosted anywhere as plain static files.
export default defineConfig({
  build: { inlineStylesheets: 'always' },
});
