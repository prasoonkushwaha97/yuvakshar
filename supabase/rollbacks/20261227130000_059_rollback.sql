-- Full Rollback for Migration 059 (restores prior RLS policies, indexes, and Realtime publication)
-- Verified against production pg_policies snapshot on fbvffiotmlxypxmtlrsz (2026-12-27).
-- WARNING: Restoring the legacy policies below reintroduces pre-059 gaps (missing Founder access on
-- audit_logs/security_events/analytics_events, legacy role names on contact_messages, and permissive
-- public site_settings SELECT). Use only if reverting migration 059 due to an unexpected regression.

BEGIN;

-- 1. Drop policies added by migration 059 and restore exact pre-059 policies
DROP POLICY IF EXISTS "audit_logs_staff_select" ON public.audit_logs;
DROP POLICY IF EXISTS "Allow admin all access to audit_logs" ON public.audit_logs;
CREATE POLICY "Allow admin all access to audit_logs"
  ON public.audit_logs FOR ALL TO public
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role = ANY (ARRAY['Admin'::text, 'Superadmin'::text])
    )
  );

DROP POLICY IF EXISTS "security_events_staff_select" ON public.security_events;
DROP POLICY IF EXISTS "Allow admin all access to security_events" ON public.security_events;
CREATE POLICY "Allow admin all access to security_events"
  ON public.security_events FOR ALL TO public
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role = ANY (ARRAY['Admin'::text, 'Superadmin'::text])
    )
  );

DROP POLICY IF EXISTS "analytics_events_staff_select" ON public.analytics_events;
DROP POLICY IF EXISTS "Allow admin all access to analytics_events" ON public.analytics_events;
CREATE POLICY "Allow admin all access to analytics_events"
  ON public.analytics_events FOR SELECT TO public
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role = ANY (ARRAY['Admin'::text, 'Superadmin'::text])
    )
  );

DROP POLICY IF EXISTS "contact_messages_admin_all" ON public.contact_messages;
DROP POLICY IF EXISTS "Contact messages manageable by staff" ON public.contact_messages;
CREATE POLICY "Contact messages manageable by staff"
  ON public.contact_messages FOR ALL TO public
  USING (
    (SELECT profiles.role FROM public.profiles WHERE profiles.id = auth.uid())
      = ANY (ARRAY['Super Admin'::text, 'Editor-in-Chief'::text, 'Managing Editor'::text, 'Section Editor'::text])
  );

DROP POLICY IF EXISTS "Public can read site settings" ON public.site_settings;
CREATE POLICY "Public can read site settings"
  ON public.site_settings FOR SELECT TO public
  USING (true);

DROP POLICY IF EXISTS "Site settings are viewable by everyone" ON public.site_settings;
CREATE POLICY "Site settings are viewable by everyone"
  ON public.site_settings FOR SELECT TO public
  USING (true);

-- 2. Drop only the 5 new indexes created by migration 059
DROP INDEX IF EXISTS public.idx_workflow_history_article_created;
DROP INDEX IF EXISTS public.idx_moderation_reports_status_created;
DROP INDEX IF EXISTS public.idx_contact_messages_status_created;
DROP INDEX IF EXISTS public.idx_articles_scheduled_for;
DROP INDEX IF EXISTS public.idx_articles_status_updated_at;

-- 3. Remove the 4 tables added to supabase_realtime by migration 059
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
