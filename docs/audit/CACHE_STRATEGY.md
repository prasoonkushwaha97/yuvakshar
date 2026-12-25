# YUVAKSHAR — Caching Architecture & Invalidation Strategy

**Status**: **Implemented & Verified Locally** (build + unit regression tests). Production CDN cache hit behavior requires deployment and post-deploy verification.

---

## 1. Public Data Cache (`unstable_cache`) Matrix

All shared public caches live in [`src/lib/queries/publicContent.ts`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/src/lib/queries/publicContent.ts), use the **cookieless anonymous public Supabase client** (`getPublicSupabaseClient()`), and enforce strict `Published`-only / `is_public`-only / `is_active`-only filters:

| Function | Cache Key | Revalidate (TTL) | Tags | Draft / Private Guard |
| :--- | :--- | ---: | :--- | :--- |
| `getCachedSiteSettings()` | `public-site-settings` | 300 s | `["site-settings"]` | `.eq("is_public", true)` |
| `getCachedNavigationMenus()` | `public-navigation-menus` | 300 s | `["navigation"]` | Public menu fields only |
| `getCachedHomepageSections()` | `public-homepage-sections` | 60 s | `["homepage"]` | Layout config fields only |
| `getCachedAdvertisements()` | `public-advertisements` | 300 s | `["ads"]` | `.eq("is_active", true)` |
| `getCachedPublicCategories()` | `public-categories` | 300 s | `["categories"]` | Counts `.eq("status", "Published")` only |
| `getCachedPublishedArticles(limit)` | `public-published-articles` | 60 s | `["public-articles"]` | `.eq("status", "Published")` |
| `getCachedEditorialPicks(limit)` | `public-editorial-picks` | 60 s | `["public-articles", "homepage"]` | `.eq("status", "Published").eq("is_editor_pick", true)` |
| `getCachedPublishedMagazines()` | `public-magazine-issues` | 300 s | `["magazines"]` | `.in("status", ["published", "Published"])` |
| `getCachedRelatedArticles(...)` | `public-related-articles` | 120 s | `["public-articles"]` | `.eq("status", "Published")` |
| `getCachedCategoryArticles(slug, limit)` | `public-category-articles` | 60 s | `["public-articles", "categories"]` | `.eq("status", "Published")` |
| `getSitemapData()` | `public-sitemap-data` | 1,800 s | `["public-articles", "categories", "magazines"]` | Articles `Published`; magazines `published`/`Published`; profiles `status IS NULL OR active` |
| `getPublishedArticleBySlugCached(slug)` | `React.cache` (per-request) | per-request | — | `.eq("status", "Published")` |

---

## 2. Route-Level ISR & Rendering Policy

- **`/` (Homepage)**: Server-rendered public data via cached helpers (no auth wait on public news payload).
- **`/articles/[slug]`**: `export const revalidate = 60`. Uses cookieless `getPublishedArticleBySlugCached(slug)` first; falls back to RLS-scoped authenticated lookup only when absent (so legitimate authors/staff can preview their own drafts **without** caching the draft). Draft/non-Published pages emit `robots: { index: false, follow: false }`.
- **`/category/[slug]`** *(converted in this phase)*: `export const revalidate = 60`. Removed `"use client"` + `useCms()` dependency and removed `useSearchParams()` SSR bailout so full Hindi `<h1>`, breadcrumbs, `BreadcrumbList` JSON-LD, canonical URL, and Published articles render directly in initial SSR HTML. Optional `?sub=` filter runs strictly client-side after hydration via `useEffect`, preserving CDN ISR cacheability.

---

## 3. On-Demand Tag Invalidation (`revalidateTag(tag, "max")`)

Previously, cache tags were defined in `publicContent.ts` but **zero** mutations invalidated them. We added [`src/lib/cache/revalidatePublic.ts`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/src/lib/cache/revalidatePublic.ts) using Next.js 16's two-argument `revalidateTag(tag, "max")` stale-while-revalidate API plus `revalidatePath`, safely catching non-request contexts:

| Mutation Module | Tags Invalidated | Paths Revalidated |
| :--- | :--- | :--- |
| `articleActions.ts` (`createArticle` if Published, `updateArticle`, `toggleFeaturedArticle`, `deleteArticle`, `bulkDeleteArticles`, `bulkUpdateArticleStatus`, `updateArticleStatus`, editorial picks CRUD/reorder) | `public-articles`, `homepage`, `categories` | `/`, `/sitemap.xml`, `/news-sitemap.xml`, `/articles/[slug]` (when known), plus `/admin*` |
| `articleWorkflowActions.ts` | `public-articles`, `homepage`, `categories` | Same via `invalidateArticleCaches()` |
| `workflowActions.ts` | `public-articles`, `homepage`, `categories` | Same via `invalidateArticleCaches()` |
| `homepageCmsActions.ts` | `homepage`, `public-articles` | `/` |
| `categoryActions.ts` (`create`, `update`, `delete`, `merge`, `reorder`) | `categories`, `public-articles`, `homepage` | `/`, `/categories`, `/sitemap.xml`, `/admin/categories` |
| `globalSettingsActions.ts` (`updateSiteSetting`, `toggleFeatureFlag`) | `site-settings`, `homepage` | `/`, layout |
| `globalSettingsActions.ts` (`createNavigationItem`, `deleteNavigationItem`) | `navigation`, `site-settings` | `/`, layout |
| `globalSettingsActions.ts` (`updateHomepageSection`) | `homepage`, `public-articles` | `/`, layout |
| `globalSettingsActions.ts` (`updateAdvertisement`) | `ads` | `/`, layout |
| `globalSettingsActions.ts` (`updateSeoSetting`) | `site-settings` | `/`, layout |
| `magazineActions.ts` (`createMagazineIssue`, `updateIssueStatus`) | `magazines` | `/magazine`, `/sitemap.xml`, `/admin/magazine*` |

**Regression Enforcement**: [`tests/security.test.mjs`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/tests/security.test.mjs) asserts (a) every `.from("articles")` query in `publicContent.ts` filters `.eq("status", "Published")`, (b) every `.from("magazine_issues")` query filters `published`/`Published`, and (c) all 7 mutation modules invoke `invalidateArticleCaches` or `invalidatePublicContent`.

---

## 4. Static Asset Caching (`next.config.ts`)

- Static images, icons, WebP/AVIF/PNG/JPG/SVG/ICO and font files under `public/` emit `Cache-Control: public, max-age=31536000, immutable` (verified via HTTP header probe against local `next start`).
- `images: { formats: ["image/avif", "image/webp"], minimumCacheTTL: 3600 }`.

---

## 5. Never Cached Publicly (Strict Exclusion Rules)

The following MUST NEVER enter `unstable_cache`, CDN edge caches, or shared responses:
- Draft, Submitted, Under Review, Revision Requested, Rejected, Scheduled (future), or Archived articles
- Private user profiles, emails, `user_settings`, bookmarks, or account data
- Authentication sessions, cookies, OAuth callbacks (`/login`, `/auth/*`)
- Administrative views (`/admin/*`) and editorial workspace (`/workspace/*`)
- Private notifications, contact messages, governance/audit logs
- Editorial previews (served via uncached RLS-scoped fallback only after cookieless Published lookup misses)
