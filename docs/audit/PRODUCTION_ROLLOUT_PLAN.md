# YUVAKSHAR — Production Rollout Plan & Continuous Delivery Activation Runbook

**Prepared**: 2026-12-25 (UTC)  
**Target Production URL**: `https://www.yuvakshar.tech` (canonical) & `https://yuvakshar.tech` (apex — pending DNS fix)  
**Repository**: `https://github.com/prasoonkushwaha97/yuvakshar`  
**Authoritative Baseline PR**: Draft PR #2 (`antigravity/production-readiness` → `development`)  
**Supabase Project**: `fbvffiotmlxypxmtlrsz` (`ap-northeast-1` Tokyo, PostgreSQL `17.6.1.127`, Free plan)  
**Vercel Project**: `yuvakshar` (`prj_wfJg2X9cBdzNqS8u5TkIvNXAdCob`, current prod deployment `dpl_DwC1mzwYrTaHD7e5BdiCWWMWVvWi` at `80e9d96`, functions region `iad1`)

---

## 1. Current Gate Status (2026-12-25)

| Gate | Status | Verified Detail |
| :--- | :--- | :--- |
| **GitHub Actions CI (`Yuvakshar CI`)** | **✅ PASS** | Push run `51745697914` & PR run `51745728203` green (`Typecheck, Lint, Security, Migrations & Build`) |
| **Branch Protection (`main` & `development`)** | **✅ ENABLED** | `strict: true` (serialized up-to-date merges), `allow_force_pushes: false`, `allow_deletions: false`, required checks: `Typecheck, Lint, Security, Migrations & Build` + `Vercel`, `enforce_admins: false` |
| **Vercel Preview Build (`dpl_7gmMpkfbeWaJ4FcYF9gqC1F9ieDi`)** | **❌ BLOCKED (Env Vars)** | All 16 Vercel env vars are scoped strictly to `TARGET=['production']`; **`preview` and `development` have ZERO env vars**, causing `src/lib/supabaseClient.ts:29` to throw `Missing NEXT_PUBLIC_SUPABASE_URL` |
| **Apex Domain TLS (`https://yuvakshar.tech`)** | **❌ BLOCKED (DNS)** | `curl (60)` — conflicting non-Vercel `AAAA 2400:6180:0:d0::e08:a001` at Orderbox DNS |
| **Manual Supabase Backup (`pg_dump` + Storage)** | **⏳ PENDING APPROVAL** | Free plan (`tier_free`, 0 branches) has NO self-service automated backups or PITR |
| **Production Migrations `048 → 049 → 050 → 051`** | **⏳ PENDING APPROVAL** | Verified locally in Docker Postgres 17 + PostgREST (`14/14`); **not executed on prod** |
| **Vercel Region (`iad1` → `hnd1` / `sin1`)** | **⏳ PENDING APPROVAL** | Cross-Pacific RTT drives `1.50 s–2.43 s` live TTFB vs `0.34 ms–1.30 ms` SQL |

---

## 2. Phase A — Unblock Vercel Preview & Complete PR #2 → `development`

> [!IMPORTANT]
> **Owner Action Required (Credential Config)**: Never add production `SUPABASE_SERVICE_ROLE_KEY` or `POSTGRES_PASSWORD` to Preview unless explicitly intended. Recommended options:
> - **Best Practice**: Create a free non-production **staging Supabase project** and set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` on Vercel **`preview`** target.
> - **Fast Alternative (explicit owner sign-off)**: Scope **only** public anon keys (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`) to Vercel `preview` so Preview builds and public read-only QA run safely without service-role write privileges.

1. Configure approved Vercel `preview` environment variables.
2. Trigger a Vercel Preview rebuild for Draft PR #2 (`antigravity/production-readiness`).
3. Execute **Preview QA** (safe synthetic test account only — never destructive against prod):
   - Public routes: `/`, `/category/itihas` (verify SSR `<h1>`, canonical, `BreadcrumbList` JSON-LD), `/articles/<slug>`, `/search?q=hindi`, `/u/<username>`, `/sitemap.xml`, `/news-sitemap.xml`, `/robots.txt`
   - Security headers: `X-Powered-By` absent, HSTS, COOP `same-origin-allow-popups`, `X-Permitted-Cross-Domain-Policies: none`, `Content-Security-Policy-Report-Only` (review console for violations before enforcing)
   - Authenticated flows (when staging Supabase or test account is available): Google OAuth, email/password login, password recovery, rich-text editor Hindi typing/saving, draft isolation (anon cannot read drafts), avatar upload, mobile viewports (`320 px–430 px`)
   - Lighthouse Mobile & Desktop run against the **live Vercel Preview URL** with real articles/images
4. Mark PR #2 **Ready for review** and merge into **`development`** once **both** `Typecheck, Lint, Security, Migrations & Build` and `Vercel` are green.
5. Notify **GitHub Copilot** to rebase/port Magazine Composer onto updated `development` (with migrations renumbered **`052+`**).

---

## 3. Phase B — Production Database Backup & Migrations (`048 → 049 → 050 → 051`)

