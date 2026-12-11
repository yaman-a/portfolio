# Content guide

Everything you see on the site comes from plain text files in `content/` plus the media you put in `public/` or next to your content files. You never need to touch `src/` to add content.

**The loop:** run `npm run dev`, open http://localhost:4321, and edit a file. The page reloads when you save. If you make a typo in a field name or leave out a required field, the terminal shows an error naming the file and the field. Field names must match exactly, capitals included (`coverFocus`, not `coverfocus`). Links to other sites always open in a new tab.

**Two YAML rules that catch everyone:**
- Indent with spaces, never tabs, and keep items at the same level lined up.
- Put text in "double quotes" if it contains a colon, a `#`, or starts with a special character. When in doubt, quote it.

---

## 1. Site settings: `content/site.yaml`

This one file holds everything that isn't a project, a work or a job. It has three sections: `identity`, `engineering` and `creative`.

### identity (you, everywhere on the site)

| Field | Required | What it does |
|---|---|---|
| `name` | yes | Huge cut-out title on the title screen, the top-left logo, page titles. Long names shrink to fit. |
| `tagline` | yes | The white strip under your name; also the description in link previews. |
| `email` | yes | Shown as a button on both About pages. |
| `location` | yes | Shown in the footer. |
| `links` | yes | Buttons on both About pages. Add or remove as many as you like. |
| `loading` | no | The word under the flipping emblem on the loading screen. |
| `secret` | no | Message on the hidden calling card (↑ ↑ ↓ ↓ ← → ← → B A). |
| `sounds` | no | Your own menu sound files (see section 6). |
| `music` | no | A background music track (see section 6). Without it, the music toggle is hidden. |
| `musicVolume` | no | 0 to 1. Default 0.35. |

### engineering

| Field | Required | What it does |
|---|---|---|
| `menuLabel` | yes | The big word on the title-screen pick ("Engineer"). |
| `headline` | yes | Italic line under the "Engineering" title. |
| `about` | yes | The paragraph on Engineering → About. |
| `resume` | no | A file in `public/`, e.g. `"resume.pdf"`. Fills the Resume tab (Download + Open in a new tab) and adds a "Download resume (PDF)" button to About. Leave `""` and the Resume tab shows a placeholder. |
| `resumePreview` | no | A picture of your resume's first page in `public/`, e.g. `"resume.png"`, shown big and tilted on the Resume tab. (Export page 1 of the PDF as PNG, about 1200px wide.) Without it you see a placeholder page. |
| `resumeUpdated` | no | When you last updated it, `"YYYY-MM"`, e.g. `"2026-12"`. Shows "Last update: December 2026" beside the preview. Leave it out to hide the line. |
| `skills` | no | Groups on Engineering → Skills. Each group has a `group` name and a list of `items`. |

### creative

| Field | Required | What it does |
|---|---|---|
| `menuLabel` | yes | The big word on the title-screen pick ("Creator"). |
| `headline` | yes | Italic line under the "Creative" title. |
| `about` | yes | The paragraph on Creative → About. |
| `services` | no | Chips under "What I shoot". |
| `gear` | no | Chips under "Kit". |
| `showreel` | no | The video at the top of Creative → Works (see section 5). Leave it out for a placeholder; `showreel: false` hides the slot. |

### Template

