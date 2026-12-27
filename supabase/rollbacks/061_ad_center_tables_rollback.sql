-- Rollback SQL for Migration 061 (ad_center_advertisers & ad_center_campaigns)
-- Do NOT execute without explicit owner approval.

BEGIN;

DROP POLICY IF EXISTS "ad_center_campaigns_public_read_active" ON public.ad_center_campaigns;
DROP POLICY IF EXISTS "ad_center_campaigns_admin_all" ON public.ad_center_campaigns;
DROP POLICY IF EXISTS "ad_center_advertisers_admin_all" ON public.ad_center_advertisers;

DROP INDEX IF EXISTS public.idx_ad_center_campaigns_slot_status;

DROP TABLE IF EXISTS public.ad_center_campaigns;
DROP TABLE IF EXISTS public.ad_center_advertisers;

COMMIT;
