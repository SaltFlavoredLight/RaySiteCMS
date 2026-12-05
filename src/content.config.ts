import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const postSchema = z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date().optional(),
    pubDate: z.coerce.date().optional(),
    updatedDate: z.coerce.date().optional(),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
});

const blog = defineCollection({
    loader: glob({ base: "./src/blog", pattern: "**/*.{md,mdx}" }),
    schema: z.union([
        postSchema.extend({ date: z.coerce.date() }).transform(({ date, pubDate, ...data }) => ({
            ...data,
            pubDate: pubDate ?? date,
        })),
        postSchema.extend({ pubDate: z.coerce.date() }).transform(({ date, pubDate, ...data }) => ({
            ...data,
            pubDate,
        })),
    ]),
});

export const collections = { blog };