```yaml
identity:
  name: "Alex Rivera"
  tagline: "Engineer by day. Storyteller by frame."
  loading: "Loading"
  secret: "You found the secret"
  email: "alex@example.com"
  location: "Toronto"
  links:
    - { label: "GitHub", url: "https://github.com/alexrivera" }
    - { label: "LinkedIn", url: "https://www.linkedin.com/in/alexrivera" }
    - { label: "Instagram", url: "https://instagram.com/alexrivera" }
  # Optional extras (remove the # to use them):
  # sounds: { move: "sounds/hover.wav", ok: "sounds/select.wav", back: "sounds/back.wav", switch: "sounds/switch.wav", info: "sounds/info.wav" }
  # music: "music/theme.mp3"
  # musicVolume: 0.35

engineering:
  menuLabel: "Engineer"
  headline: "I build things that work."
  about: >-
    Two or three sentences about you as an engineer: what you studied,
    what you like building, and what kind of work you're looking for.
  resume: "resume.pdf"
  resumePreview: "resume.png"
  resumeUpdated: "2026-12"
  skills:
    - group: "Languages"
      items: ["Python", "TypeScript", "C++"]
    - group: "Tools"
      items: ["Git", "Docker", "Linux"]

creative:
  menuLabel: "Creator"
  headline: "I chase light and tell stories."
  about: >-
    Two or three sentences about your photography and filmmaking.
  services: ["Portraits", "Events", "Short film"]
  gear: ["Camera body", "Favourite lens", "Editing software"]
  # showreel: { src: "video/showreel.mp4", poster: "video/showreel.jpg", link: "https://vimeo.com/your-reel" }
```

**About text and line breaks:** write `about: |` and put the text on the indented lines below it. A line break stays a line break, and a blank line starts a new paragraph:

```yaml
  about: |
    First paragraph.
    This line sits right under it.

    A second paragraph.
```

With `about: >-` instead, all the lines are joined into one paragraph.

---

## 2. Jobs: `content/engineering/experience.yaml`

Shown on Engineering → Experience. Order doesn't matter: the site sorts by date, newest first ("Present" counts as newest).

| Field | Required | Notes |
|---|---|---|
| `id` | yes | Any short unique word, e.g. `acme-2025`. |
| `role` | yes | Your title. |
| `org` | yes | Company, lab or club. |
| `start` | yes | Any text with a year in it: `"2024"` or `"Jun 2024"`. |
| `end` | no | Defaults to `"Present"`. |
| `location` | no | Shown after the organisation. |
| `points` | no | Bullet points. One line each. |

### Template (one entry; copy it for each job)

```yaml
- id: acme-2025
  role: "Software Engineer"
  org: "Acme Corp"
  start: "Jun 2025"
  end: "Present"
  location: "Toronto"
  points:
    - "Built the thing, which cut load times by 40%."
    - "Led a team of three on the other thing."
```

---

## 2b. Clubs and teams: `content/engineering/extracurriculars.yaml`

Engineering → Extracurriculars. One entry per club, team or society, with its logo and every role you held there on a small timeline. The club whose latest role is newest comes first (set `order` to override).

**Steps**
1. Put each logo in `content/engineering/clubs/` (PNG with a transparent background or SVG; square works best).
2. Copy the template below for each club. List its roles newest first.
3. No logo yet? Leave `logo` out and the club's initials show instead.

| Field | Required | Notes |
|---|---|---|
| `id` | yes | Any unique short word. |
| `club` | yes | The club's name. |
| `logo` | no | Path relative to the .yaml file, e.g. `"./clubs/robotics.png"`. |
| `logoAlt` | no | Defaults to "<club> logo". |
| `about` | no | One line on what the club does. |
| `link` | no | The club's website; adds a "Visit" button. |
| `roles` | yes | Each role: `role`, `start` (`"YYYY-MM"`), `end` (`"YYYY-MM"` or `"present"`; leave out for one month), and optional `points` (bullets). |
| `order` | no | Lower numbers first, before the automatic order. |

### Template

```yaml
- id: robotics-club
  club: "Robotics Club"
  logo: "./clubs/robotics.png"
  about: "We build robots for the national competition."
  link: "https://example.com"
  roles:
    - role: "President"
      start: "2025-09"
      end: "present"
      points:
        - "Grew the team from 12 to 30 members."
    - role: "Electrical Lead"
      start: "2024-09"
      end: "2025-08"
```

## 3. Engineering projects: `content/engineering/projects/*.md`

One file per project. Each becomes a card on Engineering → Projects and its own page.

