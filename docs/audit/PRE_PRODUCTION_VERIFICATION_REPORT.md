# YUVAKSHAR — Pre-Production Verification Report

- **Date**: 2026-12-25 (UTC)
- **Branch**: `fix/production-readiness` (local only; nothing pushed, no PR opened, no prod deploy)
- **Checkpoint Commit #1**: `670a3c9` (`127 files changed, +7,595 / -4,455` off baseline `80e9d96`)
- **Pre-Production Verdict**: **`NOT READY` for live traffic until owner-approved backup → migrations `048`/`049`/`050` → DNS/SSL fix → Vercel Preview/Prod release & real-OAuth QA**

---

## Summary of All 14 Verification Items

| # | Requirement | Status | Evidence / Outcome |
| --- | --- | :---: | --- |
| 1 | Preserve all changes on `fix/production-readiness` | **VERIFIED** | `main` untouched at `80e9d96`; all work on `fix/production-readiness` |
| 2 | Secret scan & local Git commit | **VERIFIED** | Zero secrets in diff/untracked (only `ci-dummy-service-role-key` in CI); committed as `670a3c9` (+ follow-up commit for migration & hook fixes) |
| 3 | Supabase backup, PITR & restore inspection (read-only) | **VERIFIED** | Org `jkjffedkvinefeylzwmi` is on **`plan: "free"` (`tier_free`)**, 0 branches (`[]`). **No self-service automated daily backups or PITR** on Free tier (internal `wal_level=logical`, `archive_mode=on`, `archived_count=2676`, `failed_count=0`, last archive `2026-12-24 18:59:51 UTC` is internal infra only). **Manual `pg_dump` + storage export is MANDATORY before running migrations.** |
| 4 | Review migrations `048`, `049`, `050` + rollbacks | **VERIFIED (3 real bugs fixed!)** | Found & fixed: (1) **`handle_new_user()` omitted `NOT NULL profiles.username`** — would have broken ALL new signups! (2) **20 missing `DROP POLICY IF EXISTS`** statements broke `048` idempotency. (3) **Missing explicit least-privilege `GRANT`s** on recreated `notifications` (`048`) and new `banner_gallery` (`049`). Also tightened `avatars` `INSERT` strictly to `<uid>/` folder (verified all 8 live objects match!). |
| 5 | Test migrations in isolated non-prod DB (synthetic data) | **VERIFIED** | Tested in ephemeral **Docker `postgres:17-alpine`** matching prod Postgres `17.6`: pre-migration exploits reproduced → `048`→`049`→`050` applied → re-run idempotency passed → negative abort guard passed on non-empty old `notifications` → all RLS/trigger/signup/RPC assertions passed → reverse rollbacks `050`→`049`→`048` passed with all data preserved (`profiles=8, articles=2, settings=2, storage_objects=4`). |
| 6 | Keep direct publish/archive restricted to Admin & Founder | **VERIFIED (1 gap fixed!)** | `articleActions.ts` & `articleWorkflowActions.ts` already restricted `Published`/`Archived` to `admin`/`founder`; **`workflowActions.ts` (`moveArticleStatus`) missed `Archived`** — patched to strictly block Editors from publishing, scheduling, or archiving! |
| 7 | DB-connected functional & E2E testing (isolated env) | **VERIFIED** | Real **Docker Postgres 17 + PostgREST + HS256 JWT + `@supabase/supabase-js`**: **`14/14 PASSED`** (see matrix below). |
| 8 | Functional checklist (auth, admin, editorial, draft, profile, search, homepage, mobile, notifications) | **PARTIALLY_VERIFIED** | See exact matrix below — real **Google OAuth** & **GoTrue email/password UI sign-in** cannot be tested without staging OAuth/Auth credentials (not fabricated). |
| 9 | Audit remaining 696 ESLint warnings | **VERIFIED** | Triaged all **697** warnings (`409 any`, `250 unused`, `24 exhaustive-deps`, `14 no-img-element`, `0 alt-text`). Fixed 3 correctness/race warnings (`HeroSliderClient.tsx`, `contact/page.tsx`, `search/page.tsx` + `react-hooks/refs` fix). Full triage in [ESLINT_WARNING_AUDIT.md](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/ESLINT_WARNING_AUDIT.md). |
| 10 | Actual Lighthouse performance testing | **VERIFIED (Local Lab)** | Ran **Google Chrome 158 + Lighthouse** against local `next start` (`/`): **Mobile: Perf `94`, A11y `96`, Best Practices `96`, SEO `100`, LCP `2,045ms`, CLS `0.0016`, TBT `215ms`**; **Desktop: Perf `100`, A11y `96`, Best Practices `96`, SEO `100`, LCP `529ms`, CLS `0.0004`, TBT `0ms`**. |
| 11 | Apex domain SSL (`yuvakshar.tech`) inspection & plan | **VERIFIED** | Root cause proven via Vercel MCP + `dig` + `openssl`: **conflicting non-Vercel `AAAA 2400:6180:0:d0::e08:a001`** at Orderbox DNS caused `misconfigured: true` and zero cert issuance for apex (`list_certs` covers only `www.yuvakshar.tech`). Exact fix in [APEX_SSL_REMEDIATION.md](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/APEX_SSL_REMEDIATION.md). |
| 12 | Separate cleanup proposal (315 MB binaries, unused deps, Speed Insights) | **VERIFIED** | Written in [CLEANUP_PROPOSAL.md](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/CLEANUP_PROPOSAL.md) (nothing deleted; PR #1 NOT merged). |
| 13 | Keep Chaupal & Magazine deferred | **VERIFIED** | Zero feature redesigns; only shared auth/security/compat fixes retained. |
| 14 | Final pre-production report + handover updated | **VERIFIED** | This report + updated `SESSION_HANDOVER.md`, `PROJECT_STATUS.md`, `DEPLOYMENT_READINESS.md`. |

---

## Requirement #8 — Detailed Functional Verification Matrix

| Flow | Method Used | Result | Honest Limitation |
| --- | --- | :---: | --- |
| Google authentication | Code review (`auth/callback/route.ts`, `safeForwardedOrigin`, `safeRelativeRedirect`) + Postgres `handle_new_user()` trigger test (3 synthetic signups incl. Hindi metadata, short email, duplicate username) | **PARTIALLY_VERIFIED** | Live Google OAuth consent/redirect requires Google Cloud OAuth credentials & deployed callback URL |
| Email/password authentication | Code review (`repositoryService.ts` plaintext fallback removed, `CmsContext.tsx` default `Subscriber`) + `handle_new_user()` trigger test | **PARTIALLY_VERIFIED** | Full GoTrue password hashing/confirmation email/recovery UI requires staging Supabase Auth |
| Admin access | PostgREST HTTP RBAC (`contact_messages`, `audit_logs`, `site_settings`, `notifications`, role escalation blocks) + local `next start` `/admin` `307 → /login?redirect_to=%2Fadmin` | **VERIFIED** | Full browser click-through of authenticated Admin UI requires staging session |
| Editorial workflow | `articleActions.ts`, `articleWorkflowActions.ts`, `workflowActions.ts` RBAC audit (fixed `Archived` gap) + PostgREST Draft/Published enforcement | **VERIFIED** | Direct publish/archive strictly `Admin`/`Founder` only |
| Article creation & publication | PostgREST HTTP `POST /articles`: Subscriber Draft allowed (`201`), Subscriber Published rejected (`4xx`), atomic counter RPCs verified | **VERIFIED** | Browser Tiptap rich-text UI mutation test pending staging auth |
| Draft protection | PostgREST HTTP `GET /articles` & `or=(status.eq.Draft,status.eq.Published)` injection attempt: `anon` & `Subscriber` get `0` Drafts; `Editor` sees Drafts | **VERIFIED** | — |
| Profile editing | PostgREST HTTP `PATCH /profiles`: Subscriber bio update allowed (`200`), `role='Founder'` rejected (`4xx`), `verified=true` rejected (`4xx`), foreign `avatars/<uid>/` upload rejected, own `avatars/<uid>/` allowed | **VERIFIED** | Live avatar Storage API upload pending staging auth |
| Search | PostgREST Devanagari `ilike` + OR injection test + `search/page.tsx` async cancel/ref fix + `tests/security.test.mjs` (`12/12`) + Playwright `/search?q=hindi` across viewports | **VERIFIED** | Live 105-article search relevance tuning post-deploy |
| Homepage rendering | `next build` (`/` ISR `1m`) + Chrome Lighthouse (Mobile `94`, Desktop `100`, `hasH1: true`, `CLS ≤ 0.0016`) + security headers verified | **VERIFIED (Lab)** | Dummy empty DB (`0` articles) used locally; live-image LCP must be re-measured on Vercel Preview |
| Mobile responsiveness | Playwright headless Chrome across **all 8 widths (`320`, `360`, `390`, `430`, `768`, `1024`, `1440`, `1920`)**: **24/24 route×viewport checks had `0px` horizontal overflow, `0` broken images, `0` page errors** | **VERIFIED (Lab)** | Re-verify with live hero/card images & deferred `/magazine`/`/community` empty-state `<h1>` noted |
| Notification functionality | PostgREST HTTP: `anon`/`Editor` `INSERT` rejected (`4xx`); `service_role` `INSERT` `201`; `Editor` `SELECT` + `PATCH is_read=true` `200`, `DELETE` blocked (`0` rows); `Founder` `DELETE` `1` row; abort guard tested on non-empty old schema | **VERIFIED** | Live `/admin/notifications` browser UI test pending staging auth |

---

## Lighthouse Results (Google Chrome `158.0.8127.36`, Local Lab Build)

| Metric | Mobile | Desktop | Notes |
| --- | :---: | :---: | --- |
| Performance | **94** | **100** | Exceeds targets (`90+` Mob, `95+` Desk) in lab |
| Accessibility | **96** | **96** | Exceeds `95+` target; `color-contrast` flagged for follow-up |
| Best Practices | **96** | **96** | `errors-in-console` expected from dummy `ci-example.supabase.co` |
| SEO | **100** | **100** | Exceeds `95+` target |
| FCP / LCP | `2,045 ms` / `2,045 ms` | `529 ms` / `529 ms` | Re-measure on Vercel Preview with live images |
| TBT | `215 ms` | `0 ms` | — |
| CLS | `0.0016` | `0.0004` | Well below `0.1` target |
| TTFB | `26 ms` | `10 ms` | Local ISR `HIT` |
| Transfer weight | `1.50 MB` | `1.58 MB` | Lab opportunities: render-blocking CSS, `107 KiB` unused JS, `180 KiB` image delivery |

> **Caveat**: These are **local laboratory scores** against a dummy Supabase URL (so live article images and live DB HTML weight are absent, and console shows expected failed fetches to `ci-example.supabase.co`). Real-user field Core Web Vitals (CrUX / Speed Insights) and live-data Lighthouse scores must be captured on Vercel Preview before promoting to production.

---

## Re-Verification After Final Code Fixes (`048`, `049`, `workflowActions`, `HeroSliderClient`, `contact`, `search`)
- `npx tsc --noEmit`: **`0` errors**
- `npx eslint` on edited files: **`0` errors** (`11` warnings)
- `node --experimental-strip-types --test tests/security.test.mjs`: **`12/12` passed**
- `npm run build` (Next.js `16.2.6` Turbopack): **`FINAL_BUILD_EXIT=0`** (42/42 static pages)
- Isolated Postgres 17 migrations + idempotency + negative guard + RLS + rollback: **`ALL_MIGRATION_AND_RLS_ASSERTIONS_PASSED`**
- Isolated PostgREST + `@supabase/supabase-js` HTTP E2E: **`14/14 PASSED`**

---

## Remaining Blockers & Owner Approvals Required

### Critical Live Blockers (Still Open in Production `80e9d96`)
1. `yuvakshar-media` bucket permits `{public}` unauthenticated writes/deletes.
2. `public.profiles` permits authenticated users to update `role`, `status`, `verified`.
3. `public.site_settings` has `USING (true)` policies exposing private rows.
4. `public.handle_new_user()` fails on `NOT NULL username` & tries `'Super Admin'` for first user.
5. Live `/community` throws `profiles_1.is_verified does not exist`; `/api/diagnostics` returns `200`.
6. Apex `https://yuvakshar.tech/` fails TLS (`curl 60`) due to conflicting `AAAA` record.
7. Supabase **Free tier has no self-service automated backups or PITR**.

### Explicit Owner Approvals Needed (In Execution Order)
1. **Manual Backup First**: Take and verify a manual `pg_dump` (schema + data) + critical Storage bucket export before any production migration.
2. **Database Migrations**: Approve executing updated `048` → `049` → `050` against production `fbvffiotmlxypxmtlrsz`.
3. **DNS/SSL Remediation**: Delete `AAAA 2400:6180:0:d0::e08:a001` at Orderbox DNS per [APEX_SSL_REMEDIATION.md](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/APEX_SSL_REMEDIATION.md).
4. **Supabase Auth Setting**: Enable Leaked Password Protection in Dashboard (and consider upgrading plan if self-service PITR/daily backups are desired).
5. **Release Authorization**: Approve pushing `fix/production-readiness`, opening PR (confirm CI green), adding `NEXT_PUBLIC_SITE_URL=https://www.yuvakshar.tech` in Vercel, deploying **Vercel Preview**, running live OAuth + live Lighthouse + visual QA, then promoting to Production.
6. **Optional Separate Cleanup PR**: Approve [CLEANUP_PROPOSAL.md](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/CLEANUP_PROPOSAL.md) (315 MB Windows binaries, 4 unused deps, clean Speed Insights replacing PR #1).
