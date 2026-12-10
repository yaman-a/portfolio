// Describes the content files in /content so mistakes (a missing title, a typo
// in a field name) show up as clear errors when you run `npm run dev`.
// Field names are checked exactly (capital letters count): an unknown or misspelled
// field, e.g. `coverfocus:` instead of `coverFocus:`, stops the build and names the field,
// instead of being quietly ignored.
import { defineCollection } from 'astro:content';
import { glob, file } from 'astro/loaders';
import { z } from 'astro/zod';

const link = z.strictObject({ label: z.string(), url: z.string() });
// A month: "2025-03" (or "present" for an end date that hasn't happened yet)
const month = z.preprocess(
  (v) => (v instanceof Date ? `${v.getUTCFullYear()}-${v.getUTCMonth() + 1}` : v),
  z.string().regex(/^(\d{4}-\d{1,2}|present)$/i, 'Use "YYYY-MM", like "2025-03" (or "present" for end)'),
);
// A video: a file in public/video, or a YouTube / Vimeo link
const video = z.strictObject({ src: z.string(), poster: z.string().optional(), title: z.string().optional() });
// Images: a path relative to the .md file (e.g. "./city-nights/01.jpg"). Those
// are resized and converted at build time so they load fast. Paths starting
// with images/, / or http are used as they are, without resizing.
const pic = (image: () => any) => z.union([z.string().regex(/^(https?:|\/|images\/)/), image()]);
// A gallery photo: just the path, or { src, alt } to describe it for screen readers.
const photo = (image: () => any) => z.union([pic(image), z.strictObject({ src: pic(image), alt: z.string().optional() })]);

// content/site.yaml: your name, bios, skills and links for both portfolios.
const site = defineCollection({
  loader: file('./content/site.yaml'),
  schema: z.looseObject({}),
});

// content/about-site.md: the "About this site" page (each "## Heading" becomes a section).
const aboutSite = defineCollection({
  loader: glob({ pattern: 'about-site.md', base: './content' }),
  schema: z.strictObject({
    title: z.string().default('This Site'),
    menuLabel: z.string().default('About this site'),
    menuSub: z.string().default(''),
    headline: z.string().default(''),
  }),
});

// content/engineering/projects/*.md: one file per software/engineering project.
const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './content/engineering/projects' }),
  schema: ({ image }) => z.strictObject({
    title: z.string(),
    summary: z.string(),
    year: z.number().optional(),       // optional if start / end are set (the year comes from them)
    start: month.optional(),           // first month you worked on it, e.g. "2025-01"
    end: month.optional(),             // last month, e.g. "2025-04", or "present"
    role: z.string().optional(),
    type: z.preprocess((v) => (typeof v === 'string' ? [v] : v), z.array(z.enum(['software', 'electrical'])).default([])),   // software, electrical, or both: [software, electrical]
    tech: z.array(z.string()).default([]),
    links: z.array(link).default([]),
    cover: pic(image).optional(),
    coverAlt: z.string().optional(),
    coverFocus: z.string().optional(), // part of the cover to keep when cropped: top, bottom, left, right, center or "50% 20%" (left-right %, top-bottom %). Leave out to crop automatically
    gallery: z.array(photo(image)).default([]),   // more photos, shown below the write-up
    videos: z.array(video).default([]),           // videos, shown below the photos
    order: z.number().optional(),
    draft: z.boolean().default(false),
  }),
});

// content/engineering/experience.yaml: jobs, internships, research, etc.
const experience = defineCollection({
  loader: file('./content/engineering/experience.yaml'),
  schema: z.object({
    role: z.string(),
    org: z.string(),
    start: z.string(),
    end: z.string().default('Present'),
    location: z.string().optional(),
    points: z.array(z.string()).default([]),
  }),
});

// content/engineering/extracurriculars.yaml: clubs, teams and societies, each with its logo
// and the roles you held there (newest club first, roles in the order you list them)
const role = z.strictObject({
  role: z.string(),
  start: month,                      // "YYYY-MM"
  end: month.optional(),             // "YYYY-MM" or "present"; leave out for a single month
  points: z.array(z.string()).default([]),
});
const extracurriculars = defineCollection({
  loader: file('./content/engineering/extracurriculars.yaml'),
  schema: ({ image }) => z.object({
    club: z.string(),
    logo: pic(image).optional(),     // path relative to the .yaml file, e.g. "./clubs/robotics.png"
    logoAlt: z.string().optional(),
    about: z.string().optional(),    // one line on what the club does
    link: z.string().optional(),
    roles: z.array(role).min(1),
    order: z.number().optional(),
  }),
});

// content/creative/works/*.md: one file per photo set, film, or other piece.
const works = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './content/creative/works' }),
  schema: ({ image }) => z.strictObject({
    title: z.string(),
    kind: z.enum(['photo', 'film', 'design', 'other']),
    summary: z.string(),
    date: month.optional(),           // "YYYY-MM": shown on the tile and used to sort (newest first); sets the year too
    year: z.number().optional(),
    role: z.string().optional(),
    cover: pic(image).optional(),
    coverAlt: z.string().optional(),
    coverFocus: z.string().optional(), // part of the cover to keep when cropped: top, bottom, left, right, center or "50% 20%" (left-right %, top-bottom %). Leave out to crop automatically
    gallery: z.array(photo(image)).default([]),
    video: z.string().optional(),     // main video (file in public/ or YouTube / Vimeo link): a Watch button + the first video tile
    videos: z.array(video).default([]),   // more videos, shown below the photos
    preview: z.string().optional(),   // short muted clip that plays when the tile is highlighted (e.g. "video/short-film.mp4" in /public)
    links: z.array(link).default([]),
    order: z.number().optional(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { site, projects, experience, extracurriculars, works, aboutSite };
