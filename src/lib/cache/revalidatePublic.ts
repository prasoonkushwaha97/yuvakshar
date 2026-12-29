import "server-only";
import { revalidatePath, revalidateTag, updateTag } from "next/cache";

export type PublicCacheTag =
  | "public-articles"
  | "homepage"
  | "categories"
  | "site-settings"
  | "navigation"
  | "ads"
  | "magazines";

/**
 * Invalidates Next.js Data Cache entries (`unstable_cache`) immediately so Server Actions
 * get read-your-own-writes consistency (`updateTag` / `{ expire: 0 }`) rather than serving
 * stale cached data on the next Homepage visit, while still preserving caching speed.
 */
export function invalidatePublicContent(
  tags: PublicCacheTag[],
  paths: string[] = []
): void {
  const uniqueTags = new Set(tags);
  for (const tag of uniqueTags) {
    let invalidated = false;
    try {
      // Next.js 16 Server Action immediate expiration (read-your-own-writes)
      updateTag(tag);
      invalidated = true;
    } catch {
      // Fallback when called outside a Server Action context (e.g., Route Handlers)
    }

    if (!invalidated) {
      try {
        revalidateTag(tag, { expire: 0 });
      } catch {
        try {
          revalidateTag(tag, "max");
        } catch {
          // Safe fallback when invoked outside a Next.js request context (e.g., CLI/unit tests)
        }
      }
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
