# YUVAKSHAR — Deployment Readiness Checklist

## Classification: **NOT READY** (Pending Production DB Migration & Owner-Approved Release)

> Local code on `fix/production-readiness` is hardened and passes static verification, **but the live production environment (`https://www.yuvakshar.tech` + Supabase `fbvffiotmlxypxmtlrsz`) currently remains on commit `80e9d96` with critical open storage/RLS vulnerabilities.** Production cannot be classified `READY` until approved migrations and deployment complete and are verified end-to-end.

## Release Gates

| Gate | Status | Notes |
| --- | :---: | --- |
| TypeScript (`npx tsc --noEmit`) | PASS | `TSC_EXIT=0` |
| ESLint (`npx eslint src/`) | PASS | `0` errors, `696` warnings (down from `11` errors, `787` warnings) |
| Security & RBAC Unit Tests (`tests/security.test.mjs`) | PASS | `12/12` passing |
| Next.js Production Build (`npm run build`) | VERIFYING | See `FUNCTIONAL_TEST_REPORT.md` / `FINAL_REPORT.md` for final result |
| Pre-migration Supabase Backup / Snapshot | **APPROVAL_REQUIRED** | Owner must confirm backup/PITR before running `048`–`050` |
| Migration `048` (RLS, Storage, Functions, `046`/`047`) | **APPROVAL_REQUIRED** | Fixes critical live `yuvakshar-media`, `profiles`, `site_settings`, `handle_new_user` issues |
| Migration `049` (`published_at`, `banner_gallery`, RPCs) | **APPROVAL_REQUIRED** | Reconciles app schema references |
| Migration `050` (Performance Indexes) | **APPROVAL_REQUIRED** | Adds hot-path composite & FK indexes |
| Apex Domain SSL (`https://yuvakshar.tech`) | **OWNER ACTION** | Live curl returned `SSL SAN mismatch` (`HTTP 000`) |
| Supabase Auth Leaked Password Protection | **OWNER ACTION** | Toggle on in Supabase Auth Dashboard |
| `NEXT_PUBLIC_SITE_URL` env var in Vercel | **OWNER ACTION** | Add `https://www.yuvakshar.tech` (code defaults safely) |
| GitHub Push (`fix/production-readiness`) & PR | **APPROVAL_REQUIRED** | Local only until approved |
| Vercel Preview & Production Deployment | **APPROVAL_REQUIRED** | Do not merge stale PR #1 directly |
| Post-deploy Lighthouse & Real-Device Mobile QA | PENDING | Run against live Preview/Prod URL |
| Optional Repo Bloat Cleanup (315 MB Windows binaries) | **APPROVAL_REQUIRED** | Separate PR recommended after release stabilization |

## Required Owner Approvals

1. Approve applying migrations `048`, `049`, `050` (after taking a verified backup).
2. Confirm whether `Editor` role should keep direct publish/archive rights or stay `Admin`/`Founder`-only (current hardened code requires `Admin`/`Founder`).
3. Approve pushing `fix/production-readiness` to GitHub and deploying Vercel Preview → Production.
4. Confirm whether to cleanly re-integrate `@vercel/speed-insights` (replacing stale PR #1) in a separate small PR.
5. Confirm whether to remove tracked Windows binaries (`node-v24.0.0-win-x64`, `portable_node`, ~315 MB) and unused dependencies (`puppeteer`, `pg-query-emscripten`, `pgsql-parser`, `ts-morph`) in a separate cleanup PR (without rewriting Git history).
