# Performance Report — Yuvakshar

**Date:** 2026-12-29

## 1. Historical Laboratory Baseline (Reported from PR #75)
| Metric | Desktop | Mobile |
|---|---:|---:|
| Performance | 93 | 83 |
| Accessibility | 100 | 100 |
| Best Practices | 100 | 100 |
| SEO | 100 | 100 |
| Network Payload | 2.85 MiB | 1.85 MiB |
| Mobile LCP | — | ~4.37s |

## 2. Live HTTP TTFB & Transfer-Size Measurements (2026-12-29, 3× Runs on `https://www.yuvakshar.tech/`)
| Profile | Run 1 | Run 2 | Run 3 | Median TTFB | Compressed HTML |
|---|---:|---:|---:|---:|---:|
| Desktop (`Chrome/131`) | `0.355s` | `0.179s` | `0.189s` | **`0.189s`** | `34,592 B` |
| Mobile (`Pixel 8 / Android 14`) | `0.212s` | `0.177s` | `0.136s` | **`0.177s`** | `34,592 B` |

## 3. Verification Limitations & Preserved Optimizations
- **Fresh Lighthouse / CrUX Runs:** Not executed in this remote sandbox (no headless browser Lighthouse / real-user CrUX dataset fabricated).
- **Optimizations Preserved:**
  - Static asset `Cache-Control: public, max-age=31536000, immutable` verified in `next.config.ts`.
  - PDF worker `Cache-Control: public, max-age=604800, stale-while-revalidate=86400`.
  - PR #75 legacy raster optimization (`55` images, `159` WebP variants) and PR #60/`#62` Chaupal/Nav bundle optimizations remain intact.
  - `PublicChromeGate` prevents public header/footer/bottom-nav hydration overhead on dedicated writing routes.
- **Recommended Next Step:** Run 3× comparable Lighthouse desktop & mobile traces against `https://www.yuvakshar.tech/` from a browser environment and update the Performance Centre UI with verified median scores.
