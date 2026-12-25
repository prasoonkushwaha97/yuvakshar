-- =============================================================================
-- Migration 049: Schema Reconciliation & Safe Public RPCs
-- Status: PREPARED FOR OWNER REVIEW — DO NOT APPLY TO PRODUCTION WITHOUT APPROVAL
-- Project: Yuvakshar (fbvffiotmlxypxmtlrsz)
-- Generated: 2026-12-22
-- =============================================================================
-- Summary:
--   1. Add optional canonical published_at timestamp to public.articles (backfill from created_at for Published rows).
--   2. Create public.banner_gallery table (referenced by bannerGalleryService.ts) with public read & admin write RLS.
--   3. Add safe atomic increment_article_views / increment_article_likes RPCs (Published rows only).
-- =============================================================================

BEGIN;

-- 1. Canonical published_at column for Google News / editorial scheduling accuracy
ALTER TABLE public.articles
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ DEFAULT NULL;

UPDATE public.articles
SET published_at = created_at
WHERE status = 'Published' AND published_at IS NULL;

-- 2. Reconcile missing banner_gallery table (replaces localStorage-only fallback)
CREATE TABLE IF NOT EXISTS public.banner_gallery (
  id          TEXT PRIMARY KEY,
  title       TEXT NOT NULL,
  category    TEXT NOT NULL DEFAULT 'Abstract',
  image_url   TEXT NOT NULL CHECK (image_url ~ '^https?://|^/'),
  status      TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.banner_gallery ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.banner_gallery FROM PUBLIC;
GRANT SELECT ON public.banner_gallery TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.banner_gallery TO authenticated;
GRANT ALL ON public.banner_gallery TO service_role;

DROP POLICY IF EXISTS "Public can read active banners" ON public.banner_gallery;
DROP POLICY IF EXISTS "Admins can manage banner_gallery" ON public.banner_gallery;

CREATE POLICY "Public can read active banners"
  ON public.banner_gallery
  FOR SELECT
  USING (status = 'active' OR public.auth_has_any_role(ARRAY['founder', 'admin']));

CREATE POLICY "Admins can manage banner_gallery"
  ON public.banner_gallery
  FOR ALL
  TO authenticated
  USING (public.auth_has_any_role(ARRAY['founder', 'admin']))
  WITH CHECK (public.auth_has_any_role(ARRAY['founder', 'admin']));

-- 3. Safe atomic article counter RPCs (Published articles only; never exposes draft IDs)
CREATE OR REPLACE FUNCTION public.increment_article_views(p_article_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.articles
  SET views = COALESCE(views, 0) + 1
  WHERE id = p_article_id
    AND status = 'Published';
END;
$$;

CREATE OR REPLACE FUNCTION public.increment_article_likes(p_article_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.articles
  SET likes = COALESCE(likes, 0) + 1
  WHERE id = p_article_id
    AND status = 'Published';
END;
$$;

REVOKE ALL ON FUNCTION public.increment_article_views(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_article_views(uuid) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.increment_article_likes(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_article_likes(uuid) TO authenticated, service_role;

COMMIT;
