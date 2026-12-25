# YUVAKSHAR — Technical SEO & News Discoverability Report

## Live Production Baseline (2026-12-22, commit `80e9d96`)

| Check | Live Result | Impact |
| --- | --- | --- |
| `https://www.yuvakshar.tech/` | `HTTP 200`, `Has h1: False`, skeleton HTML, `cache-control: private, no-cache, no-store` | Crawlers received empty client-only skeleton |
| `https://yuvakshar.tech/` (apex) | `curl: (60)` SSL SAN mismatch (`HTTP 000`) | Broken apex HTTPS despite Vercel 308 redirect config |
| `/robots.txt` | `HTTP 200`, pointed to `https://yuvakshar.tech/sitemap.xml` | Canonical domain mismatch (non-www) |
| `/sitemap.xml` | `HTTP 200`, `3527B`, hardcoded static URLs only, **0 articles**, included removed `/category/video`, used non-www | Articles invisible to sitemap discovery |
| `/news-sitemap.xml` | Did not exist (`404`) | Not eligible for Google News sitemap discovery |
| Published article SEO fields | 105 published articles; **101 missing `meta_title` & `meta_description`** | Poor snippet control / SERP CTR |
| Canonical URLs | Root `layout.tsx` set global `/` canonical override | Risk of canonicalizing inner pages to homepage |

## Improvements Implemented Locally (`fix/production-readiness`)

1. **Canonical Domain Standardization (`https://www.yuvakshar.tech`)**:
   - Standardized in `src/lib/security/safe.ts` (`CANONICAL_SITE_URL`), `src/utils/routes.ts`, `src/app/layout.tsx`, `src/app/robots.ts`, `src/app/sitemap.ts`, `src/app/news-sitemap.xml/route.ts`, and `src/app/(public)/partners/page.tsx` (fixed `yuvakshar.com` mismatch).
   - Removed global `/` canonical override from root `layout.tsx`.
2. **Server-Rendered Homepage & Real `<h1>`**:
   - Converted `src/app/(public)/page.tsx` to an ISR Server Component (`revalidate = 60`) delivering real Hindi news content, Hero `<h1>` (`HeroSliderClient.tsx`), Editorial Picks, Latest News, Magazine, and `WebSite` + `SearchAction` JSON-LD on first byte.
3. **Dynamic XML Sitemap (`src/app/sitemap.ts`)**:
   - Rebuilt with `revalidate = 1800` on `https://www.yuvakshar.tech`, pulling **only Published articles**, published magazines, active public categories (excluding removed `video`), and active authors.
4. **Google News Sitemap (`src/app/news-sitemap.xml/route.ts`)**:
   - Added Hindi (`hi`) News XML sitemap (`revalidate = 600`) for published articles from the past 48 hours (`xmlns:news`).
5. **`robots.txt` (`src/app/robots.ts`)**:
   - Points to both `https://www.yuvakshar.tech/sitemap.xml` and `https://www.yuvakshar.tech/news-sitemap.xml`.
   - Disallows `/admin/`, `/workspace/`, `/api/`, `/settings/`, `/bookmarks`, `/login`, `/unauthorized`, and `/hindi-test`.
6. **Structured Data (Escaped with `safeJsonLd()`)**:
   - `NewsMediaOrganization` JSON-LD in `src/app/layout.tsx`.
   - `WebSite` + `SearchAction` JSON-LD on homepage.
   - `NewsArticle` + `BreadcrumbList` JSON-LD on `src/app/(public)/articles/[slug]/page.tsx`, plus `alternates.canonical` and `noindex` for non-published previews.
   - Safe `safeJsonLd()` on `src/app/(public)/u/[username]/layout.tsx`.
7. **Canonical Publication Timestamp (Prepared Migration `049`)**:
   - Adds `articles.published_at` backfilled safely from `created_at` so `datePublished` matches actual publication history accurately.

## Outstanding SEO Prerequisites / Owner Actions

1. **Apex Domain SSL (`yuvakshar.tech`)**: Verify DNS `A`/`ALIAS` and TLS certificate provisioning in Vercel Domains so `https://yuvakshar.tech/` cleanly serves a valid cert and `308` redirects to `https://www.yuvakshar.tech/`.
2. **Editorial SEO Backfill**: Populate `meta_title` and `meta_description` for the 101 published articles currently missing them (fallback uses `title` / `summary`).
3. **Category Route SSR**: `src/app/(public)/category/[slug]/page.tsx` remains client-rendered with no `generateMetadata` and a lingering `"video"` slug mapping; converting to Server Component + `generateMetadata` is recommended as a follow-up.
4. **Google Search Console / Publisher Center**: Not modified (requires owner approval). No indexing, ranking, or Google News/Discover inclusion is guaranteed.
5. **Lighthouse SEO Target (`95+`)**: Not yet measured via Lighthouse in this sandbox (no Chromium/Lighthouse binary run against deployed build); must be verified on Vercel Preview after deployment.
