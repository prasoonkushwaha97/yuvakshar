-- Rollback for Migration 066 (preserves all AD01-AD08 metrics; only narrows constraint back if no AD09-AD11 rows exist)
BEGIN;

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
  IF p_slot_id NOT IN ('AD01','AD02','AD03','AD04','AD05','AD06','AD07','AD08') THEN
    RETURN false;
  END IF;
  IF p_event_type NOT IN ('impression', 'viewable', 'click') THEN
    RETURN false;
  END IF;

  INSERT INTO public.ad_metric_daily (campaign_id, slot_id, metric_date, impressions, viewable_impressions, clicks, updated_at)
  VALUES (
    p_campaign_id, p_slot_id, v_today,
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
