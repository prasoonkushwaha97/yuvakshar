-- Rollback SQL for Migration 062 (ad_metric_daily, ad_event_dedup, record_ad_event_atomic)
-- Do NOT execute without explicit owner approval.

BEGIN;

REVOKE ALL ON FUNCTION public.record_ad_event_atomic(text, text, text, text, integer) FROM service_role;
DROP FUNCTION IF EXISTS public.record_ad_event_atomic(text, text, text, text, integer);

DROP POLICY IF EXISTS "ad_metric_daily_admin_read" ON public.ad_metric_daily;
DROP INDEX IF EXISTS public.idx_ad_event_dedup_expires_at;

DROP TABLE IF EXISTS public.ad_event_dedup;
DROP TABLE IF EXISTS public.ad_metric_daily;

COMMIT;
