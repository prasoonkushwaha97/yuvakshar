-- ============================================================================
-- Rollback for Migration 052: Chaupal 2.0 & Centralized Notifications
-- Safe reverse script — does NOT touch historical posts, comments, or profiles.
-- ============================================================================

BEGIN;

DROP TRIGGER IF EXISTS trg_chaupal_post_activity ON public.chaupal_post_comments;
DROP FUNCTION IF EXISTS public.update_chaupal_post_activity();

DROP TABLE IF EXISTS public.chaupal_support_messages;
DROP TABLE IF EXISTS public.chaupal_appeals;
DROP TABLE IF EXISTS public.chaupal_post_revisions;
DROP TABLE IF EXISTS public.chaupal_room_moderators;
DROP TABLE IF EXISTS public.chaupal_room_proposals;
DROP TABLE IF EXISTS public.chaupal_poll_votes;

DROP INDEX IF EXISTS public.idx_notifications_dedup_key_unique;
DROP INDEX IF EXISTS public.idx_notifications_target_user_unread;
ALTER TABLE public.notifications
  DROP COLUMN IF EXISTS event_key,
  DROP COLUMN IF EXISTS actor_id,
  DROP COLUMN IF EXISTS dedup_key,
  DROP COLUMN IF EXISTS metadata;

DROP INDEX IF EXISTS public.idx_chaupal_posts_active_feed;
DROP INDEX IF EXISTS public.idx_chaupal_posts_type_topic;
DROP INDEX IF EXISTS public.idx_chaupal_posts_room;
DROP INDEX IF EXISTS public.idx_chaupal_posts_editorial_source;
DROP INDEX IF EXISTS public.idx_chaupal_posts_hashtags_gin;

ALTER TABLE public.chaupal_posts
  DROP CONSTRAINT IF EXISTS chaupal_posts_post_type_check,
  DROP CONSTRAINT IF EXISTS chaupal_posts_source_type_check,
  DROP COLUMN IF EXISTS title,
  DROP COLUMN IF EXISTS post_type,
  DROP COLUMN IF EXISTS topic,
  DROP COLUMN IF EXISTS room_id,
  DROP COLUMN IF EXISTS source_type,
  DROP COLUMN IF EXISTS source_id,
  DROP COLUMN IF EXISTS source_slug,
  DROP COLUMN IF EXISTS references_json,
  DROP COLUMN IF EXISTS attachments_json,
  DROP COLUMN IF EXISTS hashtags,
  DROP COLUMN IF EXISTS metadata,
  DROP COLUMN IF EXISTS last_activity_at,
  DROP COLUMN IF EXISTS comment_count,
  DROP COLUMN IF EXISTS poll_closes_at,
  DROP COLUMN IF EXISTS poll_closed_at,
  DROP COLUMN IF EXISTS archived_at;

DROP INDEX IF EXISTS public.idx_chaupal_rooms_slug_unique;
DROP INDEX IF EXISTS public.idx_chaupal_rooms_topic_key;
ALTER TABLE public.chaupal_rooms
  DROP COLUMN IF EXISTS slug,
  DROP COLUMN IF EXISTS rules,
  DROP COLUMN IF EXISTS topic_key,
  DROP COLUMN IF EXISTS is_archived,
  DROP COLUMN IF EXISTS created_by;

COMMIT;
