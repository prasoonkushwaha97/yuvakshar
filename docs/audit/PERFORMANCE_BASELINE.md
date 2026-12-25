# YUVAKSHAR — Performance Baseline Report

**Captured**: 2026-12-25 (UTC)  
**Production Target**: `https://www.yuvakshar.tech` (deployed commit `80e9d961ed397574acc5e323bca7c0ad8bc10e37`, Vercel edge `cle1`, serverless functions region `iad1` US East)  
**Database**: Supabase `fbvffiotmlxypxmtlrsz` (`ap-northeast-1` Tokyo, PostgreSQL `17.6.1.127`, `ACTIVE_HEALTHY`, Free plan)  
**Local Baseline Target**: Branch `fix/production-readiness` commit `f21a172` (`next@16.2.6`, dummy DB `https://ci-example.supabase.co`, Chrome `158.0.8127.36`)

> [!IMPORTANT]
> **Lab vs. Real-User Field Data**: All Lighthouse results below are **synthetic laboratory measurements** executed in headless Chrome 158 against a local production build (`next start`) with a dummy Supabase endpoint (empty dynamic data payloads). Live HTTP timings are **3-run synthetic `curl` probes** from the remote VM (`cle1` edge PoP). Real-user **CrUX / Vercel Speed Insights field data (INP, p75 LCP, p75 TTFB)** is **not available** because `@vercel/speed-insights` is not yet merged on `main`.

---

## 1. Live Production Baseline (`https://www.yuvakshar.tech`, 3-Run Medians)

All 8 required route classes were probed 3 times consecutively without cookies (cold-ish anonymous requests):

| Route | HTTP Status | TTFB Runs (s) | Median TTFB | Median Total | Body Size | `x-vercel-cache` | Primary Note |
| :--- | :---: | :--- | ---: | ---: | ---: | :--- | :--- |
| `/` (Homepage) | `200` | `[5.42, 2.34, 2.33]` | **2,341 ms** | 2,384 ms | 64,047 B | `MISS, MISS, MISS` | Cold first hit `5.42 s`; cross-Pacific RTT to Tokyo DB |
| `/articles/digital-yug-mein-swatantra-chintan` | `200` | `[2.88, 2.43, 1.93]` | **2,429 ms** | 2,491 ms | 223,275 B | `MISS, MISS, MISS` | Uncached SSR + cross-region DB queries |
| `/category/itihas` | `200` | `[1.93, 1.53, 1.83]` | **1,829 ms** | 1,861 ms | 61,416 B | `MISS, MISS, MISS` | Old client-only CMS fetch architecture on `80e9d96` |
| `/search?q=hindi` | `200` | `[1.06, 1.50, 1.67]` | **1,498 ms** | 1,524 ms | 60,785 B | `MISS, MISS, MISS` | Dynamic search route |
| `/u/prasoonkushwaha` | `200` | `[1.59, 1.63, 1.90]` | **1,634 ms** | 1,670 ms | 58,377 B | `MISS, MISS, MISS` | Dynamic author profile |
| `/login` | `200` | `[1.45, 1.74, 2.19]` | **1,742 ms** | 1,769 ms | 52,576 B | `MISS, MISS, MISS` | Dynamic auth entry |
| `/workspace` (unauth) | `307` | `[0.13, 0.11, 0.11]` | **111 ms** | ~111 ms | 15 B | Redirect | Fast-path cookie check in `src/proxy.ts` |
| `/admin` (unauth) | `307` | `[0.11, 0.11, 0.10]` | **109 ms** | ~109 ms | 15 B | Redirect | Fast-path cookie check in `src/proxy.ts` |

### Key Live Baseline Finding
Every public HTML page returned `x-vercel-cache: MISS` on all 3 runs, and **every single anonymous HTML response exceeded the `< 500 ms` TTFB target by 3×–4.9×** — even though PostgreSQL executes the underlying queries in **`0.344 ms` to `1.305 ms`** (see Section 3).

---

## 2. Local Pre-Optimization Lighthouse Baseline (`f21a172`, `next@16.2.6`, Chrome 158)

