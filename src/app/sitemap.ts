import { MetadataRoute } from "next";
import { CANONICAL_SITE_URL } from "@/lib/security/safe";
import { getSitemapData } from "@/lib/queries/publicContent";

export const revalidate = 1800;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = CANONICAL_SITE_URL;
  const { articles, categories, magazines, authors } = await getSitemapData();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, changeFrequency: "hourly", priority: 1.0 },
    { url: `${baseUrl}/about`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/contact`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/publications`, changeFrequency: "weekly", priority: 0.85 },
    { url: `${baseUrl}/magazine`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${baseUrl}/categories`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${baseUrl}/current-affairs`, changeFrequency: "daily", priority: 0.8 },
    { url: `${baseUrl}/partners`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${baseUrl}/editorial-policy`, changeFrequency: "yearly", priority: 0.4 },
    { url: `${baseUrl}/privacy-policy`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${baseUrl}/terms-and-conditions`, changeFrequency: "yearly", priority: 0.3 },
  ];

  const categoryRoutes: MetadataRoute.Sitemap = categories
    .filter((c) => c.slug && c.slug !== "video")
    .map((c) => ({
      url: `${baseUrl}/category/${encodeURIComponent(c.slug)}`,
      lastModified: c.created_at ? new Date(c.created_at) : undefined,
      changeFrequency: "daily" as const,
      priority: 0.8,
    }));

  const articleRoutes: MetadataRoute.Sitemap = articles
    .filter((a) => Boolean(a.slug))
    .map((a) => ({
      url: `${baseUrl}/articles/${encodeURIComponent(a.slug)}`,
      lastModified: a.updated_at ? new Date(a.updated_at) : a.created_at ? new Date(a.created_at) : undefined,
      changeFrequency: "weekly" as const,
      priority: 0.9,
    }));

  const magazineRoutes: MetadataRoute.Sitemap = magazines.map((m) => ({
    url: `${baseUrl}/magazine/${encodeURIComponent(m.slug || m.id)}`,
    lastModified: m.updated_at ? new Date(m.updated_at) : m.published_at ? new Date(m.published_at) : undefined,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  const authorRoutes: MetadataRoute.Sitemap = authors.map((a) => ({
    url: `${baseUrl}/u/${encodeURIComponent(a.username || a.slug)}`,
    lastModified: a.updated_at ? new Date(a.updated_at) : undefined,
    changeFrequency: "monthly" as const,
    priority: 0.5,
  }));

  return [...staticRoutes, ...categoryRoutes, ...articleRoutes, ...magazineRoutes, ...authorRoutes];
}
