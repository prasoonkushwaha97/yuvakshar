-- Rollback for Migration 059 (safe, non-destructive)
BEGIN;

DROP INDEX IF EXISTS public.idx_workflow_history_article_created;
DROP INDEX IF EXISTS public.idx_governance_audit_logs_created;
DROP INDEX IF EXISTS public.idx_moderation_reports_status_created;
DROP INDEX IF EXISTS public.idx_contact_messages_status_created;
DROP INDEX IF EXISTS public.idx_articles_scheduled_for;
DROP INDEX IF EXISTS public.idx_articles_status_updated_at;

DO $$
DECLARE
  v_table text;
  v_tables text[] := ARRAY['articles', 'notifications', 'moderation_reports', 'contact_messages'];
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH v_table IN ARRAY v_tables LOOP
      IF EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = v_table
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime DROP TABLE public.%I', v_table);
      END IF;
    END LOOP;
  END IF;
END $$;

COMMIT;