Single baseline lab run per preset on `/` prior to the Advanced Performance & Security batch:

| Metric | Mobile (Baseline `f21a172`) | Desktop (Baseline `f21a172`) | Target |
| :--- | ---: | ---: | :---: |
| Performance Score | **94** | **100** | Mobile 95+ / Desktop 98+ |
| Accessibility Score | **96** | **96** | 95+ |
| Best Practices Score | **96** | **96** | — |
| SEO Score | **100** | **100** | 100 |
| FCP | 2,045 ms | 529 ms | < 1,500 ms |
| LCP | 2,045 ms | 529 ms | < 2,000 ms |
| TBT | 215 ms | 0 ms | — (lab proxy for INP) |
| CLS | 0.0016 | 0.0004 | < 0.1 |
| TTFB | 26 ms | 10 ms | < 500 ms |
| Time to Interactive | 9,300 ms | — | — |
| Transfer Size | 1,495,874 B | 1,577,359 B | — |

### Flagged Baseline Bottlenecks (Mobile)
1. **`render-blocking-insight` (`1,250 ms`)**: Duplicate external `@import url('https://fonts.googleapis.com/css2?...')` on line 1 of `src/app/globals.css` requesting 17 font weights alongside `next/font/google` variable fonts (`Hind`, `Mukta` also loaded unnecessarily).
2. **`image-delivery-insight` (`180 KiB`)**: `public/yuvakshar_logo_official.png` (`747×334`, `186,671 B` / `182.3 KB`) rendered directly inside the header.
3. **`mainthread-work-breakdown` (`2.2 s`) & `unused-javascript` (`107 KiB`)**: Hydration/UI libraries shipped on initial load.
4. **`legacy-javascript-insight` (`14 KiB`)** & **`errors-in-console`**: Dummy Supabase request failures during offline lab tests.
5. **`color-contrast`**: Minor contrast flags reported by Axe/Lighthouse.

---

## 3. Database Execution Baseline (Read-Only `EXPLAIN (ANALYZE, BUFFERS)`)

Measured read-only against `fbvffiotmlxypxmtlrsz` (`ap-northeast-1`):

| Query | Plan | Planning Time | Execution Time | Buffers |
| :--- | :--- | ---: | ---: | :--- |
| Homepage 60 Published articles (105 total rows) | `Seq Scan on articles` | 1.411 ms | **0.344 ms** | 25 shared hit |
| Article slug lookup | `Index Scan using idx_articles_slug` | 1.266 ms | **1.305 ms** | 2 shared hit |

### Conclusion
Database CPU/IO is **not** the cause of the `1.50 s–2.43 s` live TTFB. The two dominant live bottlenecks are:
1. **Cross-region round-trip latency** between Vercel functions in **`iad1` (US East)** and Supabase in **`ap-northeast-1` (Tokyo)**.
2. **Repeated `x-vercel-cache: MISS`** and uncached SSR / legacy client fetching on routes like `/category/[slug]`.

---

## 4. Static Brand Asset Baseline

| File | Dimensions | Size | Status |
| :--- | :--- | ---: | :--- |
| `public/yuvakshar_logo_official.png` | `747×334` | 186,671 B (`183K`) | Replaced in header by WebP; retained for OG/fallback |
| `public/yuvakshar_logo.jpg` | — | 304,587 B (`298K`) | Retained |
| `public/android-chrome-512x512.png` | `512×512` | 214,186 B (`210K`) | PWA icon |
| `public/favicon-192x192.png` | `192×192` | 32,541 B (`32K`) | PWA icon |
| `public/yuvakshar_logo_header.webp` | `286×128` | **16,592 B (`17K`)** | **New header logo (`-91.1%`)** |

---

## 5. Measurement Limitations

- Live authenticated workspace (`/workspace` editor) and admin dashboard (`/admin`) render-time timings could not be collected without owner credentials; unauthenticated probes accurately reflect the fast `307` proxy redirect (`109–111 ms`).
- No real-user INP field data exists until Speed Insights or CrUX volume is collected post-deployment.
- Warm-cache CDN hits could not be observed on production `80e9d96` because all 3 sequential runs returned `MISS`.
