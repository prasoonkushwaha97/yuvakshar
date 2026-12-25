# YUVAKSHAR — Deployment Readiness Checklist

## Classification: **NOT READY** (Pending Production DB Migration & Owner-Approved Release)

> Local code on `fix/production-readiness` is hardened and passes static verification, **but the live production environment (`https://www.yuvakshar.tech` + Supabase `fbvffiotmlxypxmtlrsz`) currently remains on commit `80e9d96` with critical open storage/RLS vulnerabilities.** Production cannot be classified `READY` until approved migrations and deployment complete and are verified end-to-end.

## Release Gates

| Gate | Status | Notes |
| --- | :---: | --- |
| TypeScript (`npx tsc --noEmit`) | PASS | `0` errors |
| ESLint (`npx eslint src/`) | PASS | `0` errors (`697` warnings triaged in `ESLINT_WARNING_AUDIT.md`; 3 correctness fixes applied) |
| Security & RBAC Unit Tests (`tests/security.test.mjs`) | PASS | `12/12` passing |
| Next.js Production Build (`npm run build`) | PASS | `FINAL_BUILD_EXIT=0` (42/42 static pages, `/` ISR `1m`) |
| Isolated Postgres 17 Migration & Rollback Tests | PASS | `048`→`049`→`050`, idempotency, abort guard, RLS, & rollbacks verified (`username` & `GRANT` bugs fixed!) |
| Isolated PostgREST + `supabase-js` HTTP E2E | PASS | `14/14` passing |
| Local Chrome 158 Lighthouse & 8-Viewport Responsive | PASS (Lab) | Mobile `94` / Desktop `100` Perf, `96` A11y, `100` SEO, `24/24` zero overflow (dummy DB caveat) |
| Pre-migration Manual Supabase Backup (`pg_dump` + Storage) | **APPROVAL_REQUIRED** | **Free plan (`tier_free`) has NO self-service daily backups or PITR** |
| Migration `048` (RLS, Storage, Functions, `046`/`047`) | **APPROVAL_REQUIRED** | Fixes critical live `yuvakshar-media`, `profiles`, `site_settings`, `handle_new_user` issues |
| Migration `049` (`published_at`, `banner_gallery`, RPCs) | **APPROVAL_REQUIRED** | Reconciles app schema references + explicit `GRANT`s |
| Migration `050` (Performance Indexes) | **APPROVAL_REQUIRED** | Adds hot-path composite & FK indexes |
| Apex Domain SSL (`https://yuvakshar.tech`) | **OWNER ACTION** | Delete conflicting `AAAA 2400:6180:0:d0::e08:a001` at Orderbox DNS (`APEX_SSL_REMEDIATION.md`) |
| Supabase Auth Leaked Password Protection | **OWNER ACTION** | Toggle on in Supabase Auth Dashboard |
| `NEXT_PUBLIC_SITE_URL` env var in Vercel | **OWNER ACTION** | Add `https://www.yuvakshar.tech` (code defaults safely) |
| GitHub Push (`fix/production-readiness`) & PR | **APPROVAL_REQUIRED** | Local commits ready; nothing pushed |
| Vercel Preview & Production Deployment | **APPROVAL_REQUIRED** | Do not merge stale PR #1 directly |
| Live-Data Lighthouse & Real Google OAuth QA | PENDING | Run against deployed Vercel Preview URL |
| Optional Repo Bloat Cleanup (315 MB Windows binaries) | **APPROVAL_REQUIRED** | See `CLEANUP_PROPOSAL.md` |

## Required Owner Approvals

1. Approve applying migrations `048`, `049`, `050` (after taking a verified backup).
2. Confirm whether `Editor` role should keep direct publish/archive rights or stay `Admin`/`Founder`-only (current hardened code requires `Admin`/`Founder`).
3. Approve pushing `fix/production-readiness` to GitHub and deploying Vercel Preview → Production.
4. Confirm whether to cleanly re-integrate `@vercel/speed-insights` (replacing stale PR #1) in a separate small PR.
5. Confirm whether to remove tracked Windows binaries (`node-v24.0.0-win-x64`, `portable_node`, ~315 MB) and unused dependencies (`puppeteer`, `pg-query-emscripten`, `pgsql-parser`, `ts-morph`) in a separate cleanup PR (without rewriting Git history).
