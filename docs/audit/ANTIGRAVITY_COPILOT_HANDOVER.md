# YUVAKSHAR — Antigravity → GitHub Copilot Handover & Authoritative Baseline Guide

**Prepared By**: Antigravity (Remote Linux)  
**Target Audience**: GitHub Copilot (Local Windows Checkout) & Project Owner  
**Date**: 2026-12-25 (UTC)  
**Repository**: `https://github.com/prasoonkushwaha97/yuvakshar`  
**Authoritative Proposed Baseline Branch**: **`antigravity/production-readiness`** (branched from local `fix/production-readiness` at `658feff7ceb1cc7310b21cc0868f1ead28b873f7`)  
**Historical Base Commit**: `80e9d961ed397574acc5e323bca7c0ad8bc10e37` (current `origin/main` and `origin/development`)

> [!IMPORTANT]
> **Branch Naming Note**: The repository's existing remote integration branch is named **`development`** (currently at `80e9d96`), **not** `develop`. Do **not** merge into `main` or overwrite `development` without owner review and approval. This branch (`antigravity/production-readiness`) is proposed as the **authoritative development baseline** for both agents via a **draft PR** to `main`.

> [!CAUTION]
> **CRITICAL MIGRATION NUMBER COLLISION (`048–051`)**: Antigravity owns migrations **`048–051`** (security hardening, schema reconciliation, performance indexes, and RLS `initplan` + category count RPC). GitHub Copilot's local Windows checkout reportedly contains independent **magazine composer migrations numbered `048–051`**. **Do NOT apply or copy Copilot's `048–051` over Antigravity's files.** Preserve Antigravity's `048–051` intact and **renumber Copilot's magazine composer migrations to `052+`** (e.g., `20261225000001_052_...`) using canonical RBAC helpers (`public.auth_has_any_role(...)`), `SET search_path = public`, explicit `GRANT`s, `(SELECT auth.uid())`, and matching rollback scripts in `supabase/rollbacks/`.

---

## 1. Remote Branch & Open PR Snapshot (Pre-Push)

| Remote Branch | Commit SHA | Status |
| :--- | :--- | :--- |
| `main` | `80e9d961ed397574acc5e323bca7c0ad8bc10e37` | Untouched production baseline |
| `development` | `80e9d961ed397574acc5e323bca7c0ad8bc10e37` | Untouched (proposed target for approved baseline update) |
| `backup-before-supabase-ssr-fix` | `7696e1175a0574c307ef32ae118d54fa3d728a57` | Untouched |
| `migration-recovery` | `d98fdd7ac92d5f822d2467aeaaaf7673c923a9c9` | Untouched |
| `vercel/install-and-configure-vercel-s-t09nbi` | `96b92f4deb2c1343b4bf1f28541fe1894f825fff` | Open Draft PR #1: *Install and configure Vercel Speed Insights* |
| **`antigravity/production-readiness`** | *See handover commit SHA on GitHub* | **New authoritative baseline candidate (Draft PR)** |

*(Local branch `fix/production-readiness` remains preserved at `658feff7ceb1cc7310b21cc0868f1ead28b873f7`.)*

---

## 2. Commit History on `antigravity/production-readiness`

| Commit | Summary |
| :--- | :--- |
| `670a3c90d3fe35b56b79fa25245fca82943fc56f` | `chore(audit): checkpoint stabilization fixes, prepared migrations 048-050, tests, CI and audit docs` (127 files, +7,595 / -4,455) |
| `f21a172d5251dcd9e5ffdd464850257167c1d737` | `chore(verify): fix migration 048/049 idempotency, username & grants, workflow archive guard, hook deps and add pre-prod reports` (12 files, +365 / -54) |
| `658feff7ceb1cc7310b21cc0868f1ead28b873f7` | `perf(security): upgrade next@16.5.3, optimize logo/fonts/category SSR, wire cache tags, rate limit, migration 051 and audit reports` (39 files, +2,004 / -563) |
| *(this commit)* | `[ANTIGRAVITY] docs(handover): add authoritative baseline handover report for GitHub Copilot` (`Agent: Antigravity`) |

**Totals vs `80e9d96` (prior to this handover doc commit)**: `157` files changed (`50` added, `107` modified, `0` deleted), `+9,875 / -4,983`.

---

## 3. Authoritative Architectural, Security & Performance Changes

