// @ts-check
import { defineConfig } from 'astro/config';

// Where the site lives. On GitHub Pages this is worked out automatically from
// the repository name (https://<user>.github.io/<repo>/). For a custom domain,
// set SITE_URL (e.g. https://yourname.com) and BASE_PATH=/ in the workflow.
const [owner, repo] = (process.env.GITHUB_REPOSITORY || '').split('/');
const onPages = !!(process.env.GITHUB_ACTIONS && repo);
const userSite = onPages && repo.toLowerCase() === `${owner.toLowerCase()}.github.io`;

// The whole site builds to ONE page (dist/index.html) whose "screens" are
// switched with #hash links, like menus in a game. That keeps transitions
// instant and lets the site be hosted anywhere as plain static files.
export default defineConfig({
  site: process.env.SITE_URL || (onPages ? `https://${owner.toLowerCase()}.github.io` : undefined),
  base: process.env.BASE_PATH || (onPages && !userSite ? `/${repo}/` : '/'),
  build: { inlineStylesheets: 'always' },
  // The dev toolbar adds overhead that makes animations stutter in `npm run dev`.
  devToolbar: { enabled: false },
});
