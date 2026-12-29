-- Migration 067: Permanent removal of standalone article comment data
-- STATUS: PENDING EXPLICIT OWNER APPROVAL — DO NOT APPLY TO PRODUCTION AUTOMATICALLY.
--
-- Read-only pre-check executed against production (fbvffiotmlxypxmtlrsz) on 2026-12-29:
--   public.comments total rows:               1
--   public.comments reply rows (parent_id):   0
--   public.notifications (comment-related):   0
--   Foreign keys referencing public.comments: self-referential parent_id -> id (ON DELETE CASCADE)
--
-- STRICTLY PROTECTED TABLES (NOT TOUCHED BY THIS MIGRATION):
--   public.chaupal_posts
--   public.chaupal_post_comments
--   public.chaupal_post_likes
--   public.chaupal_messages
--   public.editorial_comments
--   public.articles
--   public.profiles
--   public.bookmarks
--   public.notifications (unrelated rows)
--
-- NOTE: Infrastructure backups follow existing Supabase retention policies;
-- this migration removes historical standalone article comment records only
-- from the active database.

BEGIN;

-- 1. Permanently delete historical standalone article comment rows (no archive created)
DELETE FROM public.comments;

-- 2. Verify zero remaining rows in public.comments
DO $$
DECLARE
  remaining_count bigint;
BEGIN
  SELECT count(*) INTO remaining_count FROM public.comments;
  IF remaining_count <> 0 THEN
    RAISE EXCEPTION 'Expected 0 remaining rows in public.comments, found %', remaining_count;
  END IF;
END $$;

COMMIT;