### A. Security Fixes & Hardening (Do NOT Revert)
1. **Upgraded `next` & `eslint-config-next`**: `16.2.6` → **`16.5.3`** (`package.json` + `package-lock.json`).
   - `npm audit --omit=dev`: **`75` → `71`** (`critical: 3 → 2`, `high: 63 → 60`, `moderate: 9`).
   - Removed **`next`**, **`postcss`**, **`sharp`**, and **`nanoid`** advisories (zero new advisories).
   - Remaining 2 Critical items (`cross-spawn@7.0.6`, `proxy-addr@2.0.7`) trace solely to `shadcn@4.8.2` misplaced in `dependencies` (and dev `eslint@9.39.4`).
2. **Server-side RBAC & Workflow Enforcement**:
   - Canonical role hierarchy preserved: `Founder > Admin > Editor > Member > Subscriber`.
   - Direct `Published`, `Scheduled`, and `Archived` article transitions strictly restricted to **`Admin`** and **`Founder`** across `articleActions.ts`, `articleWorkflowActions.ts`, `workflowActions.ts`, and Migration `048`.
   - Shared security helpers in [`src/lib/security/safe.ts`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/src/lib/security/safe.ts): `safeRelativeRedirect`, `safeForwardedOrigin`, `safeUrl`, `safeEmbedUrl`, `sanitizePostgrestSearch` (NFC-normalized), `isUuid`/`filterUuids`, `escapeHtml`, `safeJsonLd`, `extractStorageObjectPath`, RBAC helpers, `safeHexColor`.
   - Server Actions hardened across `src/lib/actions/*` (auth/RBAC checks, UUID validation, URL sanitization, explicit field allowlists, no hardcoded bypasses).
   - Privacy-safe notification emitter in [`src/lib/server/notificationEmitter.ts`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/src/lib/server/notificationEmitter.ts) and read-only diagnostics guard (`404` in production) in `src/app/api/diagnostics/route.ts`.
3. **Rate Limiting**:
   - Zero-dependency [`src/lib/security/rateLimitCore.ts`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/src/lib/security/rateLimitCore.ts) (`BoundedRateLimiter` with `maxKeys=5000` eviction + `extractClientIp`) and [`src/lib/security/rateLimit.ts`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/src/lib/security/rateLimit.ts).
   - Wired into `createContactMessage` (`5 req / 10 min` per IP + email).
4. **HTTP Security Headers & Error Boundaries**:
   - `next.config.ts`: `poweredByHeader: false`, `compress: true`, `Strict-Transport-Security`, `Cross-Origin-Opener-Policy: same-origin-allow-popups`, `X-Permitted-Cross-Domain-Policies: none`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`, `Content-Security-Policy-Report-Only`, and 1-year `immutable` cache headers on static assets.
   - `src/app/error.tsx`, `src/app/global-error.tsx`, `src/app/(public)/error.tsx`: log only opaque `error.digest` in production.

### B. Architecture, Caching & Performance
1. **Cookieless Public Data Layer & Caching**:
   - [`src/lib/supabasePublic.ts`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/src/lib/supabasePublic.ts) + [`src/lib/queries/publicContent.ts`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/src/lib/queries/publicContent.ts): narrow column projections (no `SELECT *`), strict `.eq("status", "Published")` / `.in("status", ["published", "Published"])` / `.eq("is_public", true)` / `.eq("is_active", true)` filters across 11 `unstable_cache` helpers + request-deduplicated `React.cache` article lookup.
   - [`src/lib/cache/revalidatePublic.ts`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/src/lib/cache/revalidatePublic.ts): Next.js 16 two-argument `revalidateTag(tag, "max")` + `revalidatePath`, wired into **all 7 mutation modules** (`articleActions`, `articleWorkflowActions`, `workflowActions`, `homepageCmsActions`, `categoryActions`, `globalSettingsActions`, `magazineActions`).
2. **SSR & SEO Upgrades**:
   - Homepage (`/`) decoupled from auth wait using cached server queries (`HeroSliderClient.tsx`, `AuthModalLoader.tsx`).
   - `/category/[slug]` converted from `"use client"` + `useCms()` to server-rendered Published-only `unstable_cache` + [`CategoryDetailClient.tsx`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/src/components/category/CategoryDetailClient.tsx) with canonical URL, `BreadcrumbList` JSON-LD, Hindi `<h1>`, and client-side `?sub=` filter (no Suspense SSR bailout; retired `"video"` alias removed).
   - Added [`src/app/news-sitemap.xml/route.ts`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/src/app/news-sitemap.xml/route.ts), hardened `sitemap.ts`, `robots.ts`, canonical URLs (`https://www.yuvakshar.tech`).