*(Requires separate explicit owner approval — do NOT automate via CI.)*

1. **Pre-migration backup** (mandatory on Free tier):
   ```bash
   # Store securely outside Git — NEVER commit dumps!
   pg_dump "$POSTGRES_URL_NON_POOLING" --format=custom --no-owner --no-privileges -f yuvakshar_pre_048_$(date +%Y%m%d_%H%M).dump
   ```
   Also record row counts (`profiles`, `articles`, `categories`, `site_settings`, `notifications`, `storage.objects`) and export Storage bucket listings (`yuvakshar-media`, `articles`, `avatars`).
2. **Execute migrations in exact order** during low-traffic window (IST late night):
   1. `supabase/migrations/20261222000001_048_security_hardening_rls_and_functions.sql`
   2. `supabase/migrations/20261222000002_049_schema_reconciliation_and_rpcs.sql`
   3. `supabase/migrations/20261222000003_050_performance_indexes_and_rls_cleanup.sql`
   4. `supabase/migrations/20261224000001_051_rls_initplan_and_perf_hardening.sql`
3. **Post-migration checks**:
   - Confirm row counts match pre-migration snapshot.
   - Verify Supabase Security Advisor & Performance Advisor (expect `auth_rls_initplan` and storage/profile findings cleared).
   - Confirm legitimate `Founder` login & `/admin` access work; confirm anon cannot read private `site_settings` or Draft articles.
   - Enable **Supabase Auth Leaked Password Protection** and enroll `Founder`/`Admin` in **TOTP MFA (`aal2`)** (separate auth-config approval).
4. **If any migration fails**: Transactions wrap each file (`BEGIN; ... COMMIT;`). Run matching rollback in reverse order (`051 → 050 → 049 → 048`) from `supabase/rollbacks/` — or restore from the `pg_dump` snapshot.

---

## 4. Phase C — DNS/TLS Remediation & Vercel Region Alignment

*(Requires separate explicit owner approval.)*

1. **Orderbox DNS (Apex SSL Fix)**:
   - Delete conflicting record: `yuvakshar.tech` **`AAAA`** `2400:6180:0:d0::e08:a001`.
   - Keep `A` record pointing to Vercel (`76.76.21.21` / dashboard-confirmed IP) and `www` `CNAME` to Vercel.
   - Wait for DNS propagation; confirm `https://yuvakshar.tech/` succeeds with valid TLS (no `curl (60)`) and redirects cleanly to `https://www.yuvakshar.tech/`.
   - **Only after apex TLS is green**: consider submitting `yuvakshar.tech` to HSTS preload list.
2. **Vercel Function Region**:
   - Switch Function Region in Vercel Project Settings (or `vercel.json` `"regions": ["hnd1"]` Tokyo — or `["sin1"]` Singapore for India audience balance).
   - Re-measure 3-run median TTFB across all 8 routes against [`PERFORMANCE_BASELINE.md`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/PERFORMANCE_BASELINE.md) (`1.50 s–2.43 s` baseline).

---

## 5. Phase D — Promote `development` → `main` & Activate Continuous Delivery

1. Open PR `development` → `main` (only after Phases A & B pass, and Phase C DNS fix is scheduled/approved).
2. Confirm both required checks (`Typecheck, Lint, Security, Migrations & Build` + `Vercel`) pass on the up-to-date branch (`strict: true`).
3. Merge via GitHub UI / serialized merge; let Vercel Git integration deploy `main` automatically.
4. Confirm deployed Vercel commit SHA matches merged `main` SHA.
5. **Post-deploy smoke tests**:
   - `https://www.yuvakshar.tech/` → `200`, `x-powered-by` absent, HSTS/COOP/CSP-Report-Only present, `/yuvakshar_logo_header.webp` `immutable`, check `x-vercel-cache` on repeated hits
   - `/category/itihas` → `200`, SSR `<h1>`, canonical, `BreadcrumbList` JSON-LD
   - `/articles/<published-slug>` → `200` + `NewsArticle` JSON-LD; `/admin` & `/workspace` unauth → `307` redirect to `/login`
   - `/sitemap.xml`, `/news-sitemap.xml`, `/robots.txt` → `200`
   - Confirm zero 5xx spikes in Vercel runtime logs and Supabase logs
6. **Instant Rollback Reference**:
   - Current pre-rollout known-good production deployment: **`dpl_DwC1mzwYrTaHD7e5BdiCWWMWVvWi`** (commit **`80e9d961ed397574acc5e323bca7c0ad8bc10e37`**).
   - On any critical regression: halt further merges immediately and promote `dpl_DwC1mzwYrTaHD7e5BdiCWWMWVvWi` via Vercel Instant Rollback (zero rebuild wait).
7. **Continuous Delivery Activation**: Once PR #2 + Phases B/C complete and Preview builds pass cleanly on every PR, both agents (`antigravity/*` and `copilot/*`) may continuously deliver verified, non-destructive improvements per [`CONTINUOUS_DELIVERY_POLICY.md`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/CONTINUOUS_DELIVERY_POLICY.md).
