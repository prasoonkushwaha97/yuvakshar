# YUVAKSHAR — Database Ownership Policy & Migration `048–051` Impact Report

**Updated**: 2026-12-25 (UTC)  
**Shared Integration Branch**: `development` (`6b4a3667ebebe83ef124f0dc00934854d49ff62c`)  
**Current Live Production**: `main` (`80e9d961ed397574acc5e323bca7c0ad8bc10e37`, rollback target: `dpl_DwC1mzwYrTaHD7e5BdiCWWMWVvWi`)

---

## 1. Permanent Authoritative Database Policy (Mandatory for Antigravity & GitHub Copilot)

> [!IMPORTANT]
> **`fbvffiotmlxypxmtlrsz` is the permanent, authoritative production database for Yuvakshar.**  
> Neither Antigravity nor GitHub Copilot may replace production with `yuvakshar-staging` (`cfddnlpvhxvjdkpquzzm`), copy synthetic staging data/users into production, point Vercel `production` env vars at staging, or delete either database.

| Environment | Supabase Project ID | Purpose & Permissions | Env Var Scope in Vercel |
| :--- | :--- | :--- | :--- |
| **Production** (`www.yuvakshar.tech` / `yuvakshar.tech`) | **`fbvffiotmlxypxmtlrsz`** (`ap-northeast-1`, PG `17.6.1.127`) | Permanent live database & Storage (`9` auth users, `9` profiles, `105` Published articles, `10` categories, `1` magazine issue, `8` site settings, `11` contact messages, `71` storage objects) | All `16` production env vars (`targets=['production']` ONLY) |
| **Preview** (Vercel PR Previews) | **`cfddnlpvhxvjdkpquzzm`** (`yuvakshar-staging`, `$0`/mo Free) | Isolated QA for auth, editorial writes, uploads, RLS, and migrations (`google: false`, synthetic fixtures only, `ssoProtection` + `x-robots-tag: noindex`) | `3` staging public vars only (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; ZERO service-role key, ZERO prod creds) |
| **Development** (Vercel `development` / local dev) | **`cfddnlpvhxvjdkpquzzm`** (`yuvakshar-staging`, `$0`/mo Free) | Local/branch mutation & integration testing without risking live data | Same `3` staging public vars only (`targets=['preview', 'development']`) |

**Read-Only Real-Content Preview Option (Not Currently Enabled)**: If the owner later requests real Published articles in Vercel Preview, ONLY public anon keys (`NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` pointing to `fbvffiotmlxypxmtlrsz` with **NO** `SUPABASE_SERVICE_ROLE_KEY`, **NO** writes, and **NO** auth/editorial/upload testing) should be considered — keeping all mutations strictly in `cfddnlpvhxvjdkpquzzm`.

**Verified Production Integrity (2026-12-25 read-only)**:
- Live `https://www.yuvakshar.tech/` JavaScript bundle (`23` chunks checked): references **`fbvffiotmlxypxmtlrsz` (`True`)**, references **`cfddnlpvhxvjdkpquzzm` (`False`)**.
- Zero synthetic staging markers (`staging-%` / `स्टेजिंग परीक्षण%`) exist in `fbvffiotmlxypxmtlrsz` (`count = 0`).
- Temporary Vercel Preview share links created during QA have been revoked (`HTTP 302 → https://vercel.com/sso-api`).

---

## 2. Migration `048–051` Impact Report vs. Currently Deployed `80e9d96`

| Migration | Schema / Policy Change | Data Loss Risk | Impact on Currently Live `80e9d96` (Before `development → main`) | Impact on New `development` (`6b4a366`) |
| :--- | :--- | :--- | :--- | :--- |
| **`048`** (`security_hardening_rls_and_functions`) | Locks `profiles` self-updates via `BEFORE UPDATE` trigger (blocks `role`/`status`/privileged column edits outside `service_role`); locks `yuvakshar-media` & `articles` UPDATE/DELETE to owner or staff; scopes `avatars` INSERT to `<uid>/...`; adds bucket MIME/size limits; restricts `site_settings` SELECT to `is_public = true` (all `8` existing prod rows verified `is_public = true`); standardizes legacy role strings on `auth_has_any_role()`; hardens `handle_new_user` + `notifications` (`INSERT` restricted to `service_role`, `0` existing rows passes abort guard); adds `idx_articles_editor_pick`. | **None** (preserves all rows & storage objects; `articles` legacy `INSERT` policy `{authenticated}` kept intact; `avatars` `8/8` objects already have folder prefixes) | **2 intentional breaking protections on old `80e9d96`**: (1) `src/store/CmsContext.tsx:718` attempts client-side `profiles.update({ role: highestRole })` when legacy `user_roles` differs — trigger blocks it; (2) `src/lib/actions/moderationActions.ts:59` attempts user-JWT `profiles.update({ status: 'suspended' })` — trigger blocks it (`userManagementActions.ts:292` already uses `supabaseAdmin`, unaffected). `AvatarUploader.tsx` uploads via `MediaUploadModal` to `yuvakshar-media/avatars/...` — **still works**. `notificationActions.ts` already uses `supabaseAdmin` — **still works**. | **Fully compatible** — `development` removed client-side `profiles.update({ role })` and `moderationActions.ts` client-side status updates. |
| **`049`** (`schema_reconciliation_and_rpcs`) | Reconciles `banner_gallery` + public `active` SELECT policy, RPCs (`increment_article_views`, etc.). | **None** | Compatible (additive / reconciliatory). | Fully compatible (verified on staging & Docker). |
| **`050`** (`performance_indexes_and_rls_cleanup`) | Adds lookup indexes (`idx_articles_slug`, `idx_magazine_issues_slug`, etc.) & cleans redundant policies. | **None** | Compatible (brief table lock possible on index build; tiny `18 MB` DB completes in milliseconds). | Fully compatible. |
| **`051`** (`rls_initplan_and_perf_hardening`) | Adds `public.get_public_category_counts()` RPC (`Published`-only), wraps `auth.uid()` in `(select auth.uid())` on `articles` policies, adds covering indexes for `contact_messages` & `notifications`. | **None** | Compatible (additive RPC + faster RLS evaluation). | Fully compatible & actively used by public category caching. |

### Rollout Ordering Recommendation
Because of the two intentional `048` trigger rejections on old `80e9d96` (`CmsContext.tsx:718` & `moderationActions.ts:59`), **execute `048 → 049 → 050 → 051` and promote `development → main` in the same short low-traffic maintenance window** (after completing the verified local backup & restore test!).

- **Note on `site_settings.contact_email`**: Currently `is_public = true` (matches live `/contact` behavior). Confirm whether to keep public or flip to `false`.
- **Note on `avatars` null owners**: `2` of `8` existing objects in `avatars` have `owner IS NULL` (read-only verified); `048` preserves their public SELECT visibility, though deleting/updating those 2 legacy files requires `Founder`/`Admin` role.
- **Note on Copilot**: Unfinished Magazine Composer changes (`052+`) remain decoupled from `development` and will **not** block deploying these verified security & performance fixes.