**Steps**
1. Create a file such as `content/engineering/projects/weather-station.md`. The file name becomes the page's link (`#engineering-weather-station`), so use lowercase words and hyphens.
2. Paste the template below and fill in the fields between the `---` lines.
3. Write the story below the second `---` in Markdown (`## Heading`, `- bullet`, `**bold**`, `[link](https://…)`, `![alt text](./image.png)`).
4. Images are all optional. A project with no `cover` simply has no picture, and its heading and write-up use the full width. To add images, put them in a folder next to the file and set `cover`, `gallery` and `videos`.
5. Delete the sample projects (`sample-app.md`, `data-tool.md`, `robotics-rig.md`) when you no longer need them, or set `draft: true` to hide them.

| Field | Required | Notes |
|---|---|---|
| `title` | yes | Card title and page title. |
| `summary` | yes | One line on the card and the page. |
| `year` | no | A number, e.g. `2025`. Shown big on the card. Not needed if you set `start` / `end`: the year comes from them. |
| `start` | no | First month you worked on it, `"YYYY-MM"`, e.g. `"2025-01"`. |
| `end` | no | Last month, e.g. `"2025-04"`, or `"present"` if it's ongoing. Shown as "Jan – Apr" on the card and "Jan – Apr 2025" on the page. |
| `role` | no | e.g. "Solo developer". |
| `type` | no | `software`, `electrical`, or both: `[software, electrical]`. Adds the All / Software / Electrical filter buttons on Engineering → Projects (once any project has a type) and a "Type" line on the page. A project of both types shows under either button. |
| `tech` | no | List of tools; shown as chips and "Built with". |
| `links` | no | Buttons on the project page (demo, source, paper…). |
| `cover` | no | Image path, e.g. `"./weather-station/cover.jpg"`. |
| `coverAlt` | no | What the image shows, for screen readers. |
| `coverFocus` | no | Which part of the cover to keep where it's shown cropped (the list thumbnail and the page's cover): `top`, `bottom`, `left`, `right`, `center`, `top left` etc., or two percentages like `"50% 20%"` (left→right, top→bottom). Leave it out and the crop finds the subject by itself. |
| `gallery` | no | More photos, shown below the write-up, each whole at its own shape. Each opens in the full-screen viewer. Path, or `{ src, alt }`. |
| `videos` | no | Videos below the photos, shown as stills with a play badge; each plays in the full-screen viewer (like the photos). Each is `{ src, title, poster }`. `src` is a file in `public/` (e.g. `"video/demo.mp4"`) or a YouTube / Vimeo link. `poster` (optional) is an image in `public/` (jpg, png, webp or gif); without one, a file shows its first frame and YouTube shows its own thumbnail. `title` is shown under the still and as the caption. |
| `order` | no | Projects are sorted newest first by month (the `end` month, or `start` if there's no end; `"present"` counts as now; a project with only a `year` comes after that year's dated ones). Projects from the same month are ordered by `order`, lowest first. The "Newest first" button turns the whole list round, `order` included. |
| `draft` | no | `true` hides the project. |

### Template

```markdown
---
title: "Weather Station"
summary: "A solar-powered sensor that logs local weather to a live dashboard."
start: "2024-11"
end: "2025-02"
role: "Hardware + software"
tech: ["C++", "ESP32", "Python", "Grafana"]
links:
  - { label: "Source", url: "https://github.com/you/weather-station" }
  - { label: "Live dashboard", url: "https://example.com" }
cover: "./weather-station/cover.jpg"
coverAlt: "The sensor box mounted on a fence post"
gallery:
  - "./weather-station/board.jpg"
  - { src: "./weather-station/dashboard.png", alt: "The live dashboard with a week of readings" }
videos:
  - { src: "video/weather-station-demo.mp4", title: "Demo", poster: "video/weather-station-demo.jpg" }
  - { src: "https://www.youtube.com/watch?v=VIDEO_ID", title: "Talk at the club meetup" }
order: 1
---

## The problem

A few sentences on what you set out to solve.

## What I built

Your approach, interesting decisions, and what you'd do differently.

- A highlight
- Another highlight
```

---

## 4. Creative works: `content/creative/works/*.md`

One file per photo series, film or piece. Each becomes a tile on Creative → Works and its own page with a photo gallery.