3. **Typography & Brand Asset Optimization**:
   - Removed duplicate render-blocking Google Fonts `@import` from `src/app/globals.css` and unused `Hind` / `Mukta` fonts from `src/app/layout.tsx`.
   - Added optimized `public/yuvakshar_logo_header.webp` (`286×128`, `16,592 B` vs `186,671 B` PNG, **`-91.1%`**) wired into `AppHeader.tsx` (`fetchPriority="high"`), `Footer.tsx` (default fallback with `loading="lazy"`), and `AppDrawer.tsx` (removed `priority`).
4. **CI Workflow & Tests**:
   - `.github/workflows/ci.yml`: read-only CI (dummy `https://ci-example.supabase.co` env; never modifies prod DB or deploys).
   - `tests/security.test.mjs`: `16/16` unit & static guard assertions.

---

## 4. Key Dependency Versions (`package.json`)

- `next`: `^16.5.3` (upgraded from `16.2.6`)
- `eslint-config-next`: `^16.5.3` (upgraded from `16.2.6`)
- `react` / `react-dom`: `19.2.4`
- `@supabase/supabase-js`: `^2.108.1`
- `@supabase/ssr`: `^0.12.0`
- `@tiptap/react` / extensions: `^3.27.3` *(deferred upgrade target: `>=3.30.5` with full editor QA)*

---

## 5. Authoritative Database Migrations (`048–051`) & Rollbacks

**None of these have been executed on production (`fbvffiotmlxypxmtlrsz`) yet.** All 4 are verified locally in isolated Docker `postgres:17-alpine` (apply, re-run idempotency, negative abort guard, RLS/trigger/RPC checks, and reverse rollbacks preserving synthetic rows).

| # | Migration File (Authoritative) | Rollback File | Purpose |
| :-: | :--- | :--- | :--- |
| **048** | `supabase/migrations/20261222000001_048_security_hardening_rls_and_functions.sql` | `supabase/rollbacks/20261222000001_048_rollback.sql` | Profile self-update trigger, storage RLS (`yuvakshar-media`/`articles`/`avatars`), `site_settings` private protection, canonical role checks, `handle_new_user()` unique `NOT NULL username`, `SET search_path = public` on 11+ functions, 20 `DROP POLICY IF EXISTS` idempotency guards, explicit `GRANT`s on `notifications`, row-count abort guard for `046`, reconciles `047` |
| **049** | `supabase/migrations/20261222000002_049_schema_reconciliation_and_rpcs.sql` | `supabase/rollbacks/20261222000002_049_rollback.sql` | `published_at`, `banner_gallery` + explicit `GRANT`s + `https?://` CHECK, Published-only `increment_article_views` / `increment_article_likes` |
| **050** | `supabase/migrations/20261222000003_050_performance_indexes_and_rls_cleanup.sql` | `supabase/rollbacks/20261222000003_050_rollback.sql` | 15 hot-path & FK indexes; drops duplicate `idx_articles_slug` & `idx_magazine_issues_slug` |
| **051** | `supabase/migrations/20261224000001_051_rls_initplan_and_perf_hardening.sql` | `supabase/rollbacks/20261224000001_051_rollback.sql` | `public.get_public_category_counts()` Published-only SQL aggregate RPC, `(SELECT auth.uid())` `initplan` rewrites on `articles` RLS policies, `idx_contact_messages_status_created` & `idx_notif_unread_broadcast` |

*(Existing repo migrations end at `046_redesign_notifications_table.sql` and `047_editorial_picks.sql`.)*

---

## 6. Verification Evidence Summary

