// Describes the content files in /content so mistakes (a missing title, a typo
// in a field name) show up as clear errors when you run `npm run dev`.
import { defineCollection } from 'astro:content';
import { glob, file } from 'astro/loaders';
import { z } from 'astro/zod';

const link = z.object({ label: z.string(), url: z.string() });

// content/site.yaml: your name, bios, skills and links for both portfolios.
const site = defineCollection({
  loader: file('./content/site.yaml'),
  schema: z.looseObject({}),
});

// content/engineering/projects/*.md: one file per software/engineering project.
const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './content/engineering/projects' }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    year: z.number().optional(),
    role: z.string().optional(),
    tech: z.array(z.string()).default([]),
    links: z.array(link).default([]),
    cover: z.string().optional(),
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

// content/creative/works/*.md: one file per photo set, film, or other piece.
const works = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './content/creative/works' }),
  schema: z.object({
    title: z.string(),
    kind: z.enum(['photo', 'film', 'design', 'other']),
    summary: z.string(),
    year: z.number().optional(),
    role: z.string().optional(),
    cover: z.string().optional(),
    gallery: z.array(z.string()).default([]),
    video: z.string().optional(),
    links: z.array(link).default([]),
    order: z.number().optional(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { site, projects, experience, works };