**Steps**
1. Create a file such as `content/creative/works/city-nights.md` (the name becomes `#creative-city-nights`).
2. Make a folder with the same name next to it, `content/creative/works/city-nights/`, and put the photos in it.
3. Paste the template and fill it in. Set `kind` to `photo`, `film`, `design` or `other`. A filter button appears for each kind you use.
4. Add each photo to `gallery`. Write just the path, or `src` + `alt` to describe it. Every photo opens in the full-screen viewer.
5. For a film, set `video` to a YouTube or Vimeo link (it becomes a "Watch" button). Optionally set `preview` to a short muted clip that plays when the tile is highlighted.

| Field | Required | Notes |
|---|---|---|
| `title` | yes | |
| `kind` | yes | `photo`, `film`, `design` or `other`. |
| `summary` | yes | One line. |
| `date` | no | The month it's from, `"YYYY-MM"`, e.g. `"2026-03"`. Shown on the tile ("Photo · Mar 2026") and the page, and used to sort: newest first (the "Newest first" button flips it). Replaces `year`. |
| `year` | no | A number, if you don't want to give a month. Works with only a year sort after those with a month in the same year. |
| `role` | no | e.g. "Director, DP". |
| `cover` | no | The tile image and the big image on the page. |
| `coverAlt` | no | Description of the cover. |
| `coverFocus` | no | Which part of the cover to keep where it's cropped (the tile and the page's cover). Same values as for projects; leave it out to crop automatically. |
| `gallery` | no | List of photos (path, or `{ src, alt }`), shown whole at their own shapes. Without it you see 3 placeholders. |
| `video` | no | The main video: a file in `public/` or a YouTube / Vimeo link. Adds a Watch button and becomes the first video tile; both play it in the viewer. |
| `videos` | no | More videos, same format as for projects: `{ src, title, poster }`. |
| `preview` | no | Short clip in `public/video/`, e.g. `"video/short-film.mp4"`. |
| `links` | no | Extra buttons (behind the scenes, client, press…). |
| `order` | no | Breaks ties: works from the same month (or year) are ordered by it, lowest first. "Oldest first" turns the whole list round, `order` included. |
| `draft` | no | `true` hides it. |

### Template: photo series

```markdown
---
title: "City Nights"
kind: photo
summary: "Street photography after dark."
year: 2025
cover: "./city-nights/cover.jpg"
coverAlt: "Neon signs reflected in a wet street"
gallery:
  - "./city-nights/01.jpg"
  - { src: "./city-nights/02.jpg", alt: "A cyclist under a red streetlight" }
  - { src: "./city-nights/03.jpg", alt: "Steam rising from a grate" }
order: 1
---

The story behind the series: where, when, why.
```

### Template: film

```markdown
---
title: "Short Film"
kind: film
summary: "A ten-minute drama about a late-night bus driver."
year: 2025
role: "Director, DP"
cover: "./short-film/still.jpg"
coverAlt: "A bus driver lit by the dashboard"
video: "https://vimeo.com/123456789"
preview: "video/short-film.mp4"
gallery:
  - "./short-film/still-02.jpg"
links:
  - { label: "Behind the scenes", url: "https://example.com" }
order: 2
---

Logline, crew, festivals, and what you learned.
```

---

## 5. The "About this site" page: `content/about-site.md`

The third option on the title screen. It is only reachable from there (the switch button and <kbd>Q</kbd> stay between the two portfolios), and <kbd>C</kbd> / <kbd>Esc</kbd> goes back to the title screen.

