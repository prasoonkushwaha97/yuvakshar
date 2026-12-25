-- =============================================================================
-- Migration 051: Database Performance Hardening & Category Count RPC
-- Status: PREPARED FOR OWNER REVIEW — DO NOT APPLY TO PRODUCTION WITHOUT APPROVAL
-- Project: Yuvakshar (fbvffiotmlxypxmtlrsz)
-- Generated: 2026-12-25
-- =============================================================================
-- Summary:
--   1. Add fast SQL aggregate RPC public.get_public_category_counts() so public
--      category pages and header menus avoid downloading all Published articles rows.
--   2. Consolidate redundant auth.uid() -> (select auth.uid()) on hot-path policies
--      to address Supabase Performance Advisor auth_rls_initplan lints.
--   3. Add covering index for contact_messages status/created_at admin queue sorting
--      and notifications unread broadcast lookup.
-- =============================================================================

BEGIN;

-- 1. Fast Published-only category counts RPC (zero draft leakage, single aggregate scan)
CREATE OR REPLACE FUNCTION public.get_public_category_counts()
RETURNS TABLE(category_id uuid, article_count bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT a.category_id, COUNT(*)::bigint AS article_count
  FROM public.articles a
  WHERE a.status = 'Published'
    AND a.category_id IS NOT NULL
  GROUP BY a.category_id;
$$;

REVOKE ALL ON FUNCTION public.get_public_category_counts() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_category_counts() TO anon, authenticated, service_role;

-- 2. Rewrite hot-path articles RLS policies to evaluate auth.uid()/auth.role() once per statement
DROP POLICY IF EXISTS "articles_select" ON public.articles;
CREATE POLICY "articles_select"
  ON public.articles
  FOR SELECT
  USING (
    status = 'Published'
    OR author_id = (SELECT auth.uid())
    OR public.auth_has_any_role(ARRAY['founder', 'admin', 'editor'])
  );

DROP POLICY IF EXISTS "articles_insert" ON public.articles;
CREATE POLICY "articles_insert"
  ON public.articles
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (
      (SELECT auth.uid()) = author_id
      AND status = ANY (ARRAY['Draft', 'Submitted'])
    )
    OR public.auth_has_any_role(ARRAY['founder', 'admin', 'editor'])
  );

DROP POLICY IF EXISTS "articles_update" ON public.articles;
CREATE POLICY "articles_update"
  ON public.articles
  FOR UPDATE
  TO authenticated
  USING (
    (
      author_id = (SELECT auth.uid())
      AND status = ANY (ARRAY['Draft', 'Submitted', 'Revision Requested'])
    )
    OR public.auth_has_any_role(ARRAY['founder', 'admin', 'editor'])
  )
  WITH CHECK (
    (
      author_id = (SELECT auth.uid())
      AND status = ANY (ARRAY['Draft', 'Submitted', 'Revision Requested'])
    )
    OR public.auth_has_any_role(ARRAY['founder', 'admin', 'editor'])
  );

DROP POLICY IF EXISTS "articles_delete" ON public.articles;
CREATE POLICY "articles_delete"
  ON public.articles
  FOR DELETE
  TO authenticated
  USING (
    (author_id = (SELECT auth.uid()) AND status = 'Draft')
    OR public.auth_has_any_role(ARRAY['founder', 'admin'])
  );

-- 3. Admin queue & notification partial indexes
CREATE INDEX IF NOT EXISTS idx_contact_messages_status_created
  ON public.contact_messages (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notif_unread_broadcast
  ON public.notifications (created_at DESC)
  WHERE is_read = FALSE AND target_user IS NULL;

COMMIT;
