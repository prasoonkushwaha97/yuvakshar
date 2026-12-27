-- Migration 057: Zero-Cost Distributed PostgreSQL Auth Rate Limiting
-- Non-destructive. Uses atomic INSERT ... ON CONFLICT DO UPDATE with automatic
-- bounded cleanup and SHA-256 hashed keys (zero raw emails or IPs retained).
BEGIN;

CREATE TABLE IF NOT EXISTS public.auth_rate_limits (
  bucket_key text PRIMARY KEY,
  attempt_count integer NOT NULL DEFAULT 1,
  window_start timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_auth_rate_limits_expires_at
  ON public.auth_rate_limits (expires_at);

-- Lock down table: service_role only (no client/anon/authenticated access)
ALTER TABLE public.auth_rate_limits ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.auth_rate_limits FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.auth_rate_limits TO service_role;

CREATE OR REPLACE FUNCTION public.consume_auth_rate_limit(
  p_bucket_key text,
  p_limit integer,
  p_window_seconds integer
)
RETURNS TABLE (
  allowed boolean,
  attempt_count integer,
  retry_after_seconds integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now timestamptz := now();
  v_window_interval interval := make_interval(secs => GREATEST(1, LEAST(p_window_seconds, 86400)));
  v_limit integer := GREATEST(1, LEAST(p_limit, 1000));
  v_count integer;
  v_expires timestamptz;
BEGIN
  IF p_bucket_key IS NULL OR length(trim(p_bucket_key)) < 4 OR length(p_bucket_key) > 128 THEN
    RAISE EXCEPTION 'Invalid rate limit bucket key';
  END IF;

  -- Bounded opportunistic cleanup (zero cron cost, zero table bloat)
  DELETE FROM public.auth_rate_limits
  WHERE bucket_key IN (
    SELECT arl.bucket_key
    FROM public.auth_rate_limits arl
    WHERE arl.expires_at < v_now
    LIMIT 50
  );

  INSERT INTO public.auth_rate_limits (bucket_key, attempt_count, window_start, expires_at)
  VALUES (p_bucket_key, 1, v_now, v_now + v_window_interval)
  ON CONFLICT (bucket_key) DO UPDATE SET
    attempt_count = CASE
      WHEN public.auth_rate_limits.expires_at <= v_now THEN 1
      ELSE public.auth_rate_limits.attempt_count + 1
    END,
    window_start = CASE
      WHEN public.auth_rate_limits.expires_at <= v_now THEN v_now
      ELSE public.auth_rate_limits.window_start
    END,
    expires_at = CASE
      WHEN public.auth_rate_limits.expires_at <= v_now THEN v_now + v_window_interval
      ELSE public.auth_rate_limits.expires_at
    END
  RETURNING public.auth_rate_limits.attempt_count, public.auth_rate_limits.expires_at
  INTO v_count, v_expires;

  allowed := (v_count <= v_limit);
  attempt_count := v_count;
  retry_after_seconds := CASE
    WHEN v_count <= v_limit THEN 0
    ELSE GREATEST(1, CEIL(EXTRACT(EPOCH FROM (v_expires - v_now)))::integer)
  END;
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_auth_rate_limit(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_auth_rate_limit(text, integer, integer) TO service_role;

COMMIT;
