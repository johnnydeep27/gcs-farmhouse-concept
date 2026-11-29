import { defineCollection } from 'astro:content';
import { file } from 'astro/loaders';
import { z } from 'astro/zod';

const claims = defineCollection({
  loader: file('src/content/claims.json'),
  schema: z.object({
    text: z.string().min(1), state: z.enum(['publicly-sourced', 'historical']),
    source: z.url({ protocol: /^https$/ }), label: z.string(), context: z.string(),
    retrievedOn: z.iso.date(), registerId: z.enum(['C01', 'C02']),
    publication: z.literal('concept'), renderedOn: z.array(z.string()).min(1),
  }),
});

const assets = defineCollection({
  loader: file('.review/photography/originals/asset-manifest.json'),
  schema: z.object({
    filename: z.string().regex(/^A\d\d(?:-L)?-[a-z-]+\.png$/),
    width: z.number().int().positive(), height: z.number().int().positive(),
    bytes: z.number().int().positive(), sha256: z.string().regex(/^[0-9a-f]{64}$/),
    source: z.literal('ChatGPT image generation'), generation_id: z.uuid().nullable(),
    classification: z.literal('illustrative'), review_status: z.literal('local prototype only'),
    caption: z.literal('Illustrative imagery — not actual property photography.'),
  }),
});

export const collections = { claims, assets };
