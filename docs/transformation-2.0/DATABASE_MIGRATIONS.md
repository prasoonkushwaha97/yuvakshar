# Yuvakshar Transformation 2.0 — Database Migrations & Rollback

## Executed in Production (`fbvffiotmlxypxmtlrsz`)
- **Author Attribution Correction (Phase 0)**:
  - Reassigned all `99` genuinely authorless articles (`author_id IS NULL`) to official **`युवाक्षर` (`@yuvakshar`, `7a94ff5a-998a-4edf-a1b0-3cf84c0144ff`)**.
  - Verified post-update: `total_articles: 106`, `null_author_id: 0`, `owned_by_yuvakshar: 101`, `owned_by_other_valid_author: 5`.
  - Exact rollback SQL targeting only those 99 UUIDs: [`supabase/rollbacks/061_author_attribution_rollback.sql`](../../supabase/rollbacks/061_author_attribution_rollback.sql).

## Prepared Locally (NOT Applied to Production)
- `supabase/migrations/20261227150000_061_ad_center_tables.sql` — optional dedicated `ad_center_advertisers` and `ad_center_campaigns` tables with strict RLS.
- `supabase/rollbacks/061_ad_center_tables_rollback.sql` — complete rollback SQL.

## Rollback Order
1. Revert application PR commit on `main` (or toggle global advertising OFF in `/admin/cms/ads` immediately).
2. If optional migration 061 was ever applied, execute `061_ad_center_tables_rollback.sql`.
3. To revert Phase 0 author attribution if ever requested, execute `061_author_attribution_rollback.sql`.