- The fields at the top set the page title (`title`), the title-screen option (`menuLabel`, `menuSub`) and the line under the title (`headline`).
- Below them, every `## Heading` starts a section, shown as a tab. Keep headings short (one to three words) so they fit the tab list. Add, remove or reorder sections freely.
- Section text is normal Markdown: paragraphs, **bold**, *italic*, [links](https://example.com), lists. `<kbd>Q</kbd>` draws a key.
- Put the exact credit and licence for every music track in the credits section. Most licences require it.
- Delete the file (or every `##` section) to remove the page and its title-screen option.

---

## 6. Where images and videos go

| What | Where | How you refer to it |
|---|---|---|
| Project / work photos | Next to the `.md` file, e.g. `content/creative/works/city-nights/01.jpg` | `"./city-nights/01.jpg"` |
| Showreel and film previews | `public/video/` | `"video/showreel.mp4"` |
| Resume | `public/resume.pdf` | `resume: "resume.pdf"` |
| Sounds | `public/sounds/` | `"sounds/hover.wav"` |
| Music | `public/music/` | `"music/theme.mp3"` |
| Link-preview image | made for you when the site is built, from `identity.name` | nothing to do (the design is in `src/pages/share-[v].png.ts`). Delete any old `public/og.png` |
| Browser tab icon | `public/favicon.svg` | replace the file |

- **Photos:** upload JPGs or PNGs. Each one is resized into several sizes and converted to WebP when the site is built, so visitors only download what their screen needs, and a tiny blurred copy shows while each one loads. Paths that start with `./` are relative to the `.md` file.
- **Cropping:** gallery photos always show whole. Covers are cropped to fit tiles, thumbnails and the page's cover box, keeping the subject in view automatically; set `coverFocus` if it picks the wrong part.
- **Speed:** judge loading on the live site or with `npm run build` then `npm run preview`. `npm run dev` makes each photo size the first time it's shown, so it's slower and can flash.
- **Optional, big originals:** `npm run shrink-photos` lists photos over 2400 px; `npm run shrink-photos -- --write` shrinks them to 2400 px in place. This keeps the repo small and builds fast, and removes the location data phones save in photos (anyone can download the originals from a public repo). Commit first so you can undo it.
- **Videos:** keep them small, because visitors download them as they watch. Use H.264 MP4 at 720p or 1080p, set to start playing before it has fully downloaded ("fast start"). Give every video a `poster`: a JPG or WebP still frame, not a GIF (a GIF is often bigger than the whole video). Long films are better on YouTube or Vimeo (just paste the link as `src`). GitHub won't accept files over 100 MB, and a Pages site should stay under about 1 GB.
- **Making them** with the free tool [ffmpeg](https://ffmpeg.org) (in a terminal, in the folder with the video):
  - Compress: `ffmpeg -i original.mov -c:v libx264 -crf 26 -preset slow -vf "scale=-2:1080" -c:a aac -b:a 128k -movflags +faststart public/video/name.mp4` (use `720` for smaller files, a lower `-crf` for higher quality).
  - Poster (the frame at 2 seconds): `ffmpeg -ss 2 -i public/video/name.mp4 -frames:v 1 -q:v 3 public/video/name.jpg`
  - Short silent preview for a tile: `ffmpeg -ss 5 -t 4 -i original.mov -an -c:v libx264 -crf 30 -vf "scale=-2:480" -movflags +faststart public/video/name-preview.mp4`
- Only use photos, music and sounds that you made or have the rights to.

---

## 7. Sounds and music (optional)

- **Menu sounds** are built in, and visitors switch them on in Settings. To use your own, add `sounds:` under `identity` with any of the slots `move` (highlight moves), `ok` (open or pick), `back`, `switch` (change portfolio) and `info` (secret card). Slots you leave out keep the built-in sound.
- **Background music:** add `music:` (and optionally `musicVolume:`) under `identity`. A "Background music" toggle then appears in Settings, off by default. It loops quietly, and pauses while a video with sound plays or the tab is in the background.

---

## 8. Check it and publish

1. `npm run dev` and click through every screen, including each project and work page. Try the keyboard too.
2. `npm run build` to make sure the finished site builds without errors.
3. Commit and push to `main`. The GitHub Action builds and publishes the site to `https://<your-user>.github.io/<repo>/` in a minute or two. The **Actions** tab shows progress and any errors.
4. Share the link. Apps show a preview picture with your name, plus your tagline.

**If the build fails:** the error message names the file and the field. The usual causes are a tab character in YAML, a missing quote, a `year` written in quotes (it must be a plain number), a `kind` that isn't one of the four allowed values, or an image path that doesn't match the file name exactly (paths are case-sensitive on GitHub).
