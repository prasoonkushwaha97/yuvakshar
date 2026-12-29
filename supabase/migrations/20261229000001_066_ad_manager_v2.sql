-- Migration 066: Yuvakshar Ad Manager 2.0 (AD09-AD11 Analytics & Optional Business Records)
-- Strictly additive & backward-compatible. Rehearse on staging BEFORE production approval.
BEGIN;

-- 1. Widen ad_metric_daily slot_id check constraint to include AD09, AD10, AD11
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'ad_metric_daily'
  ) THEN
    ALTER TABLE public.ad_metric_daily DROP CONSTRAINT IF EXISTS ad_metric_daily_slot_id_check;
    ALTER TABLE public.ad_metric_daily
      ADD CONSTRAINT ad_metric_daily_slot_id_check
      CHECK (slot_id IN ('AD01','AD02','AD03','AD04','AD05','AD06','AD07','AD08','AD09','AD10','AD11'));
  END IF;
END;
$$;

-- 2. Widen ad_center_campaigns slot_id check constraint if table exists
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'ad_center_campaigns'
  ) THEN
    ALTER TABLE public.ad_center_campaigns DROP CONSTRAINT IF EXISTS ad_center_campaigns_slot_id_check;
    ALTER TABLE public.ad_center_campaigns
      ADD CONSTRAINT ad_center_campaigns_slot_id_check
      CHECK (slot_id IN ('AD01','AD02','AD03','AD04','AD05','AD06','AD07','AD08','AD09','AD10','AD11'));
  END IF;
END;
$$;

-- 3. Update atomic analytics RPC to accept AD01-AD11
CREATE OR REPLACE FUNCTION public.record_ad_event_atomic(
  p_campaign_id text,
  p_slot_id text,
  p_event_type text,
  p_dedup_key text DEFAULT NULL,
  p_dedup_ttl_seconds integer DEFAULT 60
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_inserted integer := 1;
BEGIN
  IF p_campaign_id IS NULL OR length(trim(p_campaign_id)) = 0 OR length(p_campaign_id) > 80 THEN
    RETURN false;
  END IF;
  IF p_slot_id NOT IN ('AD01','AD02','AD03','AD04','AD05','AD06','AD07','AD08','AD09','AD10','AD11') THEN
    RETURN false;
  END IF;
  IF p_event_type NOT IN ('impression', 'viewable', 'click') THEN
    RETURN false;
  END IF;

  DELETE FROM public.ad_event_dedup
  WHERE dedup_key IN (
    SELECT dedup_key FROM public.ad_event_dedup
    WHERE expires_at < now()
    LIMIT 200
  );

  IF p_dedup_key IS NOT NULL AND length(trim(p_dedup_key)) > 0 THEN
    INSERT INTO public.ad_event_dedup (dedup_key, expires_at)
    VALUES (left(p_dedup_key, 160), now() + make_interval(secs => GREATEST(10, LEAST(86400, COALESCE(p_dedup_ttl_seconds, 60)))))
    ON CONFLICT (dedup_key) DO NOTHING;

    GET DIAGNOSTICS v_inserted = ROW_COUNT;
    IF v_inserted = 0 THEN
      RETURN false;
    END IF;
  END IF;

  INSERT INTO public.ad_metric_daily (campaign_id, slot_id, metric_date, impressions, viewable_impressions, clicks, updated_at)
  VALUES (
    p_campaign_id,
    p_slot_id,
    v_today,
    CASE WHEN p_event_type = 'impression' THEN 1 ELSE 0 END,
    CASE WHEN p_event_type = 'viewable' THEN 1 ELSE 0 END,
    CASE WHEN p_event_type = 'click' THEN 1 ELSE 0 END,
    now()
  )
  ON CONFLICT (campaign_id, slot_id, metric_date)
  DO UPDATE SET
    impressions = public.ad_metric_daily.impressions + EXCLUDED.impressions,
    viewable_impressions = public.ad_metric_daily.viewable_impressions + EXCLUDED.viewable_impressions,
    clicks = public.ad_metric_daily.clicks + EXCLUDED.clicks,
    updated_at = now();

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.record_ad_event_atomic(text, text, text, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_ad_event_atomic(text, text, text, text, integer) TO service_role;

COMMIT;
