# Portfolio

A two-sided portfolio site (Engineering and Creative) styled like a bold game menu. It's built with [Astro](https://astro.build), and all the content lives in plain text files under `content/`.

## Run it on your computer

You need [Node.js](https://nodejs.org) **22.23.4 or newer**. Astro refuses to run on older versions, including Node 20. Installing the current LTS from nodejs.org works. If you use nvm, run `nvm install` in this folder; it reads the version from `.nvmrc`. Check your version with `node -v`.

```bash
npm install
npm run dev        # opens a live preview at http://localhost:4321
```

The preview reloads whenever you save a file. Run `npm run build` to produce the finished site in `dist/`.

## Where everything lives

```
content/
  site.yaml                      ← your name, tagline, links, bios, skills
  engineering/
    experience.yaml              ← jobs / internships, newest first
    projects/*.md                ← one file per engineering project
  creative/
    works/*.md                   ← one file per photo series, film, etc.
public/
  images/                        ← put your photos and screenshots here
  favicon.svg
src/
  styles/global.css              ← colours, fonts, layout, animations
  scripts/app.js                 ← screen switching and the slash transition
  pages/index.astro              ← page structure (rarely needs editing)
  components/                    ← cut-out lettering and image placeholder
  content.config.ts              ← the list of fields each content file accepts
```

Everything marked **PLACEHOLDER** is sample text that you should replace.

## Add an engineering project

1. Copy `content/engineering/projects/sample-app.md` and give the copy a new name, such as `my-robot.md`. The file name becomes the project's link (`#engineering-my-robot`).
2. Fill in the fields at the top of the file. Only `title` and `summary` are required.
3. Write the project's story below the second `---`, in normal Markdown.
4. Optional: put a screenshot next to the file and set `cover: "./my-robot.png"`. Add `coverAlt: "What the screenshot shows"` so screen-reader users get a description (without it, the title is used).

Projects are sorted by year (newest first), then by `order` within the same year (lowest number first). Add `start: "2025-01"` and `end: "2025-04"` to show the months you worked on it, and `gallery:` / `videos:` for more photos and videos (see CONTENT-GUIDE.md). A cover image is optional. Set `draft: true` to hide a project without deleting it.

## Add a creative work

Do the same in `content/creative/works/`. Set `kind` to `photo`, `film`, `design` or `other`; a filter button appears for each kind you use. Fill `gallery:` with a list of images. Each one can be just a path, or a path with a description for screen readers:

```yaml
cover: "./city-nights/cover.jpg"
coverAlt: "Neon signs reflected in a wet street"
gallery:
  - "./city-nights/01.jpg"
  - src: "./city-nights/02.jpg"
    alt: "A cyclist under a red streetlight"
```

Paths start with `./` and are relative to the `.md` file, so keep each work's photos in a folder beside it (`content/creative/works/city-nights/`). When the site is built, every photo is resized into several widths and converted to WebP, so visitors only download the size their screen needs. Upload full-size originals. Paths that start with `images/` (files in `public/images/`) or `http` still work, but aren't resized.

For films, set `video:` to a YouTube or Vimeo link, which shows as a Watch button.

## Showreel and film previews

The Creative side opens with a showreel slot. It plays muted on a loop while it's on screen (not with Reduce motion on), and visitors can pause it. Until you add a video it shows a placeholder. In `content/site.yaml`, under `creative:`:

```yaml
  showreel: { src: "video/showreel.mp4", poster: "video/showreel.jpg", link: "https://vimeo.com/..." }
  # showreel: false    # hides the slot completely
```

A film can also have a short preview clip that plays over its tile while the tile is highlighted. Add `preview: "video/short-film.mp4"` to the work's `.md` file.

Put video files in `public/video/`. Keep them small, because they're downloaded as visitors browse: H.264 MP4 at 720p, a few MB for the reel, and 3 to 6 seconds for previews. GitHub won't accept files over 100 MB.

## Background music

Visitors can switch on background music in Settings (it's off by default, and the toggle only appears once you add a track). Put an MP3 in `public/music/` and add it under `identity:` in `content/site.yaml`:

```yaml
  music: "music/theme.mp3"
  musicVolume: 0.35     # 0 to 1
```

It loops quietly, fades in and out, and pauses by itself while any video with sound is playing or the tab is in the background. Only use music you have the rights to. Phones may ignore the volume setting and play at the device volume.

For the résumé download, put your PDF in `public/` and set `resume: "resume.pdf"` under `engineering:`.

## Add a job

Add an entry to `content/engineering/experience.yaml`. Each entry needs its own `id`.

## Change the look

The three brand colours and the fonts are at the top of `src/styles/global.css`. The two themes, black-led Engineering and red-led Creative, are defined just below them.

## How the site works

The whole site builds to a single page. Each portfolio, and each project, is a "screen" that a `#link` opens. Switching between Engineering and Creative plays the slash transition. The Switch button (or the **Q** key) flips between the two portfolios, **C** or **Esc** goes back, and the arrow keys move through the menus.

The **Settings** button (top right, on every screen) opens a small panel with two settings that each visitor's browser remembers: **Reduce motion** (starts on if their system asks for less motion) and **Shortcut keys** (turns off the single-letter keys Q and C; Esc still works). Settings also has **Menu sounds** (off by default). The sounds are made by the browser; to use your own files instead, put them in `public/sounds/` and list them under `identity.sounds` in `content/site.yaml` (slots: `move`, `ok`, `back`, `switch`, and `info` for the secret card). Only use sounds you have the rights to. **S** opens Settings and **?** (or **/**) lists every key (both follow the Shortcut keys setting). There's also a hidden calling card: try the classic ↑ ↑ ↓ ↓ ← → ← → B A. Its message is `identity.secret` in `content/site.yaml`.

Screen readers hear the name of each screen as it opens, and the browser tab title changes with it.

## Hosting on GitHub Pages (free)

1. Push this folder to a GitHub repository, with `main` as the branch.
2. In the repo, go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. Every push to `main` now rebuilds the site and publishes it to `https://<user>.github.io/<repo>/`. The workflow is in `.github/workflows/deploy.yml`.

The build works out the `/<repo>/` sub-path by itself when it runs on GitHub. For a custom domain, add `SITE_URL: https://yourdomain.com` and `BASE_PATH: /` as `env:` on the build step in `.github/workflows/deploy.yml`.

**Link previews:** when someone shares your link, apps show `public/og.png` (1200 × 630) with your name and tagline. Swap in your own image with the same name and size if you like. Unknown addresses show the `404` page (`src/pages/404.astro`). Netlify and Cloudflare Pages also work: connect the repo and use the build command `npm run build` with output folder `dist`.
