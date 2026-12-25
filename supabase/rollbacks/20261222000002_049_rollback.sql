-- Rollback for Migration 049
BEGIN;

DROP FUNCTION IF EXISTS public.increment_article_views(uuid);
DROP FUNCTION IF EXISTS public.increment_article_likes(uuid);
DROP TABLE IF EXISTS public.banner_gallery;
ALTER TABLE public.articles DROP COLUMN IF EXISTS published_at;

COMMIT;
