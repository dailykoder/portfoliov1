import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const imageSchema = z.object({
  src: z.string().min(1),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  alt: z.string().min(1),
});

const coverImageSchema = imageSchema.extend({
  width: z
    .number()
    .int()
    .positive()
    .max(900, 'coverImage width must be <= 900px for index grid performance'),
});

const galleryItemSchema = imageSchema.extend({
  caption: z.string().min(1).optional(),
});

const creativeTeamMemberSchema = z.object({
  role: z.string().min(1),
  names: z.string().min(1),
  group: z.string().min(1).optional(),
});

const projects = defineCollection({
  loader: glob({
    pattern: '**/*.md',
    base: './src/content/projects',
    generateId: ({ data, entry }) =>
      typeof data.slug === 'string' && data.slug.length > 0
        ? data.slug
        : entry.replace(/\.md$/i, ''),
  }),
  schema: z.object({
    order: z.number(),
    title: z.string().min(1),
    slug: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'slug must be lowercase kebab-case'),
    date: z
      .string()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'date must use YYYY-MM format'),
    category: z
      .string()
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        'category must be lowercase kebab-case (e.g., set-design, software, research)',
      ),
    featured: z.boolean(),
    summary: z.string().min(1).max(320),
    role: z.string().min(1).optional(),
    timeline: z.string().min(1).optional(),
    tools: z.array(z.string().min(1)).min(1),
    creativeTeam: z.array(creativeTeamMemberSchema).optional(),
    creativeTeamCols: z.union([z.literal(2), z.literal(3)]).optional(),
    coverImage: coverImageSchema,
    gallery: z.array(galleryItemSchema).min(1),
  }),
});

export const collections = { projects };
