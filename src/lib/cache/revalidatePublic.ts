import "server-only";
import { revalidatePath, revalidateTag } from "next/cache";

export type PublicCacheTag =
  | "public-articles"
  | "homepage"
  | "categories"
  | "site-settings"
  | "navigation"
  | "ads"
  | "magazines";

/**
 * Invalidates Next.js Data Cache entries (`unstable_cache`) using Next 16's stale-while-revalidate
 * `revalidateTag(tag, "max")` signature, plus optional route paths and sitemaps.
 */
export function invalidatePublicContent(
  tags: PublicCacheTag[],
  paths: string[] = []
): void {
  const uniqueTags = new Set(tags);
  for (const tag of uniqueTags) {
    try {
      revalidateTag(tag, "max");
    } catch {
      // Safe fallback when invoked outside a Next.js request context (e.g., CLI/unit tests)
    }
  }

  const uniquePaths = new Set(paths);
  for (const p of uniquePaths) {
    try {
      revalidatePath(p);
    } catch {
      // Ignore outside request context
    }
  }
}

export function invalidateArticleCaches(slug?: string | null): void {
  const paths = ["/", "/sitemap.xml", "/news-sitemap.xml"];
  if (slug) paths.push(`/articles/${encodeURIComponent(slug)}`);
  invalidatePublicContent(["public-articles", "homepage", "categories"], paths);
}
