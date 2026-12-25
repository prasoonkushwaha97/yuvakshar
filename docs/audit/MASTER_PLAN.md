# YUVAKSHAR — Master Engineering & Stabilization Plan

- **Project**: Yuvakshar (`https://www.yuvakshar.tech`)
- **Repository**: `prasoonkushwaha97/yuvakshar`
- **Baseline Commit**: `80e9d961ed397574acc5e323bca7c0ad8bc10e37` (`main` and `development`)
- **Working Branch**: `fix/production-readiness` (local only; nothing pushed)
- **Supabase Project ID**: `fbvffiotmlxypxmtlrsz` (`ap-northeast-1`, Postgres 17.6.1.127, `ACTIVE_HEALTHY`)
- **Vercel Project**: `yuvakshar` (`prj_wfJg2X9cBdzNqS8u5TkIvNXAdCob`, Node `24.x`)
- **Audit Date**: 2026-12-22

## Historical Audit Reconciliation Note

No existing `docs/audit/` directory or historical C1–C6 / H1–H8 / M1–M6 / L1–L4 report was present anywhere in the repository (`main`, `development`, or other branches). Only the following historical references appear in the directive:
- **H8**: Homepage speed and performance optimization.
- **Migrations 046 & 047**: Notifications redesign (`046_redesign_notifications_table.sql`) and editorial picks (`047_editorial_picks.sql`) — neither applied/recorded in production.
- **Duplicate migration prefix `038`**: `20260710000000_038_articles_bucket.sql` and `20260710111500_038_add_seo_fields_to_articles.sql`.
- **PR #1**: Stale Speed Insights PR (`vercel/install-and-configure-vercel-s-t09nbi`, commit `96b92f4`).
- **Repository bloat**: Tracked Windows Node binaries (`node-v24.0.0-win-x64` = 210 MB, `portable_node` = 105 MB).

Historical IDs not present in the repo (`C1–C6`, `H1–H7`, `M1–M6`, `L1–L4`) are **NOT fabricated**; newly verified findings are tracked with explicit IDs (`SEC-*`, `DB-*`, `PERF-*`, `SEO-*`, `A11Y-*`, `FUNC-*`, `OPS-*`).

## Phase Execution Summary

| Phase | Scope | Strategy |
| --- | --- | --- |
| 01 | State & Audit Reconciliation | Completed read-only inspection of Git, GitHub, Supabase, Vercel, live prod curl, and full codebase |
| 02 | Critical Security Remediation | Hardened Server Actions, RBAC, storage/path handling, XSS/JSON-LD, headers, API diagnostics, redirects |
| 03 | Database Stabilization | Prepared idempotent migrations `048`–`050` and rollbacks; NOT applied to production |
| 04 | Auth & RBAC | Consolidated onto canonical active `profiles.role` (`Founder > Admin > Editor > Member > Subscriber`) |
| 05 | Speed & Performance (H8) | Converted homepage to ISR Server Component, variable Devanagari fonts, cookieless cached reads, lazy modals/emoji |
| 06 | Editorial Workflow | Fixed status/transition guards, metadata saving on create, fake `lastSaved`, draft leak removal |
| 07 | Admin Panel | Parallelized dashboard fetches, fixed broken links/redirects/JSON corruption, RBAC on mutations |
| 08 | User Profiles | Hardened profile updates, verified public-only article display, removed PII console logs |
| 09 | Chaupal / Community | **DEFERRED** — preserved UI; applied shared auth, IDOR, mass-assignment, URL, and `is_verified` crash fixes |
| 10 | Global Search | Fixed `is_verified`→`verified`, Devanagari NFC, PostgREST sanitization, public-only filters, `Promise.all` |
| 11 | Magazine System | **DEFERRED** — preserved reader UI; fixed protocol check, title column, status filtering, and missing-asset docs |
| 12 | Mobile & Responsive | Verified hero/search/comment touch-target and overflow fixes; live viewport matrix documented as pending post-deploy |
| 13 | Technical SEO | Canonical `https://www.yuvakshar.tech`, dynamic `sitemap.xml`, `news-sitemap.xml`, `robots.ts`, JSON-LD |
| 14 | Accessibility | Real `<h1>` on homepage hero, `alt` attributes, `prefers-reduced-motion`, touch/focus controls |
| 15 | Code Quality & Cleanup | Eliminated all 11 ESLint errors; documented 315 MB tracked binaries & unused deps for owner approval |
| 16 | Automated Tests & CI | Added `tests/security.test.mjs` (12 passing unit tests) and read-only `.github/workflows/ci.yml` |
| 17 | Monitoring & Observability | Documented Vercel runtime error (`/community`), diagnostics gate, and clean PR #1 re-integration plan |
| 18 | Backup & Disaster Recovery | Documented in `ROLLBACK_PLAN.md` and `DEPLOYMENT_READINESS.md` |
| 19 | Final Independent Audit | Consolidated in `FINAL_REPORT.md` |

## Strict Authorization Boundaries

No GitHub pushes, force pushes, history rewrites, production deployments, production Supabase migrations/writes, binary deletions, paid services, or external account modifications were performed.
