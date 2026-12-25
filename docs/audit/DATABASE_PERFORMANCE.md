# YUVAKSHAR — Database Performance Report

**Supabase Project**: `fbvffiotmlxypxmtlrsz` (`ap-northeast-1`, Tokyo)  
**PostgreSQL Version**: `17.6.1.127` (`ACTIVE_HEALTHY`, Free plan)  
**Vercel Functions Region**: `iad1` (US East) — **CRITICAL REGION MISMATCH**  
**Status**: Migrations `050` & `051` **verified locally in isolated Docker Postgres 17**; **PENDING OWNER APPROVAL** for production execution.

---

## 1. Region Mismatch Root Cause (`iad1` ↔ `ap-northeast-1`)

- Vercel project `yuvakshar` (`prj_wfJg2X9cBdzNqS8u5TkIvNXAdCob`) executes serverless functions in **`iad1` (Virginia, USA)**.
- Supabase database `fbvffiotmlxypxmtlrsz` resides in **`ap-northeast-1` (Tokyo, Japan)**.
- While PostgreSQL executes queries in **`0.344 ms`–`1.305 ms`**, every uncached server round-trip pays **~180–250 ms+ cross-Pacific RTT** (TCP/TLS + PostgREST + Postgres). Multiple sequential queries quickly push TTFB to **`1.50 s–2.43 s`**.

### Recommended Owner-Approved Fix (Not Applied to Prod)
Add `"regions": ["hnd1"]` (Tokyo — co-located with `ap-northeast-1`) or `"regions": ["sin1"]` (Singapore — strong for India readers + low RTT to Tokyo) in `vercel.json` (or update Function Region in Vercel Project Settings). Re-measure live TTFB immediately after deployment.

---

## 2. Read-Only Query Plan Evidence (`EXPLAIN (ANALYZE, BUFFERS)`)

| Workload | Plan Node | Planning | Execution | Buffers | Assessment |
| :--- | :--- | ---: | ---: | :--- | :--- |
| Homepage 60 Published articles (105 rows) | `Seq Scan on articles` | 1.411 ms | 0.344 ms | 25 shared hit | Fast at 105 rows; partial index in Migration `050` prevents degradation as archive grows |
| Single article slug lookup | `Index Scan using idx_articles_slug` | 1.266 ms | 1.305 ms | 2 shared hit | Healthy; duplicate `idx_articles_slug` dropped in `050` in favor of unique constraint index |

---

## 3. `SELECT *` Projection Audit

Static scan across `src/` identified **42 `.select("*")` occurrences**:
- **40 data-fetching `.select("*")` calls** (concentrated in `src/domains/*/repositories/*`, `src/lib/repositoryService.ts`, `src/components/media/MediaUploadModal.tsx:67`, `src/lib/actions/homepageCmsActions.ts`, `src/lib/actions/globalSettingsActions.ts:165`, `src/store/CmsContext.tsx`, and `src/lib/actions/notificationActions.ts`).
- **2 count-only `{ count: "exact", head: true }` calls** (zero row payload transferred).

All public high-traffic paths in `src/lib/queries/publicContent.ts` now use **explicit narrow column projections** (`PUBLIC_ARTICLE_CARD_SELECT`, narrow category/settings/navigation/ad/magazine/sitemap projections) and never run `SELECT *`.

Remaining internal admin/repository `.select("*")` calls are tracked as incremental non-breaking cleanup so deferred Chaupal/Magazine domains are untouched.

---

## 4. Prepared Optimization Migrations (Verified in Docker Postgres 17)

### Migration `050`: `20261222000003_050_performance_indexes_and_rls_cleanup.sql`
- **Status**: Verified locally (apply + idempotency + rollback); **Pending prod approval**.
- Adds **15 hot-path & foreign-key indexes**:
  - `idx_articles_status_created_at`, `idx_articles_published_featured`, `idx_articles_published_category`
  - `idx_comments_user_id`, `idx_bookmarks_article_id`, `idx_bookmarks_chaupal_post_id`
  - `idx_chaupal_posts_author_id`, `idx_chaupal_posts_group_id`, `idx_chaupal_groups_owner_id`, `idx_chaupal_group_members_group_id`, `idx_chaupal_group_members_user_id`
  - `idx_magazine_issues_created_by`, `idx_magazine_issues_updated_by`
  - `idx_media_assets_folder_id`, `idx_media_assets_uploaded_by`
- Drops duplicate redundant indexes: `idx_articles_slug` and `idx_magazine_issues_slug` (already backed by `UNIQUE` constraint indexes).

### Migration `051`: `20261224000001_051_rls_initplan_and_perf_hardening.sql`
- **Status**: Verified locally (apply + re-run idempotency + assertions + rollback); **Pending prod approval**.
- **Rollback**: `supabase/rollbacks/20261224000001_051_rollback.sql` (symmetrically restores all 4 `articles` RLS policies, drops both indexes, drops RPC).
- Changes:
  1. **`public.get_public_category_counts()`**: `STABLE SECURITY DEFINER SET search_path = public` SQL aggregate returning `(category_id, article_count)` for `status = 'Published'` rows only (`GRANT EXECUTE` to `anon, authenticated, service_role`). Eliminates downloading every Published article row to compute category counts (switch `getCachedPublicCategories()` to call this RPC with fallback *after* `051` is applied in prod).
  2. **`auth_rls_initplan` optimization on `public.articles`**: Wraps `auth.uid()` as `(SELECT auth.uid())` across `articles_select`, `articles_insert`, `articles_update`, and `articles_delete` so PostgreSQL evaluates the JWT claim once per statement instead of per row.
  3. **Partial / covering indexes**:
     - `idx_contact_messages_status_created` on `(status, created_at DESC)` for admin triage queue sorting.
     - `idx_notif_unread_broadcast` partial index on `(created_at DESC) WHERE is_read = FALSE AND target_user IS NULL`.

### Verification Evidence (Isolated Docker `postgres:17-alpine`)
- Executed sequence: bootstrap exact schema → `048` → `049` → `050` → `051` → re-run `051` (idempotency) → assertions → `051_rollback` → `050_rollback` → `049_rollback` → `048_rollback`.
- Assertions passed:
  - `ALL_MIGRATION_AND_RLS_ASSERTIONS_PASSED`
  - `MIGRATION_051_ASSERTIONS_PASSED` (`get_public_category_counts()` returned `1` Published article, ignoring Drafts; `articles_select` confirmed `(SELECT auth.uid())`; `anon` restricted to 1 Published row; `Editor` sees 2 rows; both indexes present).
  - Post-rollback `rpc_remaining = 0`; synthetic records intact (`profiles=8, articles=2, settings=2, storage_objects=4`).

---

## 5. Production Backup Prerequisite

Supabase project `fbvffiotmlxypxmtlrsz` is on the **Free plan** (no self-service daily backups or PITR, 0 branches). Before running `048 → 049 → 050 → 051` in production, take a verified `pg_dump` schema+data backup and Storage inventory snapshot.