| Check | Result | Scope |
| :--- | :--- | :--- |
| `npx tsc --noEmit` | **0 errors** | Full repo (`next@16.5.3`) |
| `npx eslint src/ --quiet` | **0 errors** | Full `src/` (697 warnings triaged in `ESLINT_WARNING_AUDIT.md`) |
| `node --experimental-strip-types --test tests/security.test.mjs` | **16 / 16 PASS** | Security helpers, RBAC, rate limiter, IP parser, Published-only guards, cache tag wiring |
| `npm run build` | **EXIT 0** | Turbopack, `42/42` static pages |
| Docker `postgres:17-alpine` (`048→051` + rollbacks) | **ALL PASSED** | Idempotency, abort guard, RLS, triggers, RPC, reverse rollback data intact |
| Docker Postgres 17 + PostgREST + HS256 JWT E2E | **14 / 14 PASS** *(commit `f21a172`)* | Role-scoped HTTP RLS checks |
| Lighthouse Lab 3-run Medians (Chrome 158, dummy DB) | **Mobile `96` (`1,071 ms` FCP/LCP, `0` CLS, `1.01 MB`, `17.8 KB` img); Desktop `100` (`305 ms` FCP/LCP); `/category/itihas` `98`** | Local lab only; no field CrUX/INP data yet |
| Responsive 8-viewport matrix (`320–1920 px`) | **24 / 24 zero overflow** *(commit `f21a172`)* | Zero broken images or page errors |
| Full diff secret scan (`80e9d96..HEAD`) | **CLEAN** | Zero `.env`/key files, zero real secrets |

---

## 7. Integration Conflicts & Selective Porting Guide for Copilot (Windows)

### Files Copilot MUST NOT Overwrite from Old Windows Checkout
- `package.json`, `package-lock.json` (must keep `next@16.5.3` / `eslint-config-next@16.5.3`).
- `next.config.ts` (security headers, CSP-Report-Only, immutable asset cache, `poweredByHeader: false`).
- `src/app/globals.css`, `src/app/layout.tsx`, `src/components/layout/AppHeader.tsx`, `Footer.tsx`, `AppDrawer.tsx`, `public/yuvakshar_logo_header.webp`.
- `src/lib/security/*`, `src/lib/cache/*`, `src/lib/queries/publicContent.ts`, `src/lib/supabasePublic.ts`, `src/lib/supabaseAdmin.ts`, `src/lib/rbacService.ts`, `src/lib/server/notificationEmitter.ts`.
- `src/lib/actions/articleActions.ts`, `articleWorkflowActions.ts`, `workflowActions.ts`, `categoryActions.ts`, `contactActions.ts`, `globalSettingsActions.ts`, `homepageCmsActions.ts`, `searchActions.ts`, `userManagementActions.ts`, `roleActions.ts`, `settingsActions.ts`, `notificationActions.ts`.
- `src/app/(public)/page.tsx`, `src/app/(public)/articles/[slug]/page.tsx`, `src/app/(public)/category/[slug]/page.tsx`, `src/app/(public)/error.tsx`, `src/app/error.tsx`, `src/app/global-error.tsx`, `src/app/sitemap.ts`, `src/app/news-sitemap.xml/route.ts`, `src/app/robots.ts`.
- `supabase/migrations/20261222000001_048_*` through `20261224000001_051_*` and matching `supabase/rollbacks/*`.
- `tests/security.test.mjs`, `.github/workflows/ci.yml`, `docs/audit/*`.

### High-Value Copilot Features to Selectively Port (onto `antigravity/production-readiness`)
1. **Magazine Composer Migrations (Copilot `048–051`)** → **MUST renumber to `052–055`** (timestamp prefix after `20261224000001_`). Before merging, update policies to use `public.auth_has_any_role(...)`, `(SELECT auth.uid())`, `SET search_path = public`, explicit `GRANT`s, and add corresponding `supabase/rollbacks/*_052..055_rollback.sql`.
2. **Magazine Composer UI & Admin Builder** (`src/app/admin/magazine/*`, `src/app/(public)/magazine/*`, magazine components/types/actions):
   - Merge selectively onto Antigravity's hardened [`src/lib/actions/magazineActions.ts`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/src/lib/actions/magazineActions.ts), preserving `hasPermission("manage_system")`, `isUuid()`, `hasAnyRole(["founder", "admin", "editor"])` draft visibility checks, and `invalidatePublicContent(["magazines"], ["/magazine", "/sitemap.xml"])`.
   - **Important**: Note Magazine development remains **formally deferred** in Phase 11 unless explicitly un-deferred by the owner; keep magazine edits cleanly isolated on a `copilot/magazine-composer` feature branch branched from `antigravity/production-readiness` (or approved `development`).
3. **Any Other Non-Conflicting Windows UI / Copy / PDF Improvements**:
   - Port file-by-file using `git show` / manual diff review rather than copying whole directories.
   - Ensure any new Server Actions enforce server-side auth/RBAC, sanitize PostgREST inputs (`sanitizePostgrestSearch`), validate UUIDs (`isUuid`), escape URLs (`safeUrl`), and never expose unpublished drafts or private data.
   - Do **not** restore previously removed Premium / paid / coins / XP / gamification features.

