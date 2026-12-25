# YUVAKSHAR — Lighthouse Laboratory Report

**Tooling**: Lighthouse CLI (`/tmp/lh`, removed after run) + Headless Google Chrome `158.0.8127.36`  
**Server**: Direct `node node_modules/next/dist/bin/next start -p 3139` (`next@16.5.3` Turbopack, zero stale processes)  
**Data Mode**: **Synthetic laboratory runs only** against dummy Supabase env (`https://ci-example.supabase.co`). Real-user **CrUX / Speed Insights field data is NOT available**.

> [!NOTE]
> An earlier intermediate run collided with orphaned `next-server` child processes from an `npx` wrapper, serving a stale `Footer` (`yuvakshar_logo_official.png`). All orphaned processes were killed, the script was updated to spawn Next's binary directly on fresh ports `3139`/`9239`, and all numbers below are from the clean verified final run (`lh_after_results.json`).

---

## 1. Homepage (`/`) — 3-Run Median Scores & Core Web Vitals

### Mobile (Simulated Slow 4G / 4× CPU)
- **Individual Runs `(Perf, FCP, LCP, TBT, CLS, Bytes, ImgBytes)`**:
  - Run 1: `(96, 1075 ms, 1075 ms, 217 ms, 0, 1,008,600 B, 17,818 B)`
  - Run 2: `(96, 1069 ms, 1069 ms, 217 ms, 0, 1,008,604 B, 17,818 B)`
  - Run 3: `(97, 1071 ms, 1071 ms, 199 ms, 0, 1,008,642 B, 17,818 B)`

| Metric | Baseline `f21a172` | Final 3-Run Median | Target | Status |
| :--- | ---: | ---: | :---: | :---: |
| Performance | 94 | **96** | 95+ | ✅ Met (lab) |
| Accessibility | 96 | **96** | 95+ | ✅ Met (lab) |
| Best Practices | 96 | **96** | — | — |
| SEO | 100 | **100** | 100 | ✅ Met (lab) |
| FCP | 2,045 ms | **1,071 ms** | < 1,500 ms | ✅ Met (lab) |
| LCP | 2,045 ms | **1,071 ms** | < 2,000 ms | ✅ Met (lab) |
| TBT | 215 ms | **217 ms** | — | ⚠️ Monitor |
| CLS | 0.0016 | **0** | < 0.1 | ✅ Met (lab) |
| Speed Index | — | **1,071 ms** | — | — |
| Server TTFB (local) | 26 ms | **6 ms** | < 500 ms | Local only |
| Interactive | 9,300 ms | **8,319 ms** | — | ⚠️ JS bundle |
| Total Bytes / Requests | 1,495,874 B | **1,008,604 B / 108 req** | — | `-32.6%` |
| Fonts / Images / JS / CSS | — | `306.8 KB` / `17.8 KB` / `556.1 KB` / `43.9 KB` | — | WebP logo verified |

### Desktop (1350×940, 1× CPU, 40 ms RTT)
- **Individual Runs**: `(100, 305 ms, 305 ms, 0, 0)`, `(100, 306 ms, 306 ms, 0, 0)`, `(100, 296 ms, 296 ms, 0, 0)`

| Metric | Baseline `f21a172` | Final 3-Run Median | Target | Status |
| :--- | ---: | ---: | :---: | :---: |
| Performance | 100 | **100** | 98+ | ✅ Met (lab) |
| Accessibility | 96 | **96** | 95+ | ✅ Met (lab) |
| Best Practices | 96 | **96** | — | — |
| SEO | 100 | **100** | 100 | ✅ Met (lab) |
| FCP / LCP / Speed Index | 529 ms | **305 ms** | < 1,500 / < 2,000 ms | ✅ Met (lab) |
| TBT / CLS | 0 ms / 0.0004 | **0 ms / 0** | < 0.1 | ✅ Met (lab) |
| Total Bytes / Images | 1,577,359 B | **1,088,797 B / 17,818 B** | — | `-31.0%` |

---

## 2. Secondary Routes (Mobile, 1 Run Each)

| Route | Perf | A11y | BP | SEO | FCP | LCP | TBT | CLS | Total Bytes | Img Bytes | Notes |
| :--- | :---: | :---: | :---: | :---: | ---: | ---: | ---: | ---: | ---: | ---: | :--- |
| `/category/itihas` | **98** | **96** | **96** | **100** | 1,115 ms | 1,115 ms | 175 ms | **0** | 967,286 B | **17,818 B** | SSR `<h1>`, canonical, `BreadcrumbList` JSON-LD verified |
| `/search?q=hindi` | 71 | 94 | 96 | **100** | 1,079 ms | 8,368 ms | 245 ms | 0.0004 | 962,916 B | **17,818 B** | Dummy-DB client search fallback drives lab LCP; `heading-order` flagged |
| `/login` | 76 | 81 | 96 | 66 | 1,076 ms | 6,379 ms | 115 ms | **0** | 999,534 B | 205,716 B | `seo: 66` due to intentional `noindex`; `a11y: 81` (`button-name`, `label`, `target-size`); `AuthModal` uses PNG |

---

## 3. Remaining Mobile Audits on `/`

- `errors-in-console`: Dummy Supabase network errors in offline lab environment (re-verify on Vercel Preview).
- `color-contrast`: Minor muted text contrast flags.
- `render-blocking-insight`: `350 ms` estimated savings (down from `1,250 ms`, `-72.0%`).
- `unused-javascript`: `110 KiB` estimated savings.
- `image-delivery-insight`: `14 KiB` estimated savings (down from `180 KiB`, `-92.2%`).
- `legacy-javascript-insight`: `14 KiB` estimated savings.
- `interactive`: `8.2 s` (`max-potential-fid: 150 ms`).
