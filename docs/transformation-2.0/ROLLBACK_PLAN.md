# Yuvakshar Transformation 2.0 — Rollback Plan

## Immediate Zero-Downtime Emergency Controls
- **Advertising Kill Switch**: Toggle `Emergency Pause (OFF)` in `/admin/cms/ads` (`setAdGlobalEnabled(false)`). All `PublicAdSlot` components immediately render `null`.
- **Code Rollback**: Revert the Transformation 2.0 squash-merge commit on `main` and redeploy via Vercel.
- **Author Attribution Rollback**: [`supabase/rollbacks/061_author_attribution_rollback.sql`](../../supabase/rollbacks/061_author_attribution_rollback.sql) reverts strictly the 99 historically `NULL`-author articles back to `NULL` without affecting the 5 other-author articles or the 2 pre-existing `@yuvakshar` articles.
- **Optional Migration 061 Rollback**: [`supabase/rollbacks/061_ad_center_tables_rollback.sql`](../../supabase/rollbacks/061_ad_center_tables_rollback.sql) cleanly drops only the additive tables/policies/indexes created by migration 061.
