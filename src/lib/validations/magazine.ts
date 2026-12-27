import { z } from "zod";

export const magazineIssueSchema = z.object({
  title: z.string().min(1, "Issue title is required").max(255, "Title must be under 255 characters"),
  slug: z.string().min(1, "Slug is required").regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must contain only lowercase letters, numbers, and hyphens"),
  volume: z.number().int().min(1, "Volume must be at least 1").default(1),
  issue_number: z.number().int().min(1, "Issue number must be at least 1").default(1),
  publication_date: z.string().optional().nullable(),
  cover_image_url: z.string().optional().nullable(),
  pdf_url: z.string().optional().nullable(),
  pdf_size: z.string().optional().nullable(),
  page_count: z.number().int().min(0).optional().nullable(),
  editorial_note: z.string().optional().nullable(),
  status: z.enum(["draft", "ready", "published", "archived"]).default("draft"),
  meta_title: z.string().optional().nullable(),
  meta_description: z.string().optional().nullable(),
  meta_keywords: z.string().optional().nullable(),
});

export type MagazineIssueFormValues = z.infer<typeof magazineIssueSchema>;
