# YUVAKSHAR — Production Readiness Classification

**Date**: 2026-12-25  
**Branch**: `fix/production-readiness` (local only — nothing pushed, no PR, no prod deploy, no prod DB changes)  
**Overall Classification**: **`NOT READY`** *(code is locally verified and build-clean, but critical production DB migrations, manual backup, region alignment, and apex SSL remediation remain pending owner approval & execution)*

---

## 1. Status Legend

- **Implemented locally** — Code/SQL written on local branch `fix/production-readiness`.
- **Verified locally** — Backed by passing build/lint/typecheck/unit/Docker Postgres 17/Lighthouse checks.
- **Verified in staging** — Exercised on a live preview/staging environment with real auth & data.
- **Pending production migration** — Verified SQL awaits owner-approved execution on `fbvffiotmlxypxmtlrsz`.
- **Pending deployment** — Local commits await push & Vercel Preview/Production release.
- **Blocked** — Cannot proceed without external fix or owner credentials/access.
- **Requires approval** — Strictly gated behind explicit owner sign-off.

---

## 2. Readiness Scorecard

| Area | Classification | Evidence / Key Detail |
| :--- | :--- | :--- |
| TypeScript & ESLint (`src/`) | **Verified locally** | `npx tsc --noEmit` = `0` errors; `npx eslint src/ --quiet` = `0` errors |
| Production Build (`next@16.5.3`) | **Verified locally** | Turbopack build `EXIT 0`, `42/42` static pages |
| Security Unit & Cache Tests | **Verified locally** | `tests/security.test.mjs`: `16/16 PASS` (incl. rate limiter, IP parser, Published-only guard, mutation invalidation) |
| HTTP Security & Asset Cache Headers | **Verified locally** | `X-Powered-By` stripped, HSTS/COOP/`X-Permitted-Cross-Domain-Policies`/`CSP-Report-Only`/immutable WebP verified on `next start` |
| Lighthouse Lab Benchmarks (`/`) | **Verified locally** | Mobile median **`96`** (`1,071 ms` FCP/LCP, `0` CLS, `1.01 MB`); Desktop median **`100`** (`305 ms` FCP/LCP, `0` CLS); `/category/itihas` **`98`** |
| Real-User Field CWV (CrUX / INP) | **Blocked / Pending** | Speed Insights not yet merged on `main` |
| Migrations `048 → 049 → 050 → 051` + Rollbacks | **Verified locally** / **Pending production migration** | Passed Docker Postgres 17 (apply, idempotency, negative abort guard, RLS, `get_public_category_counts()`, reverse rollbacks preserving data) + PostgREST `14/14` (`f21a172`) |
| Manual Supabase Backup (`pg_dump` + Storage) | **Requires approval** | Free plan (`tier_free`, 0 branches) has NO self-service backups or PITR |
| Vercel Region Alignment (`iad1` → `hnd1` / `sin1`) | **Requires approval** | Fixes cross-Pacific RTT driving `1.50 s–2.43 s` live TTFB |
| Apex Domain SSL (`yuvakshar.tech`) | **Blocked / Requires approval** | Remove conflicting `AAAA 2400:6180:0:d0::e08:a001` at Orderbox DNS per `APEX_SSL_REMEDIATION.md` |
| `@tiptap/*` / `prosemirror-view` & CLI dep cleanup | **Pending / Requires approval** | Upgrade Tiptap with full editor QA; move `shadcn`/`puppeteer` out of `dependencies` per `CLEANUP_PROPOSAL.md` |
| Live Authenticated E2E (Google OAuth, Email Auth, Admin UI, Uploads) | **Verified in staging: NO** | Must run on Vercel Preview / staging with dedicated synthetic test accounts |
| Chaupal (Phase 09) & Magazine (Phase 11) | **Deferred (Preserved)** | Only shared security/auth/cache compatibility fixes applied; direct publish/archive restricted to `Admin`/`Founder` |

---

## 3. Ordered Owner-Approval Rollout Sequence

1. **Take manual Supabase backup**: Run full `pg_dump` (schema + data) + record Storage object listing for `fbvffiotmlxypxmtlrsz`.
2. **Apply production DB migrations** (`048 → 049 → 050 → 051`) during low-traffic window; verify Supabase Security & Performance Advisors and confirm `Founder` account access.
3. **Fix apex DNS**: Delete `AAAA 2400:6180:0:d0::e08:a001` for `yuvakshar.tech` at Orderbox; confirm Vercel SSL cert issues for apex before HSTS preload submission.
4. **Update Vercel Function Region**: Set `hnd1` (Tokyo) or `sin1` (Singapore) in Vercel settings or `vercel.json`.
5. **Enable Supabase Auth Leaked Password Protection** & enroll `Founder`/`Admin` in TOTP MFA (`aal2`).
6. **Push `fix/production-readiness` & deploy Vercel Preview**: Execute live Google OAuth, email/password, password recovery, Admin/Editorial workflow, draft-isolation, avatar upload, CSP violation review, and live-data Lighthouse QA.
7. **Promote Preview to Production** and re-measure live 3-run median TTFB and `x-vercel-cache: HIT` rates across all 8 public/protected routes.
8. **Post-launch follow-ups**: Upgrade `@tiptap/*` ≥ `3.30.5` with full editor QA, move CLI tools to `devDependencies`, switch `getCachedPublicCategories()` to `get_public_category_counts()` RPC, and address `/login` A11y (`81`) & `AuthModal` PNG.

---

## 4. Index of Phase Deliverables (`docs/audit/`)

1. [`PERFORMANCE_BASELINE.md`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/PERFORMANCE_BASELINE.md)
2. [`PERFORMANCE_OPTIMIZATION.md`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/PERFORMANCE_OPTIMIZATION.md)
3. [`SECURITY_HARDENING.md`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/SECURITY_HARDENING.md)
4. [`DATABASE_PERFORMANCE.md`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/DATABASE_PERFORMANCE.md)
5. [`CACHE_STRATEGY.md`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/CACHE_STRATEGY.md)
6. [`SECURITY_VERIFICATION.md`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/SECURITY_VERIFICATION.md)
7. [`LIGHTHOUSE_REPORT.md`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/LIGHTHOUSE_REPORT.md)
8. [`REMAINING_RISKS.md`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/REMAINING_RISKS.md)
9. [`PRODUCTION_READINESS.md`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/PRODUCTION_READINESS.md)
