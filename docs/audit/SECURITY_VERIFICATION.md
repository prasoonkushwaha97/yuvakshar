# YUVAKSHAR — Security Verification Report

**Date**: 2026-12-25  
**Branch**: `fix/production-readiness`  
**Environment**: Local unit/build/header checks + isolated Docker PostgreSQL `17-alpine` & PostgREST + HS256 JWT tests (ZERO intrusive or destructive testing executed against production).

---

## 1. Automated Verification Summary

| Check | Command / Harness | Result | Scope |
| :--- | :--- | :--- | :--- |
| Security unit & static guard tests | `node --experimental-strip-types --test tests/security.test.mjs` | **16 / 16 PASS** | Redirects, origin allowlist, URL/embed sanitization, PostgREST NFC search sanitizer, UUID validator, HTML/JSON-LD escaping, storage path traversal, RBAC hierarchy, hex CSS guard, `BoundedRateLimiter`, `extractClientIp`, `publicContent.ts` Published-only guarantee, mutation cache tag wiring |
| TypeScript strict check | `npx tsc --noEmit` | **0 errors** | Entire repo on `next@16.5.3` |
| ESLint error gate | `npx eslint src/ --quiet` | **0 errors** | Entire `src/` tree (warnings triaged in `ESLINT_WARNING_AUDIT.md`) |
| Production build | `npm run build` (Turbopack, dummy Supabase env) | **EXIT 0** | `42/42` static pages generated cleanly on `next@16.5.3` |
| Isolated DB migrations `048 → 049 → 050 → 051` | Docker `postgres:17-alpine` (`test_migrations_with_051.sh`) | **ALL PASSED** | Exploits reproduced pre-fix, migrations applied & re-run idempotently, negative guard aborted cleanly, RLS/triggers/signup/`get_public_category_counts()` verified, reverse rollbacks `051→050→049→048` preserved `profiles=8, articles=2, settings=2, storage_objects=4` |
| Isolated PostgREST E2E + JWT | Docker Postgres 17 + `postgrest/postgrest` + `@supabase/supabase-js` | **14 / 14 PASS** *(commit `f21a172`)* | Anon/Member/Subscriber/Editor/Admin/Founder JWT-scoped RLS enforcement end-to-end |
| Dependency audit (`--omit=dev`) | `npm audit --omit=dev --json` | **75 → 71** (`next`, `postcss`, `sharp`, `nanoid` removed) | Critical `3 → 2` (remaining 2 are CLI dev-tool transitives via `shadcn` misplaced in `dependencies`) |

---

## 2. 12-Surface Content & Draft Protection Matrix

Verifies that **Draft, Submitted, Under Review, Revision Requested, Rejected, Scheduled (future), and Archived** articles NEVER leak into public channels:

| # | Public Surface | Guard Mechanism (Verified in Code) | Verified Status |
| :-: | :--- | :--- | :--- |
| 1 | **Homepage (`/`)** | `getCachedPublishedArticles(60)`, `getCachedEditorialPicks(8)`, `getCachedPublishedMagazines()` — all cookieless + `.eq("status", "Published")` / `.in("status", ["published", "Published"])` | Verified locally + unit test |
| 2 | **Article URL (`/articles/[slug]`)** | `getPublishedArticleBySlugCached(slug)` filters `.eq("status", "Published")`; authenticated RLS fallback ONLY when absent; drafts emit `robots: { index: false, follow: false }` | Verified locally + RLS test |
| 3 | **Search (`/search` → `globalSearch`)** | `src/lib/actions/searchActions.ts`: `sanitizePostgrestSearch()`, articles `.eq("status", "Published")`, magazines `.in("status", ["published", "Published"])`, profiles `status IS NULL OR active` | Verified locally |
| 4 | **Categories (`/category/[slug]`)** | `getCachedCategoryArticles(slug, 60)` cookieless + `.eq("status", "Published")`; unknown slugs emit `noindex` | Verified locally + SSR check |
| 5 | **Public Profiles (`/u/[username]`)** | `src/app/(public)/u/[username]/page.tsx:63` checks `a.status === "Published"` | Verified locally |
| 6 | **Related Articles** | `getCachedRelatedArticles()` strictly `.eq("status", "Published")` | Verified locally + unit test |
| 7 | **Editorial Picks** | `getCachedEditorialPicks()` strictly `.eq("status", "Published").eq("is_editor_pick", true)` | Verified locally + unit test |
| 8 | **XML Sitemap (`/sitemap.xml`)** | `getSitemapData()` filters articles `Published`, magazines `published`/`Published`, profiles `active` | Verified locally + unit test |
| 9 | **Google News Sitemap (`/news-sitemap.xml`)** | Reuses `getSitemapData()` (strictly `Published` articles) | Verified locally + unit test |
| 10 | **Public API Routes (`/api/*`)** | Only 3 `GET` routes: `/api/branding/manifest`, `/api/branding/icon`, and `/api/diagnostics` (returns `404` in production per line 10) | Verified locally |
| 11 | **SEO Metadata / JSON-LD** | `safeJsonLd()` prevents `</script>` breakout; drafts carry `noindex, nofollow`; canonical URLs enforced to `https://www.yuvakshar.tech` | Verified locally + unit test |
| 12 | **Shared Caches (`unstable_cache`)** | Cookieless anon client only; `tests/security.test.mjs` enforces every `.from("articles")` query in `publicContent.ts` carries `.eq("status", "Published")`; all 7 mutation modules call `revalidateTag(tag, "max")` | Verified locally + unit test |

---

## 3. HTTP Security & Caching Header Verification (`next start`)

Measured directly against local `next@16.5.3` production server (`run_lh_after.mjs`):
- **`X-Powered-By`**: `null` (stripped via `poweredByHeader: false`)
- **`Strict-Transport-Security`**: `max-age=63072000; includeSubDomains; preload`
- **`Cross-Origin-Opener-Policy`**: `same-origin-allow-popups`
- **`X-Permitted-Cross-Domain-Policies`**: `none`
- **`X-Frame-Options`**: `SAMEORIGIN`
- **`Content-Security-Policy-Report-Only`**: `true` (active in `report-only` observation mode; enforcing `Content-Security-Policy` intentionally deferred pending staging violation review)
- **`/yuvakshar_logo_header.webp`**: `Cache-Control: public, max-age=31536000, immutable`
- **`/category/itihas`**: `HTTP 200`, `private, no-cache, no-store, max-age=0, must-revalidate` (dynamic segment without `generateStaticParams`; inner data cached via `unstable_cache`), `43,958 B` HTML, `hasH1: true`, `hasHindiCategoryTitle: true`, `hasCanonical: true`, `hasBreadcrumbLd: true`

---

## 4. Not Yet Verified (Requires Staging / Owner Approval)

- Live production execution of `048 → 049 → 050 → 051` (production RLS remains **open** until approved).
- Live Google OAuth sign-in, email/password signup, password recovery, avatar uploads, and authenticated Admin/Editorial UI flows with real Supabase Auth.
- Staging CSP violation review prior to switching `Content-Security-Policy-Report-Only` to enforcing mode.
- Live cache hit ratio (`x-vercel-cache: HIT`) and post-mutation revalidation timing on Vercel Edge.
