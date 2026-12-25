# YUVAKSHAR — Database Stabilization & Schema Report

- **Project**: `fbvffiotmlxypxmtlrsz` (`ap-northeast-1`)
- **Engine**: PostgreSQL `17.6.1.127` (`ACTIVE_HEALTHY`)
- **Inspection Method**: Read-only Supabase MCP queries (`list_tables`, `list_migrations`, `get_advisors`, `execute_sql`). Zero writes performed.

## Live Database Inventory

- **Tables**: 99 total (89 `public` + 10 `storage`), all with `relrowsecurity = true`.
- **Key Row Counts (2026-12-22)**:
  - `profiles`: 9 (`1 Founder`, `1 Editor`, `4 Member`, `3 Subscriber`)
  - `user_roles`: 1 (matches the 1 Founder; stale/split-brain source)
  - `articles`: 105 (ALL `Published`; 0 missing slug/cover/summary; **101 missing `meta_title`/`meta_description`**; 5 editor picks; 42 featured)
  - `categories`: 10 | `tags`: 100 | `comments`: 1 | `guest_submissions`: 5 | `subscribers`: 2
  - `contact_messages`: 11 (statuses: `["Archived", "New"]`)
  - `magazine_issues`: 1 (`july-2026`, status `"published"` lowercase) | `magazines`: 0
  - `homepage_layouts`: 1 | `homepage_sections`: 0 | `ads`: 0 | `advertisements`: 0 | `navigation_items`: 0
  - `chaupal_*`: 0 | `editorial_assignments`: 0 | `notifications`: **0** (still old schema!)
  - `site_settings`: 8 public keys (`general_settings`, `appearance_settings`, `footer_settings`, `site_name`, `tagline`, `logo_url`, `social_links`, `contact_email`)
  - `feature_flags`: 4 (`community_module`, `magazine_module` enabled; `podcast_module`, `video_module` disabled)
  - `banner_gallery`: **does not exist** in production.

## Migration History Investigation (038, 046, 047)

1. **Duplicate `038` prefix**: Both `20260710000000_038_articles_bucket.sql` and `20260710111500_038_add_seo_fields_to_articles.sql` exist in `supabase/migrations/`. They were **NOT renamed** to avoid breaking Supabase migration history tracking.
2. **Migration `046_redesign_notifications_table.sql`**: **NOT applied/recorded in production.** Live `public.notifications` still uses the old `recipient_id` / `message` schema (with `0` rows). Furthermore, `046` contained two unsafe policies (`INSERT WITH CHECK (TRUE)` without `TO service_role`, and `UPDATE WITH CHECK (TRUE)`). Reconciled safely in prepared migration `048` with a row-count abort guard and hardened RLS.
3. **Migration `047_editorial_picks.sql`**: **NOT recorded in `list_migrations`.** Live `articles` already has `is_editor_pick` and `editor_pick_order`, but is **missing `editor_pick_at` and `editor_pick_by`**. Reconciled via `ADD COLUMN IF NOT EXISTS` in prepared migration `048`.

## Application ↔ Schema Mismatches Resolved in Code

| Live Schema Fact | Old Code Bug | Fix |
| --- | --- | --- |
| `profiles.verified` (no `is_verified`) | `/community` runtime crash today (`profiles_1.is_verified does not exist`) | Fixed in `chaupalFeedActions`, `chaupalSearchActions`, `chaupalRoomActions`, `searchActions`, `useChaupalRealtime` |
| `profiles` has no `email`, `display_name`, `city`, `state`, `country`, `public_identity` | Queries/updates referenced nonexistent columns | Fixed in `articleActions` (`name`), `settingsActions` (`social_links` + `location`), `chaupalSearchActions` |
| `articles.title` / `english_title` (no `title_hi` / `title_en` / `published_at`) | Queries in workflow, search, analytics failed or leaked | Reconciled projections; `published_at` added in prepared `049` |
| `magazine_issues` (1 row) vs `magazines` (0 rows) | Search & homepage queried empty `magazines` | Switched to `magazine_issues` |
| No `increment_article_views`, `increment_article_likes`, `log_search_telemetry` RPCs | Article page called missing RPC | Removed broken call; safe RPCs prepared in `049` |
| `notifications` old schema | App expected 046 columns | Graceful pre-046 fallback in `notificationActions.ts` + hardened 046 schema in `048` |
| `chaupal_groups.owner_id` (no `created_by` / `cover_url`) | Group queries used wrong columns | Fixed in `chaupalGroupActions.ts` |

