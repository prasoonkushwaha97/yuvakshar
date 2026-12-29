-- ============================================================================
-- FINAL REVIEWED PROPOSAL — DO NOT APPLY TO PRODUCTION WITHOUT OWNER APPROVAL
-- File: docs/proposals/069_writing_studio_metadata_proposal.sql
-- Verified against production Supabase (fbvffiotmlxypxmtlrsz) on 2026-12-29:
--   - public.auth_has_any_role(text[]) EXISTS and is used by articles_* RLS
--   - public.articles.article_type DOES NOT EXIST (no conflict)
--   - public.article_editorial_meta DOES NOT EXIST (no conflict)
--   - 0 public views reference public.articles (no automatic column leak)
-- ============================================================================

-- 1. Public-safe editorial metadata columns on public.articles
ALTER TABLE public.articles
  ADD COLUMN IF NOT EXISTS article_type text NOT NULL DEFAULT 'article'
    CHECK (article_type IN (
      'article','news','report','analysis','opinion',
      'editorial','feature','interview','fact_check'
    )),
  ADD COLUMN IF NOT EXISTS cover_alt text,
  ADD COLUMN IF NOT EXISTS cover_caption text,
  ADD COLUMN IF NOT EXISTS cover_credit text,
  ADD COLUMN IF NOT EXISTS cover_source text,
  ADD COLUMN IF NOT EXISTS public_references text;

-- 2. Private internal editorial metadata in a SEPARATE RLS-protected table
--    so private notes, confidential references, and internal checklists can
--    NEVER leak into public SELECT queries, APIs, sitemaps, or exports.
CREATE TABLE IF NOT EXISTS public.article_editorial_meta (
  article_id uuid PRIMARY KEY REFERENCES public.articles(id) ON DELETE CASCADE,
  private_notes text NOT NULL DEFAULT '',
  checklist jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.article_editorial_meta ENABLE ROW LEVEL SECURITY;

-- Explicitly deny anonymous/public access at the privilege layer as well as RLS
REVOKE ALL ON public.article_editorial_meta FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.article_editorial_meta TO authenticated;

-- Reuse production helper public.auth_has_any_role() matching articles_* policies
CREATE POLICY "article_editorial_meta_select"
  ON public.article_editorial_meta
  FOR SELECT
  USING (
    auth_has_any_role(ARRAY['founder'::text, 'admin'::text, 'editor'::text])
    OR EXISTS (
      SELECT 1 FROM public.articles a
      WHERE a.id = article_editorial_meta.article_id
        AND a.author_id = auth.uid()
    )
  );

CREATE POLICY "article_editorial_meta_insert"
  ON public.article_editorial_meta
  FOR INSERT
  WITH CHECK (
    auth_has_any_role(ARRAY['founder'::text, 'admin'::text, 'editor'::text])
    OR EXISTS (
      SELECT 1 FROM public.articles a
      WHERE a.id = article_editorial_meta.article_id
        AND a.author_id = auth.uid()
        AND a.status IN ('Draft', 'Revision Requested')
    )
  );

CREATE POLICY "article_editorial_meta_update"
  ON public.article_editorial_meta
  FOR UPDATE
  USING (
    auth_has_any_role(ARRAY['founder'::text, 'admin'::text, 'editor'::text])
    OR EXISTS (
      SELECT 1 FROM public.articles a
      WHERE a.id = article_editorial_meta.article_id
        AND a.author_id = auth.uid()
        AND a.status IN ('Draft', 'Revision Requested')
    )
  )
  WITH CHECK (
    auth_has_any_role(ARRAY['founder'::text, 'admin'::text, 'editor'::text])
    OR EXISTS (
      SELECT 1 FROM public.articles a
      WHERE a.id = article_editorial_meta.article_id
        AND a.author_id = auth.uid()
        AND a.status IN ('Draft', 'Revision Requested')
    )
  );

CREATE POLICY "article_editorial_meta_delete"
  ON public.article_editorial_meta
  FOR DELETE
  USING (
    auth_has_any_role(ARRAY['founder'::text, 'admin'::text])
    OR EXISTS (
      SELECT 1 FROM public.articles a
      WHERE a.id = article_editorial_meta.article_id
        AND a.author_id = auth.uid()
        AND a.status = 'Draft'
    )
  );

-- ============================================================================
-- ROLLBACK SQL (Only if migration is later reverted)
-- ============================================================================
-- DROP TABLE IF EXISTS public.article_editorial_meta;
-- ALTER TABLE public.articles
--   DROP COLUMN IF EXISTS public_references,
--   DROP COLUMN IF EXISTS cover_source,
--   DROP COLUMN IF EXISTS cover_credit,
--   DROP COLUMN IF EXISTS cover_caption,
--   DROP COLUMN IF EXISTS cover_alt,
--   DROP COLUMN IF EXISTS article_type;
