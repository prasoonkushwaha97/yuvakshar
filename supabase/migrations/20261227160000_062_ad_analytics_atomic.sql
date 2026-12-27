-- Migration 062: Atomic, concurrency-safe first-party ad analytics tables & RPC
-- Separates high-frequency ad analytics writes from site_settings (ad_center_config),
-- preventing lost updates, admin config overwrites, and full-site cache revalidation.
-- Additive and non-destructive. Safe to test on staging before prod approval.

BEGIN;

CREATE TABLE IF NOT EXISTS public.ad_metric_daily (
  campaign_id text NOT NULL,
  slot_id text NOT NULL CHECK (slot_id IN ('AD01', 'AD02', 'AD03', 'AD04', 'AD05', 'AD06', 'AD07', 'AD08')),
  metric_date date NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Kolkata')::date),
  impressions bigint NOT NULL DEFAULT 0,
  viewable_impressions bigint NOT NULL DEFAULT 0,
  clicks bigint NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (campaign_id, slot_id, metric_date)
);

CREATE TABLE IF NOT EXISTS public.ad_event_dedup (
  dedup_key text PRIMARY KEY,
  expires_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ad_event_dedup_expires_at
  ON public.ad_event_dedup (expires_at);

ALTER TABLE public.ad_metric_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_event_dedup ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ad_metric_daily_admin_read" ON public.ad_metric_daily;
CREATE POLICY "ad_metric_daily_admin_read"
  ON public.ad_metric_daily
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND p.role IN ('Founder', 'Admin')
    )
  );

-- No direct client writes allowed to ad_metric_daily or ad_event_dedup.
-- All writes go through server-side service role calling record_ad_event_atomic().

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
  IF p_slot_id NOT IN ('AD01', 'AD02', 'AD03', 'AD04', 'AD05', 'AD06', 'AD07', 'AD08') THEN
    RETURN false;
  END IF;
  IF p_event_type NOT IN ('impression', 'viewable', 'click') THEN
    RETURN false;
  END IF;

  -- Clean expired dedup keys opportunistically (bounded)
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
