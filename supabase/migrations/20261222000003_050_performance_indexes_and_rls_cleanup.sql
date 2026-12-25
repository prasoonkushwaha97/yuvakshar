-- =============================================================================
-- Migration 050: Performance Indexes & Duplicate Index Cleanup
-- Status: PREPARED FOR OWNER REVIEW — DO NOT APPLY TO PRODUCTION WITHOUT APPROVAL
-- Project: Yuvakshar (fbvffiotmlxypxmtlrsz)
-- Generated: 2026-12-22
-- =============================================================================
-- Note: For very large tables in future, run CREATE INDEX CONCURRENTLY outside
-- a transaction block. Current row counts are small (< 500 rows/table).
-- =============================================================================

BEGIN;

-- Hot-path composite & partial indexes for homepage, feeds, sitemaps, and category listings
CREATE INDEX IF NOT EXISTS idx_articles_status_created_at
  ON public.articles (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_articles_published_featured
  ON public.articles (created_at DESC)
  WHERE status = 'Published' AND featured = true;

CREATE INDEX IF NOT EXISTS idx_articles_published_category
  ON public.articles (category_id, created_at DESC)
  WHERE status = 'Published';

-- Covering indexes for unindexed foreign keys on hot-path tables
CREATE INDEX IF NOT EXISTS idx_comments_user_id
  ON public.comments (user_id);

CREATE INDEX IF NOT EXISTS idx_bookmarks_article_id
  ON public.bookmarks (article_id);

CREATE INDEX IF NOT EXISTS idx_bookmarks_chaupal_post_id
  ON public.bookmarks (chaupal_post_id);

CREATE INDEX IF NOT EXISTS idx_chaupal_posts_author_id
  ON public.chaupal_posts (author_id);

CREATE INDEX IF NOT EXISTS idx_chaupal_posts_group_id
  ON public.chaupal_posts (group_id);

CREATE INDEX IF NOT EXISTS idx_chaupal_groups_owner_id
  ON public.chaupal_groups (owner_id);

CREATE INDEX IF NOT EXISTS idx_chaupal_group_members_group_id
  ON public.chaupal_group_members (group_id);

CREATE INDEX IF NOT EXISTS idx_chaupal_group_members_user_id
  ON public.chaupal_group_members (user_id);

CREATE INDEX IF NOT EXISTS idx_magazine_issues_created_by
  ON public.magazine_issues (created_by);

CREATE INDEX IF NOT EXISTS idx_magazine_issues_updated_by
  ON public.magazine_issues (updated_by);

CREATE INDEX IF NOT EXISTS idx_media_assets_folder_id
  ON public.media_assets (folder_id);

CREATE INDEX IF NOT EXISTS idx_media_assets_uploaded_by
  ON public.media_assets (uploaded_by);

-- Drop redundant non-unique indexes already covered by UNIQUE constraints
DROP INDEX IF EXISTS public.idx_articles_slug;
DROP INDEX IF EXISTS public.idx_magazine_issues_slug;

COMMIT;
