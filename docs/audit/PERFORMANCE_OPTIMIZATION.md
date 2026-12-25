# YUVAKSHAR — Performance Optimization Report (Before vs. After)

**Branch**: `fix/production-readiness`  
**Stack**: `next@16.2.6` → **`next@16.5.3`** (Turbopack), Chrome `158.0.8127.36`  
**Environment**: Comparable local production build (`next start`) against dummy Supabase endpoint (`https://ci-example.supabase.co`). See [`PERFORMANCE_BASELINE.md`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/PERFORMANCE_BASELINE.md) for live production timings.

---

## 1. Optimizations Implemented

1. **Removed Duplicate Render-Blocking External Google Fonts `@import`** ([`src/app/globals.css`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/src/app/globals.css)): Eliminated line-1 `@import url('https://fonts.googleapis.com/css2?...')` requesting 17 redundant font weights on top of `next/font/google` variable fonts.
2. **Removed Unused `Hind` & `Mukta` Font Imports** ([`src/app/layout.tsx`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/src/app/layout.tsx), [`src/app/globals.css`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/src/app/globals.css)): Preserved Devanagari readability via primary `Noto Serif Devanagari` / `Noto Sans Devanagari` variable fonts while cutting font payload & CSS vars.
3. **Optimized Brand Logo Asset (`-91.1%`) & Removed Duplicate PNG Download**:
   - Created `public/yuvakshar_logo_header.webp` (`286×128` RGBA WebP, **`16,592 B`** vs `186,671 B` PNG).
   - Switched [`AppHeader.tsx`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/src/components/layout/AppHeader.tsx) (`fetchPriority="high"`), [`Footer.tsx`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/src/components/layout/Footer.tsx) (default fallback mapped to WebP + `loading="lazy"`, custom CMS logos preserved), and [`AppDrawer.tsx`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/src/components/layout/AppDrawer.tsx) (removed unnecessary `priority` on closed drawer).
4. **Converted `/category/[slug]` to Server-Rendered ISR-Backed Route** ([`src/app/(public)/category/[slug]/page.tsx`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/src/app/%28public%29/category/%5Bslug%5D/page.tsx), [`src/components/category/CategoryDetailClient.tsx`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/src/components/category/CategoryDetailClient.tsx)):
   - Replaced `"use client"` + `useCms()` wait with `getCachedCategoryArticles()` (`unstable_cache`, `60 s`, Published-only).
   - Added `generateMetadata()` (canonical, Hindi OG metadata, `noindex` for unknown slugs) and `BreadcrumbList` JSON-LD (`safeJsonLd()`).
   - Removed `useSearchParams()` Suspense bailout (optional `?sub=` read client-side in `useEffect`) so initial SSR HTML contains the `<h1>`, breadcrumbs, and article grid.
5. **Wired On-Demand Cache Tag Invalidation (`revalidateTag(tag, "max")`)**: Created [`src/lib/cache/revalidatePublic.ts`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/src/lib/cache/revalidatePublic.ts) and wired across all 7 mutation modules (see [`CACHE_STRATEGY.md`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/CACHE_STRATEGY.md)).
6. **Compression & Immutable Static Asset Caching** ([`next.config.ts`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/next.config.ts)): Enabled `compress: true`, `images.formats: ["image/avif", "image/webp"]`, `minimumCacheTTL: 3600`, and `Cache-Control: public, max-age=31536000, immutable` on images, icons, and `woff2` fonts.
7. **Database Performance Migration `051`** ([`20261224000001_051_rls_initplan_and_perf_hardening.sql`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/supabase/migrations/20261224000001_051_rls_initplan_and_perf_hardening.sql)): Verified in Docker Postgres 17 (pending prod approval).

---

## 2. Before vs. After Comparison (Local Lab, Chrome 158)

| Metric | Baseline `f21a172` (1 run) | Optimized Local (3-run median) | % Change | Target | Status |
| :--- | ---: | ---: | ---: | :---: | :---: |
| **Mobile Performance** | 94 | **96** (`[96, 96, 97]`) | **+2.1%** | 95+ | ✅ Target Met (lab) |
| **Mobile FCP** | 2,045 ms | **1,071 ms** | **-47.6%** | < 1,500 ms | ✅ Target Met (lab) |
| **Mobile LCP** | 2,045 ms | **1,071 ms** | **-47.6%** | < 2,000 ms | ✅ Target Met (lab) |
| **Mobile CLS** | 0.0016 | **0** | **-100.0%** | < 0.1 | ✅ Target Met (lab) |
| **Mobile TBT** | 215 ms | **217 ms** | +0.9% | — | ⚠️ Hydration JS remains |
| **Mobile Render-Blocking Savings** | 1,250 ms | **350 ms** | **-72.0%** | — | ✅ Major drop |
| **Mobile Image Delivery Savings** | 180 KiB | **14 KiB** | **-92.2%** | — | ✅ Major drop |
| **Mobile Total Transfer Bytes** | 1,495,874 B | **1,008,604 B** | **-32.6% (-487 KB)** | — | ✅ Major drop |
| **Mobile Image Transfer Bytes** | 205,716 B *(prev run)* | **17,818 B** | **-91.3%** | — | ✅ Major drop |
| **Mobile Time to Interactive** | 9,300 ms | **8,319 ms** | **-10.5%** | — | ⚠️ Client bundle JS |
| **Desktop Performance** | 100 | **100** (`[100, 100, 100]`) | 0.0% | 98+ | ✅ Target Met (lab) |
| **Desktop FCP / LCP** | 529 ms | **305 ms** | **-42.3%** | < 1,500 ms | ✅ Target Met (lab) |
| **Desktop CLS** | 0.0004 | **0** | **-100.0%** | < 0.1 | ✅ Target Met (lab) |
| **Desktop Total Transfer Bytes** | 1,577,359 B | **1,088,797 B** | **-31.0% (-489 KB)** | — | ✅ Major drop |

---

## 3. Remaining Bottlenecks (Highest ROI Next Steps)

1. **Live Production Region Mismatch (`iad1` ↔ `ap-northeast-1`)**: Largest live TTFB driver (`1.50 s–2.43 s` vs `0.34 ms–1.30 ms` SQL). Fixing Vercel region to `hnd1` or `sin1` requires owner approval.
2. **Unused JavaScript (`110 KiB` mobile) & TBT (`217 ms`)**: Dynamic-import heavy client-only widgets (modals, emoji/editor extras, animation helpers) outside the initial homepage critical path.
3. **Production CDN Caching Verification**: Confirm `x-vercel-cache: HIT` after deploying `next@16.5.3` + wired `revalidateTag(tag, "max")`.
4. **Live-Image LCP Testing**: Local lab uses dummy DB (empty hero images); re-run Lighthouse against Vercel Preview with real Supabase articles & hero photography.
5. **`AuthModal.tsx` Logo**: `/login` still transfers `205,716 B` of images because `AuthModal` references `/yuvakshar_logo_official.png`.
6. **Legacy JavaScript (`14 KiB`)**: Review `browserslist` target after confirming audience browser floor.
