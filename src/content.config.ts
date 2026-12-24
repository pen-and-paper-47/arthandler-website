import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Every field is optional on purpose: an unfinished entry in the CMS
// must never stop the site from building.
const text = z.coerce.string().nullish().transform((v) => v ?? '');
const list = <T extends z.ZodTypeAny>(item: T) => z.array(item).nullish().transform((v) => v ?? []);

const project = z
  .object({
    title: text,
    role: text,
    year: text,
    text,
    credits: text,
    photos: list(z.string()),
    videos: list(z.object({ file: text, url: text, poster: text })),
    order: z.coerce.number().nullish(),
  })
  .partial();

export const collections = {
  projects: defineCollection({
    loader: glob({ pattern: '*.yml', base: './src/content/projects' }),
    schema: z.object({ en: project.nullish(), ru: project.nullish(), he: project.nullish(), order: z.coerce.number().nullish() }),
  }),
  site: defineCollection({
    loader: glob({ pattern: '*.yml', base: './src/content/site' }),
    schema: z.object({ en: z.any().optional(), ru: z.any().optional(), he: z.any().optional() }),
  }),
};
