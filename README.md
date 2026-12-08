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
4. Optional: put a screenshot in `public/images/` and set `cover: "images/my-robot.png"`.

Projects are sorted by `order` (lowest number first), then by newest `year`. Set `draft: true` to hide a project without deleting it.

## Add a creative work

Do the same in `content/creative/works/`. Set `kind` to `photo`, `film`, `design` or `other`; a filter button appears for each kind you use. Fill `gallery:` with a list of image paths. For films, set `video:` to a YouTube or Vimeo link, which shows as a Watch button.

## Add a job

Add an entry to `content/engineering/experience.yaml`. Each entry needs its own `id`.

## Change the look

The three brand colours and the fonts are at the top of `src/styles/global.css`. The two themes, black-led Engineering and red-led Creative, are defined just below them.

## How the site works

The whole site builds to a single page. Each portfolio, and each project, is a "screen" that a `#link` opens. Switching between Engineering and Creative plays the slash transition. The Switch button (or the **Q** key) flips between the two portfolios, **Esc** goes back, and the arrow keys move through the menus.

## Hosting on GitHub Pages (free)

1. Push this folder to a GitHub repository, with `main` as the branch.
2. In the repo, go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. Every push to `main` now rebuilds the site and publishes it to `https://<user>.github.io/<repo>/`. The workflow is in `.github/workflows/deploy.yml`.

All the site's links are relative, so it works on a `/<repo>/` sub-path or on a custom domain without any config changes. Netlify and Cloudflare Pages also work: connect the repo and use the build command `npm run build` with output folder `dist`.
