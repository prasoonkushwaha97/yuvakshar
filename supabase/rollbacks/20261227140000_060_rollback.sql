-- Rollback for Migration 060 (safe, non-destructive)
-- Unschedules the pg_cron job and removes the helper function without touching articles or history rows.
-- Leaves pg_cron extension installed in case other Supabase jobs use it.

BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'yuvakshar-publish-scheduled-articles') THEN
      PERFORM cron.unschedule('yuvakshar-publish-scheduled-articles');
    END IF;
  END IF;
END $$;

DROP FUNCTION IF EXISTS public.publish_due_scheduled_articles();

COMMIT;
