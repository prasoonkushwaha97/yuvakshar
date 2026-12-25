-- Rollback for Migration 050
BEGIN;

DROP INDEX IF EXISTS public.idx_articles_status_created_at;
DROP INDEX IF EXISTS public.idx_articles_published_featured;
DROP INDEX IF EXISTS public.idx_articles_published_category;
DROP INDEX IF EXISTS public.idx_comments_user_id;
DROP INDEX IF EXISTS public.idx_bookmarks_article_id;
DROP INDEX IF EXISTS public.idx_bookmarks_chaupal_post_id;
DROP INDEX IF EXISTS public.idx_chaupal_posts_author_id;
DROP INDEX IF EXISTS public.idx_chaupal_posts_group_id;
DROP INDEX IF EXISTS public.idx_chaupal_groups_owner_id;
DROP INDEX IF EXISTS public.idx_chaupal_group_members_group_id;
DROP INDEX IF EXISTS public.idx_chaupal_group_members_user_id;
DROP INDEX IF EXISTS public.idx_magazine_issues_created_by;
DROP INDEX IF EXISTS public.idx_magazine_issues_updated_by;
DROP INDEX IF EXISTS public.idx_media_assets_folder_id;
DROP INDEX IF EXISTS public.idx_media_assets_uploaded_by;

CREATE INDEX IF NOT EXISTS idx_articles_slug ON public.articles (slug);
CREATE INDEX IF NOT EXISTS idx_magazine_issues_slug ON public.magazine_issues (slug);

COMMIT;
