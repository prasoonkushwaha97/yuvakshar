-- ============================================================================
-- Migration 069: Writing Studio Public & Private Editorial Metadata
-- Applied to production Supabase (fbvffiotmlxypxmtlrsz) as version 20261230001256.
-- Kept idempotent (IF NOT EXISTS / DROP POLICY IF EXISTS) for repository parity.
-- ============================================================================

-- 1. Public-safe editorial metadata columns on public.articles
ALTER TABLE public.articles
  ADD COLUMN IF NOT EXISTS article_type text NOT NULL DEFAULT 'article'
    CHECK (article_type IN (
      'article', 'news', 'report', 'analysis', 'opinion',
      'editorial', 'feature', 'interview', 'fact_check'
    )),
  ADD COLUMN IF NOT EXISTS cover_alt text,
  ADD COLUMN IF NOT EXISTS cover_caption text,
  ADD COLUMN IF NOT EXISTS cover_credit text,
  ADD COLUMN IF NOT EXISTS cover_source text,
  ADD COLUMN IF NOT EXISTS public_references text;

-- 2. Private internal editorial metadata in a SEPARATE RLS-protected table
--    so private notes and internal checklists can NEVER leak into public
--    SELECT queries, APIs, sitemaps, or ArticleContent.
CREATE TABLE IF NOT EXISTS public.article_editorial_meta (
  article_id uuid PRIMARY KEY REFERENCES public.articles(id) ON DELETE CASCADE,
  private_notes text NOT NULL DEFAULT '',
  checklist jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.article_editorial_meta ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.article_editorial_meta FROM anon;
REVOKE ALL ON TABLE public.article_editorial_meta FROM public;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.article_editorial_meta TO authenticated;

-- 3. Strict authenticated-only RLS policies using auth_has_any_role()
DROP POLICY IF EXISTS "article_editorial_meta_select" ON public.article_editorial_meta;
CREATE POLICY "article_editorial_meta_select"
  ON public.article_editorial_meta
  FOR SELECT
  TO authenticated
  USING (
    public.auth_has_any_role(ARRAY['founder', 'admin', 'editor'])
    OR EXISTS (
      SELECT 1 FROM public.articles a
      WHERE a.id = article_editorial_meta.article_id
        AND a.author_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "article_editorial_meta_insert" ON public.article_editorial_meta;
CREATE POLICY "article_editorial_meta_insert"
  ON public.article_editorial_meta
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.auth_has_any_role(ARRAY['founder', 'admin', 'editor'])
    OR EXISTS (
      SELECT 1 FROM public.articles a
      WHERE a.id = article_editorial_meta.article_id
        AND a.author_id = (SELECT auth.uid())
        AND a.status IN ('Draft', 'Revision Requested')
    )
  );

DROP POLICY IF EXISTS "article_editorial_meta_update" ON public.article_editorial_meta;
CREATE POLICY "article_editorial_meta_update"
  ON public.article_editorial_meta
  FOR UPDATE
  TO authenticated
  USING (
    public.auth_has_any_role(ARRAY['founder', 'admin', 'editor'])
    OR EXISTS (
      SELECT 1 FROM public.articles a
      WHERE a.id = article_editorial_meta.article_id
        AND a.author_id = (SELECT auth.uid())
        AND a.status IN ('Draft', 'Revision Requested')
    )
  )
  WITH CHECK (
    public.auth_has_any_role(ARRAY['founder', 'admin', 'editor'])
    OR EXISTS (
      SELECT 1 FROM public.articles a
      WHERE a.id = article_editorial_meta.article_id
        AND a.author_id = (SELECT auth.uid())
        AND a.status IN ('Draft', 'Revision Requested')
    )
  );

DROP POLICY IF EXISTS "article_editorial_meta_delete" ON public.article_editorial_meta;
CREATE POLICY "article_editorial_meta_delete"
  ON public.article_editorial_meta
  FOR DELETE
  TO authenticated
  USING (
    public.auth_has_any_role(ARRAY['founder', 'admin'])
    OR EXISTS (
      SELECT 1 FROM public.articles a
      WHERE a.id = article_editorial_meta.article_id
        AND a.author_id = (SELECT auth.uid())
        AND a.status = 'Draft'
    )
  );
