# YUVAKSHAR — Performance & Core Web Vitals Report (H8)

## Baseline vs Local Production Build Comparison

> **Measurement Caveat (Lab vs Field)**: Live production baseline was measured via `curl` against `https://www.yuvakshar.tech` (commit `80e9d96`, live Vercel + live Supabase). Post-edit measurements were collected via `curl` against a local `next start` production build (`fix/production-readiness`) using non-secret dummy Supabase credentials (`0` live article rows). **Real-user field data (CrUX / Vercel Speed Insights) and Lighthouse Mobile/Desktop scores against the deployed build with live DB data are NOT yet available** and must be verified on Vercel Preview after owner-approved deployment.

| Metric | Live Production Baseline (`80e9d96`) | Local Build (`fix/production-readiness`) | Change / Note |
| --- | --- | --- | --- |
| Homepage rendering mode | Dynamic CSR skeleton (`MISS`) | **ISR Server Component (`revalidate = 60`, `HIT`)** | Full HTML cached on CDN |
| `Cache-Control` (`/`) | `private, no-cache, no-store, max-age=0, must-revalidate` | **`s-maxage=60, stale-while-revalidate=31535940`** | Eliminates per-request origin wait |
| Homepage TTFB | **`5.35s`** (total `5.39s`) | `0.022s` (local ISR HIT; non-comparable to WAN) | Live CDN HIT target ≤ 800ms |
| Homepage HTML size | `64,047B` (empty skeleton) | `46,997B` (dummy DB, 0 articles) | Live DB HTML will include article markup |
| Font preload links | **27 preloaded `.woff2` files** | **4 preloaded font links** | **-85% preload contention** |
| `.woff2` refs in HTML | 27 | 8 | Variable fonts (`Noto Sans/Serif Devanagari`, `Inter`) |
| `<script>` tags | 38 total (23 `src`) | 34 total (22 `src`) | Lazy `AuthModalLoader` + dynamic `emoji-picker-react` |
| Homepage `<h1>` on initial HTML | `False` | `True` | Eliminates skeleton/LCP delay |
| Service Worker (`public/sw.js`) | Cached stale root HTML (`yuvakshar-v1`) | Purges `yuvakshar-v1`, stops caching root HTML | Prevents stale/broken deployments |

## Key Optimizations Implemented

1. **Server-Rendered ISR Homepage (`src/app/(public)/page.tsx`)**:
   - Converted from `"use client"` skeleton loader to Server Component with `revalidate = 60`.
   - Replaced sequential client loading with cookieless `unstable_cache` helpers in `src/lib/queries/publicContent.ts` using `src/lib/supabasePublic.ts` (zero auth cookie dependencies on public pages!).
   - Added `HeroSliderClient.tsx` with real `<h1>`, `priority` + `fetchPriority="high"` on LCP slide image, and zero `framer-motion` dependency.
2. **Font & Bundle Optimization**:
   - Switched `Noto_Sans_Devanagari`, `Noto_Serif_Devanagari`, and `Inter` in `src/app/layout.tsx` to variable fonts (fixing Turbopack duplicate query error and dropping font preloads from `27` to `4`).
   - Kept `Hind` and `Mukta` with trimmed weights and `preload: false`.
   - Lazy-loaded `AuthModal` via `AuthModalLoader.tsx` (`next/dynamic(..., { ssr: false })`).
   - Lazy-loaded `emoji-picker-react` in `src/components/shared/EmojiDropdown.tsx`.
3. **Database & Global Context De-bloating**:
   - Parallelized `src/app/layout.tsx` public config fetches with `Promise.all` over `unstable_cache`.
   - Parallelized `src/app/admin/page.tsx` and `src/lib/actions/searchActions.ts`.
   - Stripped blocking mount health checks, `HEAD /sitemap.xml`, `contact_messages`, `search_analytics`, `editorial_assignments`, full article `content` blobs, and duplicate queries from `src/store/CmsContext.tsx`.
   - Deduplicated article detail fetches via `React.cache()` in `getPublishedArticleBySlugCached`.
4. **Prepared Database Indexes (`20261222000003_050_performance_indexes_and_rls_cleanup.sql`)**:
   - Adds `idx_articles_status_created_at`, partial featured/category indexes, and 12 covering FK indexes across hot-path tables; drops 2 redundant slug indexes.

## Remaining Bottlenecks & Targets (Not Yet Measured Post-Deploy)

- **Targets**: Lighthouse Mobile `90+`, Desktop `95+`, LCP `≤ 2.5s`, TTFB `≤ 800ms`, INP `≤ 200ms`, CLS `≤ 0.1`.
- **Unverified**: Actual Lighthouse scores, Core Web Vitals field metrics (CrUX), JS bundle transfer breakdown on live CDN, and image payload sizes for live Supabase Storage assets (`images.unoptimized: true` kept intentionally until custom domain/optimizer resolution is verified).
- **Follow-Up**: Cleanly re-integrate `@vercel/speed-insights` (replacing stale PR #1) and consolidate 403 `multiple_permissive_policies` advisor lints after `048`–`050` roll out.
