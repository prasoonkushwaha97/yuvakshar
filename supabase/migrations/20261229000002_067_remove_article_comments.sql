-- Migration 067: Permanent removal of standalone article comment data
-- STATUS: EXECUTED & VERIFIED ON PRODUCTION (fbvffiotmlxypxmtlrsz) on 2026-12-29
--         following explicit Founder approval.
--
-- Pre-execution check on production (fbvffiotmlxypxmtlrsz):
--   public.comments total rows:               1
--   public.comments reply rows (parent_id):   0
--   public.notifications (comment-related):   0
--   External foreign keys / triggers:         0
--   Post-execution public.comments rows:      0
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

-- 3. Permanently disable obsolete standalone article-comment writes at the DB layer
DROP POLICY IF EXISTS "Admins can manage comments" ON public.comments;
DROP POLICY IF EXISTS "Anyone can submit comments" ON public.comments;
DROP POLICY IF EXISTS "Comments are viewable if approved" ON public.comments;

REVOKE INSERT, UPDATE, DELETE ON public.comments FROM anon, authenticated;

DROP POLICY IF EXISTS "Standalone article comments permanently disabled" ON public.comments;
CREATE POLICY "Standalone article comments permanently disabled"
  ON public.comments
  FOR ALL
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;

