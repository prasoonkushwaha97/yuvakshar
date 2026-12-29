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

## 2. Current Verification Status & Limitations
- **Fresh 3× Comparable Lighthouse / CrUX Runs:** Not executed in this remote sandbox environment (no real-user CrUX dataset or local headless Lighthouse run was fabricated).
- **Optimizations Preserved:**
  - Static asset `Cache-Control: public, max-age=31536000, immutable` verified in `next.config.ts`.
  - PDF worker `Cache-Control: public, max-age=604800, stale-while-revalidate=86400`.
  - PR #75 legacy raster optimization (`55` images, `159` WebP variants) and PR #60/`#62` Chaupal/Nav bundle optimizations remain intact.
  - `PublicChromeGate` prevents public header/footer/bottom-nav hydration overhead on dedicated writing routes.
- **Recommended Next Step:** Run 3× comparable Lighthouse desktop & mobile traces against `https://www.yuvakshar.tech/` after deployment and update Performance Centre with verified median numbers.
