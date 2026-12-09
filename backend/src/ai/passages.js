import { createHash } from "node:crypto";
import { z } from "zod";

export const MAX_EXCERPT_LENGTH = 500;
export const httpUrlSchema = z.url({ protocol: /^https?$/ }).max(2048);
const publicationDateSchema = z.union([z.iso.date(), z.iso.datetime({ offset: true })]);

export const passageSchema = z.object({
  id: z.string().regex(/^[a-f0-9]{4,64}$/),
  excerpt: z.string().min(1).max(MAX_EXCERPT_LENGTH),
  retrievedAt: z.iso.datetime(),
  publishedAt: publicationDateSchema.nullable(),
});

export const searchSourceSchema = passageSchema.extend({
  title: z.string().min(1).max(500),
  url: httpUrlSchema,
});

const normalizePublicationDate = (value) => {
  const parsed = publicationDateSchema.safeParse(value);
  if (parsed.success) return parsed.data;
  // Tavily news results can supply an RFC 2822 date.
  if (typeof value !== "string" || !/^[A-Z][a-z]{2}, \d{1,2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} (?:GMT|[+-]\d{4})$/.test(value)) return null;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null;
};

export const buildSearchPassages = (results, retrievedAt = new Date().toISOString()) =>
  results.flatMap((result) => {
    const rawUrl = httpUrlSchema.safeParse(result?.url);
    const excerpt = typeof result?.content === "string"
      ? result.content.trim().slice(0, MAX_EXCERPT_LENGTH).trimEnd()
      : "";
    if (!rawUrl.success || !excerpt) return [];

    const parsedUrl = new URL(rawUrl.data);
    if (parsedUrl.username || parsedUrl.password) return [];
    parsedUrl.hash = "";
    const url = parsedUrl.href;
    if (url.length > 2048) return [];

    return [{
      id: createHash("sha256").update(JSON.stringify([url, excerpt])).digest("hex"),
      title: (typeof result.title === "string" && result.title.trim().slice(0, 500)) || "Untitled source",
      url,
      excerpt,
      retrievedAt,
      publishedAt: normalizePublicationDate(result.publishedDate ?? result.published_date),
    }];
  });