### Exact Safe Workflow for Copilot on Windows
```powershell
# 1. Backup existing uncommitted Windows work FIRST (never discard!)
git status
git stash push -u -m "copilot-windows-wip-before-antigravity-baseline"
# (Or copy the entire folder to a backup directory before switching.)

# 2. Fetch Antigravity's authoritative baseline branch
git fetch origin antigravity/production-readiness
git checkout -b copilot/port-magazine-composer origin/antigravity/production-readiness

# 3. Inspect stashed files selectively — NEVER run `git checkout stash@{0} -- .` blindly!
git stash list
git stash show --name-status stash@{0}
# Port only intended magazine composer / non-conflicting files, renumbering DB migrations 048-051 -> 052-055!

# 4. Run full verification gates before pushing copilot/* branch
npx tsc --noEmit
npx eslint src/ --quiet
node --experimental-strip-types --test tests/security.test.mjs
npm run build
```

---

## 8. Complete File Manifest Changed vs. `80e9d96` (`50` Added, `107` Modified)

### Added (`50`)
- **CI & Tests**: `.github/workflows/ci.yml`, `tests/security.test.mjs`
- **Core Security / Cache / Queries / Helpers**: `src/lib/security/safe.ts`, `src/lib/security/rateLimit.ts`, `src/lib/security/rateLimitCore.ts`, `src/lib/cache/revalidatePublic.ts`, `src/lib/queries/publicContent.ts`, `src/lib/supabasePublic.ts`, `src/lib/server/notificationEmitter.ts`
- **Routes & UI Components**: `src/app/news-sitemap.xml/route.ts`, `src/components/category/CategoryDetailClient.tsx`, `src/components/homepage/blocks/HeroSliderClient.tsx`, `src/components/yuvakshar/AuthModalLoader.tsx`, `public/yuvakshar_logo_header.webp`
- **Migrations & Rollbacks**: `supabase/migrations/20261222000001_048_*`, `20261222000002_049_*`, `20261222000003_050_*`, `20261224000001_051_*` + 4 matching `supabase/rollbacks/*_rollback.sql`
- **Audit Docs (`docs/audit/`, 28 + this handover = 29)**: `ACCESSIBILITY_REPORT.md`, `APEX_SSL_REMEDIATION.md`, `CACHE_STRATEGY.md`, `CLEANUP_PROPOSAL.md`, `DATABASE_PERFORMANCE.md`, `DATABASE_REPORT.md`, `DEFERRED_TASKS.md`, `DEPLOYMENT_READINESS.md`, `ESLINT_WARNING_AUDIT.md`, `FINAL_REPORT.md`, `FUNCTIONAL_TEST_REPORT.md`, `IMPLEMENTATION_TRACKER.md`, `LIGHTHOUSE_REPORT.md`, `MASTER_PLAN.md`, `PERFORMANCE_BASELINE.md`, `PERFORMANCE_OPTIMIZATION.md`, `PERFORMANCE_REPORT.md`, `PRE_PRODUCTION_VERIFICATION_REPORT.md`, `PRODUCTION_READINESS.md`, `PROJECT_STATUS.md`, `RBAC_MATRIX.md`, `REMAINING_RISKS.md`, `ROLLBACK_PLAN.md`, `SECURITY_HARDENING.md`, `SECURITY_REPORT.md`, `SECURITY_VERIFICATION.md`, `SEO_REPORT.md`, `SESSION_HANDOVER.md`, **`ANTIGRAVITY_COPILOT_HANDOVER.md`**