## Supabase Advisor Findings (Baseline)

- **Security Advisors**: 17 `rls_enabled_no_policy`, 11 `function_search_path_mutable`, 6 `anon_security_definer_function_executable`, 6 `authenticated_security_definer_function_executable`, 1 `auth_leaked_password_protection`.
- **Performance Advisors**: 77 `unindexed_foreign_keys`, 94 `auth_rls_initplan`, 38 `unused_index`, **403 `multiple_permissive_policies`**.

## Live Storage Buckets

| Bucket | Public | File Size Limit | Allowed MIME Types | Live Risk |
| --- | :---: | --- | --- | --- |
| `yuvakshar-media` | Yes | 10 MB | jpeg/jpg/png/webp/gif | **CRITICAL**: `{public}` INSERT/UPDATE/DELETE |
| `articles` | Yes | 20 MB | `null` (any) | **HIGH**: any authenticated user can UPDATE/DELETE all objects |
| `avatars` | Yes | `null` | `null` | **HIGH**: no folder/owner scoping or MIME/size cap |
| `chaupal_media` | Yes | `null` | `null` | Duplicate bucket (deferred) |
| `chaupal-media` | Yes | `null` | `null` | Duplicate bucket (deferred) |

## Prepared Migrations (NOT Applied to Production)

1. `supabase/migrations/20261222000001_048_security_hardening_rls_and_functions.sql`
   - Locks `profiles` self-update via `BEFORE UPDATE` trigger + safe `INSERT` policy.
   - Fixes `storage.objects` (`yuvakshar-media`, `articles`, `avatars`) and adds MIME/size limits.
   - Removes `USING (true)` `site_settings` policies.
   - Drops legacy role-string policies across `articles`, `audit_logs`, `comments`, `contact_messages`, `guest_submissions`, `homepage_layouts`, `magazine_issues`, `media_assets`.
   - Hardens `handle_new_user()`, `auth_has_role()`, `auth_has_any_role()`, and sets `search_path = public` on all 11 flagged functions.
   - Safely applies hardened `046` (`notifications`, row-count guarded, `TO service_role` INSERT) and `047` (`editor_pick_at`, `editor_pick_by`, partial index).
2. `supabase/migrations/20261222000002_049_schema_reconciliation_and_rpcs.sql`
   - Adds `articles.published_at` (backfilled from `created_at` for Published rows).
   - Creates `public.banner_gallery` with public-read / admin-write RLS.
   - Adds safe atomic `increment_article_views` and `increment_article_likes` RPCs (Published rows only).
3. `supabase/migrations/20261222000003_050_performance_indexes_and_rls_cleanup.sql`
   - Adds composite/partial indexes for homepage/feeds (`status, created_at DESC`, featured, category) + 12 covering FK indexes on hot-path tables; drops duplicate non-unique slug indexes (`idx_articles_slug`, `idx_magazine_issues_slug`).

Matching rollback scripts live in `supabase/rollbacks/`.

## Remaining DB Work (Owner Approval Required)
- Consolidate the remaining `multiple_permissive_policies` (403 lints) and wrap remaining `auth.uid()` calls in `(select auth.uid())` across non-touched Chaupal/legacy tables after staging verification.
- Populate `meta_title` / `meta_description` for the 101 published articles missing SEO metadata.
