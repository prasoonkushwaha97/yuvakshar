-- Migration 059: Yuvakshar Newsroom CMS 2.0 — Realtime Publication, RLS Fixes & Performance Indexes
-- Strictly NON-DESTRUCTIVE and IDEMPOTENT. Does NOT drop tables, truncate data, or alter user accounts.
-- Apply to staging (cfddnlpvhxvjdkpquzzm) for verification FIRST; requires explicit owner approval for production.
-- Pre-checks verified on production (fbvffiotmlxypxmtlrsz):
--   - public.auth_has_any_role(role_slugs text[]) exists
--   - public.site_settings has 8 rows, ALL is_public = true, and retains "Public Site Settings are viewable by everyone" (is_public = true)
--   - idx_governance_audit_created already exists on governance_audit_logs (omitted here to avoid duplicate index)

BEGIN;

-- 1. Fix missing Founder access in audit_logs, security_events, and analytics_events RLS
DROP POLICY IF EXISTS "Allow admin all access to audit_logs" ON public.audit_logs;
DROP POLICY IF EXISTS "audit_logs_staff_select" ON public.audit_logs;
CREATE POLICY "audit_logs_staff_select"
  ON public.audit_logs FOR SELECT TO authenticated
  USING (public.auth_has_any_role(ARRAY['founder', 'admin']));

DROP POLICY IF EXISTS "Allow admin all access to security_events" ON public.security_events;
DROP POLICY IF EXISTS "security_events_staff_select" ON public.security_events;
CREATE POLICY "security_events_staff_select"
  ON public.security_events FOR SELECT TO authenticated
  USING (public.auth_has_any_role(ARRAY['founder', 'admin']));

DROP POLICY IF EXISTS "Allow admin all access to analytics_events" ON public.analytics_events;
DROP POLICY IF EXISTS "analytics_events_staff_select" ON public.analytics_events;
CREATE POLICY "analytics_events_staff_select"
  ON public.analytics_events FOR SELECT TO authenticated
  USING (public.auth_has_any_role(ARRAY['founder', 'admin', 'editor']));

-- 2. Fix legacy role list on contact_messages so canonical Founder/Admin can manage them via RLS
DROP POLICY IF EXISTS "Contact messages manageable by staff" ON public.contact_messages;
DROP POLICY IF EXISTS "contact_messages_admin_all" ON public.contact_messages;
CREATE POLICY "contact_messages_admin_all"
  ON public.contact_messages FOR ALL TO authenticated
  USING (public.auth_has_any_role(ARRAY['founder', 'admin']))
  WITH CHECK (public.auth_has_any_role(ARRAY['founder', 'admin']));

-- 3. Restrict public site_settings SELECT strictly to is_public = true
DROP POLICY IF EXISTS "Public can read site settings" ON public.site_settings;
DROP POLICY IF EXISTS "Site settings are viewable by everyone" ON public.site_settings;

-- 4. Guarded supabase_realtime publication additions for CMS 2.0 live synchronization
DO $$
DECLARE
  v_table text;
  v_tables text[] := ARRAY['articles', 'notifications', 'moderation_reports', 'contact_messages'];
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH v_table IN ARRAY v_tables LOOP
      IF EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = v_table
      ) AND NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = v_table
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_table);
      END IF;
    END LOOP;
  END IF;
END $$;

-- 5. Targeted non-duplicate indexes for CMS 2.0 Editorial Desk, Contact Inbox, Moderation Queue & Workflow History
CREATE INDEX IF NOT EXISTS idx_articles_status_updated_at
  ON public.articles (status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_articles_scheduled_for
  ON public.articles (scheduled_for)
  WHERE scheduled_for IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_contact_messages_status_created
  ON public.contact_messages (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_moderation_reports_status_created
  ON public.moderation_reports (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_workflow_history_article_created
  ON public.workflow_history (article_id, created_at DESC);

COMMIT;