### Modified (`107`)
- **Config / Deps / SW**: `next.config.ts`, `package.json`, `package-lock.json`, `public/sw.js`
- **App Routes & Layouts (`32`)**: `src/app/error.tsx`, `global-error.tsx`, `globals.css`, `layout.tsx`, `robots.ts`, `sitemap.ts`, `auth/callback/route.ts`, `api/branding/icon/route.ts`, `api/branding/manifest/route.ts`, `api/diagnostics/route.ts`, `(public)/{articles/[slug]/page,category/[slug]/page,community/groups/[groupId]/page,contact/page,error,layout,login/page,magazine/[issue]/page,not-found,page,partners/page,search/page,u/[username]/layout,u/[username]/page,workspace/articles/page,workspace/layout}.tsx`, `admin/{articles/[id]/page,articles/editorial-picks/page,cms/settings/page,contact-messages/page,layout,magazine/builder/[id]/page,magazine/page,notifications/page,page,users/page}.tsx`
- **Components & Hooks (`27`)**: `admin/EditorialPicksManager.tsx`, `articles/CommentSection.tsx`, `chaupal/discussion/RoomListSidebar.tsx`, `content/ContentRenderer.tsx`, `editor/SharedEditorClient.tsx`, `homepage/blocks/{Authors,BreakingTicker,CategoryBlock,EditorialPicks,Hero,LatestNews,Opinion,Popular,TopStories,Trending}.tsx`, `layout/{AdminSidebar,AppDrawer,AppHeader,Footer,MobileSearchOverlay,SearchModal}.tsx`, `profile/{ProfileAboutTab,ProfileIdentityCard}.tsx`, `shared/EmojiDropdown.tsx`, `yuvakshar/PostCard.tsx`, `domains/editorial/renderer/BlockRenderer.tsx`, `hooks/useChaupalRealtime.ts`
- **Server Actions (`27`)**: `announcementActions`, `articleActions`, `articleWorkflowActions`, `auditActions`, `categoryActions`, `chaupalFeedActions`, `chaupalGroupActions`, `chaupalRoomActions`, `chaupalSearchActions`, `communityActions`, `contactActions`, `editorialActions`, `globalSettingsActions`, `governanceAuditActions`, `homepageCmsActions`, `magazineActions`, `moderationActions`, `notificationActions`, `permissionActions`, `roleActions`, `roleGovernanceActions`, `searchActions`, `settingsActions`, `systemActions`, `userManagementActions`, `userSubmissionActions`, `workflowActions`
- **Services, Store & Utils (`14`)**: `aiService`, `analyticsService`, `bannerGalleryService`, `communityService`, `contentAnalyticsService`, `dashboardAnalyticsService`, `editorSerializer`, `notificationService`, `rbacService`, `repositoryService`, `supabaseAdmin`, `src/store/CmsContext.tsx`, `src/utils/routes.ts` *(plus 3 remaining modified routes counted in `git diff --name-status 80e9d96..658feff`)*

---

## 9. Unfinished Tasks, Known Risks & Required Owner Approvals

**Overall Verdict**: **`NOT READY`** for production until owner-gated actions complete (see [`PRODUCTION_READINESS.md`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/PRODUCTION_READINESS.md) and [`REMAINING_RISKS.md`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/REMAINING_RISKS.md)).

1. **Manual Supabase backup (`pg_dump` + Storage snapshot)** — Free tier (`tier_free`, 0 branches) has NO self-service automated daily backups or PITR.
2. **Execute Migrations `048 → 049 → 050 → 051`** on production (`fbvffiotmlxypxmtlrsz`) after backup (RLS gaps remain live until applied).
3. **Fix apex DNS (`yuvakshar.tech`)** — remove conflicting `AAAA 2400:6180:0:d0::e08:a001` at Orderbox before HSTS preload submission ([`APEX_SSL_REMEDIATION.md`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/APEX_SSL_REMEDIATION.md)).
4. **Align Vercel Function Region** (`iad1` → `hnd1` Tokyo or `sin1` Singapore) to cut live `1.50–2.43 s` TTFB.
5. **Live Authenticated E2E & Preview QA** — Google OAuth, email/password auth, password recovery, Admin/Editorial UI, avatar uploads, CSP violation review, and live-data Lighthouse runs on Vercel Preview.
6. **Follow-Up Hardening**: `@tiptap/*` ≥ `3.30.5` upgrade with full editor QA; move `shadcn`/`puppeteer`/`pg-query-emscripten`/`pgsql-parser` out of `dependencies` ([`CLEANUP_PROPOSAL.md`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/CLEANUP_PROPOSAL.md)); enable Supabase Auth leaked-password protection + MFA (`aal2`) for `Founder`/`Admin`; fix `/login` A11y (`81`) & swap `AuthModal.tsx` PNG to WebP; switch `getCachedPublicCategories()` to `get_public_category_counts()` RPC after `051` runs in prod.
7. **Deferred Modules**: Dedicated Chaupal (Phase 09) and Magazine (Phase 11) enhancements tracked in [`DEFERRED_TASKS.md`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/DEFERRED_TASKS.md).
8. **PR #1 Coordination**: Rebase or review draft PR #1 (`vercel/install-and-configure-vercel-s-t09nbi` — Speed Insights) on top of the new baseline so real-user field CWV can be collected after deploy.
