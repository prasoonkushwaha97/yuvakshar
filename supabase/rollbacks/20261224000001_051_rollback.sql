-- Rollback for Migration 051
BEGIN;

DROP INDEX IF EXISTS public.idx_contact_messages_status_created;
DROP INDEX IF EXISTS public.idx_notif_unread_broadcast;
DROP FUNCTION IF EXISTS public.get_public_category_counts();

-- Restore prior articles policies (preserving canonical role checks)
DROP POLICY IF EXISTS "articles_select" ON public.articles;
CREATE POLICY "articles_select"
  ON public.articles
  FOR SELECT
  USING (
    status = 'Published'
    OR author_id = auth.uid()
    OR public.auth_has_any_role(ARRAY['founder', 'admin', 'editor'])
  );

DROP POLICY IF EXISTS "articles_insert" ON public.articles;
CREATE POLICY "articles_insert"
  ON public.articles
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (
      auth.uid() = author_id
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
      author_id = auth.uid()
      AND status = ANY (ARRAY['Draft', 'Submitted', 'Revision Requested'])
    )
    OR public.auth_has_any_role(ARRAY['founder', 'admin', 'editor'])
  )
  WITH CHECK (
    (
      author_id = auth.uid()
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
    (author_id = auth.uid() AND status = 'Draft')
    OR public.auth_has_any_role(ARRAY['founder', 'admin'])
  );

COMMIT;
