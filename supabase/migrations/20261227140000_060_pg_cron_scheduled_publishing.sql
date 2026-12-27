-- Migration 060: Cost-Free 1-Minute Server-Side Scheduled Article Publishing via Supabase pg_cron
-- Strictly NON-DESTRUCTIVE and IDEMPOTENT.
-- Enables minute-precision publishing directly inside PostgreSQL with zero Vercel Hobby cron limits,
-- zero external services, and zero HTTP secrets. Public Next.js ISR (60s) picks up newly published rows
-- automatically, while Supabase Realtime notifies connected CMS 2.0 desks immediately.
-- Test on staging (cfddnlpvhxvjdkpquzzm) FIRST; requires explicit owner approval before production.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pg_cron;

CREATE OR REPLACE FUNCTION public.publish_due_scheduled_articles()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row record;
  v_count integer := 0;
BEGIN
  FOR v_row IN
    SELECT id, slug
    FROM public.articles
    WHERE status = 'Scheduled'
      AND scheduled_for IS NOT NULL
      AND scheduled_for <= now()
    ORDER BY scheduled_for ASC
    LIMIT 50
    FOR UPDATE SKIP LOCKED
  LOOP
    UPDATE public.articles
    SET status = 'Published',
        updated_at = now()
    WHERE id = v_row.id
      AND status = 'Scheduled';

    IF FOUND THEN
      v_count := v_count + 1;
      INSERT INTO public.workflow_history (article_id, old_status, new_status, notes)
      VALUES (v_row.id, 'Scheduled', 'Published', 'Auto-published by pg_cron minute scheduler');
    END IF;
  END LOOP;

  RETURN v_count;
END;
$$;

-- Lock down EXECUTE strictly so anon/authenticated callers cannot trigger it directly
REVOKE ALL ON FUNCTION public.publish_due_scheduled_articles() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.publish_due_scheduled_articles() TO postgres, service_role;

-- Schedule idempotently every minute (* * * * *)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'yuvakshar-publish-scheduled-articles') THEN
      PERFORM cron.unschedule('yuvakshar-publish-scheduled-articles');
    END IF;
    PERFORM cron.schedule(
      'yuvakshar-publish-scheduled-articles',
      '* * * * *',
      $job$SELECT public.publish_due_scheduled_articles();$job$
    );
  END IF;
END $$;

COMMIT;
