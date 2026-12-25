# YUVAKSHAR — Owner Production Approval & Manual Action Checklist

**Updated**: 2026-12-25 (UTC)  
**Verified Shared Baseline (`development`)**: **`cf67f6a11b7fd2437ae3495430d5325a8900da4b`** (includes PR #2 baseline, PR #3 docs, and PR #4 HTTP `404` soft-404 fix)  
**Current Production (`main`)**: Untouched at **`80e9d961ed397574acc5e323bca7c0ad8bc10e37`** (instant rollback ID: **`dpl_DwC1mzwYrTaHD7e5BdiCWWMWVvWi`**)  
**Cost Guarantee**: All actions below keep Vercel (`hobby`) and Supabase (`free` × 2: prod + `yuvakshar-staging`) at **`$0`/month extra**.

> [!CAUTION]
> **Never paste passwords, database URIs, or service-role keys into chat or commit backups to Git.** Run credentialed backup steps strictly on your own local machine.

---

## Step 1 — Run Complete Production Backup & Restore Drill (Owner Machine)

Production Supabase `fbvffiotmlxypxmtlrsz` is on the Free plan (`0` branches — no built-in daily backups or PITR). Verified read-only inventory: **`18 MB` DB** (`profiles: 9`, `articles: 105`, `categories: 10`, `site_settings: 8`, `notifications: 0`, `magazine_issues: 1`, `contact_messages: 11`) and **`~54 MB` Storage** (`71` objects).

1. From Supabase Dashboard → `fbvffiotmlxypxmtlrsz` → **Project Settings → Database**, copy the **Direct connection** URI (non-pooling) into your local shell.
2. From **Project Settings → API**, copy your `service_role` key into your local shell (optional if backing up Storage via Dashboard, required for automated Storage mirror).
3. Run the tested backup & isolated Docker restore script included in this repo:
   ```bash
   read -rsp "POSTGRES_URL_NON_POOLING: " POSTGRES_URL_NON_POOLING; echo
   read -rsp "SUPABASE_SERVICE_ROLE_KEY: " SUPABASE_SERVICE_ROLE_KEY; echo
   export POSTGRES_URL_NON_POOLING SUPABASE_SERVICE_ROLE_KEY
   export SUPABASE_URL="https://fbvffiotmlxypxmtlrsz.supabase.co"

   ./scripts/backup-and-verify.sh

   # Immediately clear sensitive env vars from shell memory:
   unset POSTGRES_URL_NON_POOLING SUPABASE_SERVICE_ROLE_KEY
   ```
4. Confirm output prints **`sha256sum: OK`**, **`Mirrored 71 storage objects`** (or matching live count), and **`PARITY_MATCH: 100% row counts verified!`**. Store `~/yuvakshar-backups/<timestamp>/` securely offline/encrypted.

---

## Step 2 — Approve & Execute Production Migrations (`048 → 049 → 050 → 051`)

Read-only prerequisite check on `fbvffiotmlxypxmtlrsz` passed (`notifications: 0`, `founder_count: 1`, `distinct_roles: Editor, Founder, Member, Subscriber`, `active_long_tx: 0`, all `8` `site_settings` rows have `is_public = true`, `pgcrypto` installed).

Execute in **exact order** during a low-traffic window (IST late night) via Supabase SQL Editor or `psql`:
1. `supabase/migrations/20261222000001_048_security_hardening_rls_and_functions.sql`
2. `supabase/migrations/20261222000002_049_schema_reconciliation_and_rpcs.sql`
3. `supabase/migrations/20261222000003_050_performance_indexes_and_rls_cleanup.sql`
4. `supabase/migrations/20261224000001_051_rls_initplan_and_perf_hardening.sql`

*(Optional privacy check: confirm `site_settings.contact_email` is intentionally public for `/contact`; if not, set `is_public = false`.)*

**Reverse Rollback Order** (if any issue occurs):
`051_rollback.sql` → `050_rollback.sql` → `049_rollback.sql` → `048_rollback.sql` in `supabase/rollbacks/`, or restore from Step 1 `yuvakshar_pre_048.dump`.

---

## Step 3 — Fix Apex Domain TLS at Orderbox DNS (`yuvakshar.tech`)

Nameservers: `cont603385.{mars,venus,earth,mercury}.orderbox-dns.com`.
- **DELETE** conflicting record: **`yuvakshar.tech` `AAAA` `2400:6180:0:d0::e08:a001`**
- **KEEP** `yuvakshar.tech` `A` `76.76.21.21` (optional upgrade to Vercel rank-1 IPv4: `216.198.79.1` & `64.29.17.1`).
- **DO NOT TOUCH** `www.yuvakshar.tech` (`CNAME cname.vercel-dns.com.` — already clean and valid).
- Verify after propagation: `curl -I https://yuvakshar.tech/` returns valid TLS + `308` redirect to `https://www.yuvakshar.tech/`.

---

## Step 4 — Switch Vercel Function Region to Tokyo (`hnd1`, `$0` Extra)

- Confirmed from Vercel docs: Hobby plan includes **any 1 region at `$0` extra charge**; `hnd1` maps to AWS **`ap-northeast-1` (Tokyo)**, matching Supabase `fbvffiotmlxypxmtlrsz`.
- In **Vercel Dashboard → `yuvakshar` → Settings → Functions → Function Region**: change **`iad1` (Washington, D.C.)** → **`hnd1` (Tokyo, Japan)** and Save. *(Takes effect on the next deployment.)*

---

## Step 5 — Auth Configuration (Staging Google OAuth + Production Hardening)

- **Staging Google OAuth (`yuvakshar-staging` / `cfddnlpvhxvjdkpquzzm`, currently `google: false`)**:
  1. In Google Cloud Console (OAuth 2.0 Client ID), add authorized redirect URI: `https://cfddnlpvhxvjdkpquzzm.supabase.co/auth/v1/callback`.
  2. In Supabase Dashboard → `yuvakshar-staging` → **Authentication → Providers → Google**, paste Client ID & Secret, save.
  3. Under **URL Configuration → Redirect URLs**, add `https://yuvakshar-*-prasoonkushwaha9754-3168s-projects.vercel.app/auth/callback`.
- **Production Auth Hardening (`fbvffiotmlxypxmtlrsz`)**:
  1. **Authentication → Policies / Passwords**: enable **Leaked Password Protection**.
  2. Enroll `Founder` (and future `Admin` accounts) in **TOTP MFA (`aal2`)**.

---

## Step 6 — Optional Safeguard & Final Production Promotion

- **Optional**: Confirm whether `enforce_admins: false` on GitHub branch protection (`main` & `development`) should stay (owner break-glass) or be toggled to `true`.
- **Copilot Coordination**: Notify Copilot to base new `copilot/*` work on `origin/development` (`cf67f6a11b7fd2437ae3495430d5325a8900da4b`) and renumber Magazine Composer migrations to **`052+`**.
- **After Steps 1–4 are complete**: Open PR **`development` → `main`**, wait for both required checks (`Typecheck, Lint, Security, Migrations & Build` + `Vercel`), merge serialized (`--merge`), verify live `https://www.yuvakshar.tech/` & `https://yuvakshar.tech/`, confirm `x-vercel-id` shows `hnd1`, and compare post-deploy TTFB/Lighthouse against [`PERFORMANCE_BASELINE.md`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/PERFORMANCE_BASELINE.md).
- **Instant Rollback**: If any critical regression appears, promote **`dpl_DwC1mzwYrTaHD7e5BdiCWWMWVvWi`** (`80e9d96`) in Vercel Dashboard immediately.
