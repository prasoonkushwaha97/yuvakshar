-- ============================================================================
-- Migration 052: Yuvakshar 2.0 Chaupal Reconstruction & Centralized Notifications
-- Additive, non-destructive, idempotent, RLS-hardened.
--
-- SAFETY:
--   - Does NOT delete historical groups, followers, likes, or reactions.
--   - Does NOT modify or drop existing production articles/users/magazines.
--   - Compatible with migrations 046–051.
--   - Tested on isolated staging (cfddnlpvhxvjdkpquzzm) FIRST.
--   - Production execution requires SEPARATE explicit owner approval.
-- ============================================================================

BEGIN;

-- 1. Extend chaupal_rooms with slug, rules, topic_key, is_archived, created_by
ALTER TABLE public.chaupal_rooms
  ADD COLUMN IF NOT EXISTS slug text,
  ADD COLUMN IF NOT EXISTS rules text,
  ADD COLUMN IF NOT EXISTS topic_key text,
  ADD COLUMN IF NOT EXISTS is_archived boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_chaupal_rooms_slug_unique
  ON public.chaupal_rooms (slug) WHERE slug IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_chaupal_rooms_topic_key
  ON public.chaupal_rooms (topic_key) WHERE is_archived = false;

-- 2. Extend chaupal_posts for 7 content types, active feed, rooms, editorial reposts, and polls
ALTER TABLE public.chaupal_posts
  ADD COLUMN IF NOT EXISTS title text,
  ADD COLUMN IF NOT EXISTS post_type text NOT NULL DEFAULT 'discussion',
  ADD COLUMN IF NOT EXISTS topic text,
  ADD COLUMN IF NOT EXISTS room_id uuid REFERENCES public.chaupal_rooms(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS source_type text,
  ADD COLUMN IF NOT EXISTS source_id uuid,
  ADD COLUMN IF NOT EXISTS source_slug text,
  ADD COLUMN IF NOT EXISTS references_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS attachments_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS hashtags text[] NOT NULL DEFAULT ARRAY[]::text[],
  ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS last_activity_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS comment_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS poll_closes_at timestamptz,
  ADD COLUMN IF NOT EXISTS poll_closed_at timestamptz,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chaupal_posts_post_type_check'
  ) THEN
    ALTER TABLE public.chaupal_posts
      ADD CONSTRAINT chaupal_posts_post_type_check
      CHECK (post_type IN ('discussion','question','poll','analysis','resource','experience','debate'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chaupal_posts_source_type_check'
  ) THEN
    ALTER TABLE public.chaupal_posts
      ADD CONSTRAINT chaupal_posts_source_type_check
      CHECK (source_type IS NULL OR source_type IN ('article','magazine_issue','magazine_article'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_chaupal_posts_active_feed
  ON public.chaupal_posts (is_hidden, is_draft, is_pinned DESC, last_activity_at DESC)
  WHERE group_id IS NULL AND archived_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_chaupal_posts_type_topic
  ON public.chaupal_posts (post_type, topic, last_activity_at DESC)
  WHERE is_hidden = false AND is_draft = false AND group_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_chaupal_posts_room
  ON public.chaupal_posts (room_id, is_pinned DESC, last_activity_at DESC)
  WHERE is_hidden = false AND is_draft = false AND room_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_chaupal_posts_editorial_source
  ON public.chaupal_posts (source_type, source_id, created_at DESC)
  WHERE is_hidden = false AND is_draft = false AND source_type IS NOT NULL AND source_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_chaupal_posts_hashtags_gin
  ON public.chaupal_posts USING GIN (hashtags);

-- 3. Private poll votes table (one vote per authorized member; individual votes NEVER public!)
CREATE TABLE IF NOT EXISTS public.chaupal_poll_votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.chaupal_posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  option_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (post_id, user_id)
);

ALTER TABLE public.chaupal_poll_votes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "poll_votes_select_own" ON public.chaupal_poll_votes;
CREATE POLICY "poll_votes_select_own" ON public.chaupal_poll_votes
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "poll_votes_insert_own" ON public.chaupal_poll_votes;
CREATE POLICY "poll_votes_insert_own" ON public.chaupal_poll_votes
  FOR INSERT TO authenticated
  WITH CHECK (
    (select auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM public.chaupal_posts p
      WHERE p.id = post_id
        AND p.is_hidden = false
        AND p.is_draft = false
        AND p.is_locked = false
        AND (p.poll_closed_at IS NULL)
        AND (p.poll_closes_at IS NULL OR p.poll_closes_at > now())
    )
  );

GRANT SELECT, INSERT ON public.chaupal_poll_votes TO authenticated;
REVOKE ALL ON public.chaupal_poll_votes FROM anon;

CREATE INDEX IF NOT EXISTS idx_chaupal_poll_votes_post
  ON public.chaupal_poll_votes (post_id, option_id);

-- 4. Room proposals table (D-07 hybrid discussion room management)
CREATE TABLE IF NOT EXISTS public.chaupal_room_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 120),
  description text NOT NULL CHECK (char_length(description) BETWEEN 10 AND 1000),
  rules text,
  topic_key text,
  proposed_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  review_notes text,
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  approved_room_id uuid REFERENCES public.chaupal_rooms(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.chaupal_room_proposals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "room_proposals_select_own_or_staff" ON public.chaupal_room_proposals;
CREATE POLICY "room_proposals_select_own_or_staff" ON public.chaupal_room_proposals
  FOR SELECT TO authenticated
  USING (
    (select auth.uid()) = proposed_by
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid()) AND COALESCE(p.status, 'active') = 'active' AND lower(coalesce(p.role, '')) IN ('founder','admin')
    )
  );

DROP POLICY IF EXISTS "room_proposals_insert_own" ON public.chaupal_room_proposals;
CREATE POLICY "room_proposals_insert_own" ON public.chaupal_room_proposals
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = proposed_by AND status = 'pending');

DROP POLICY IF EXISTS "room_proposals_update_admin" ON public.chaupal_room_proposals;
CREATE POLICY "room_proposals_update_admin" ON public.chaupal_room_proposals
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid()) AND COALESCE(p.status, 'active') = 'active' AND lower(coalesce(p.role, '')) IN ('founder','admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid()) AND COALESCE(p.status, 'active') = 'active' AND lower(coalesce(p.role, '')) IN ('founder','admin')
    )
  );

GRANT SELECT, INSERT, UPDATE ON public.chaupal_room_proposals TO authenticated;
REVOKE ALL ON public.chaupal_room_proposals FROM anon;

-- 5. Room-scoped moderators (D-07 & Section 48)
CREATE TABLE IF NOT EXISTS public.chaupal_room_moderators (
  room_id uuid NOT NULL REFERENCES public.chaupal_rooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  assigned_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (room_id, user_id)
);

ALTER TABLE public.chaupal_room_moderators ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "room_mods_select_auth" ON public.chaupal_room_moderators;
CREATE POLICY "room_mods_select_auth" ON public.chaupal_room_moderators
  FOR SELECT TO authenticated
  USING (
    (select auth.uid()) = user_id
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid()) AND COALESCE(p.status, 'active') = 'active' AND lower(coalesce(p.role, '')) IN ('founder','admin')
    )
  );

DROP POLICY IF EXISTS "room_mods_manage_admin" ON public.chaupal_room_moderators;
CREATE POLICY "room_mods_manage_admin" ON public.chaupal_room_moderators
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid()) AND COALESCE(p.status, 'active') = 'active' AND lower(coalesce(p.role, '')) IN ('founder','admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid()) AND COALESCE(p.status, 'active') = 'active' AND lower(coalesce(p.role, '')) IN ('founder','admin')
    )
  );

GRANT SELECT, INSERT, DELETE ON public.chaupal_room_moderators TO authenticated;
REVOKE ALL ON public.chaupal_room_moderators FROM anon;

-- 6. Post edit history revisions (D-14 feature #12)
CREATE TABLE IF NOT EXISTS public.chaupal_post_revisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.chaupal_posts(id) ON DELETE CASCADE,
  editor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  previous_title text,
  previous_content text NOT NULL,
  previous_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  change_summary text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.chaupal_post_revisions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "post_revisions_select_public_or_owner" ON public.chaupal_post_revisions;
CREATE POLICY "post_revisions_select_public_or_owner" ON public.chaupal_post_revisions
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.chaupal_posts p
      WHERE p.id = post_id AND p.is_hidden = false AND p.is_draft = false AND p.group_id IS NULL
    )
    OR (select auth.uid()) = editor_id
    OR EXISTS (
      SELECT 1 FROM public.profiles pr
      WHERE pr.id = (select auth.uid()) AND COALESCE(pr.status, 'active') = 'active' AND lower(coalesce(pr.role, '')) IN ('founder','admin')
    )
  );

DROP POLICY IF EXISTS "post_revisions_insert_own" ON public.chaupal_post_revisions;
CREATE POLICY "post_revisions_insert_own" ON public.chaupal_post_revisions
  FOR INSERT TO authenticated
  WITH CHECK (
    (select auth.uid()) = editor_id
    AND EXISTS (
      SELECT 1 FROM public.chaupal_posts p
      WHERE p.id = post_id AND p.author_id = (select auth.uid())
    )
  );

GRANT SELECT ON public.chaupal_post_revisions TO anon;
GRANT SELECT, INSERT ON public.chaupal_post_revisions TO authenticated;

CREATE INDEX IF NOT EXISTS idx_chaupal_post_revisions_post
  ON public.chaupal_post_revisions (post_id, created_at DESC);

-- 7. Moderation appeals (D-10)
CREATE TABLE IF NOT EXISTS public.chaupal_appeals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid,
  target_type text NOT NULL,
  target_id text,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 10 AND 2000),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','under_review','approved','rejected')),
  decision_notes text,
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.chaupal_appeals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "appeals_select_own_or_admin" ON public.chaupal_appeals;
CREATE POLICY "appeals_select_own_or_admin" ON public.chaupal_appeals
  FOR SELECT TO authenticated
  USING (
    (select auth.uid()) = user_id
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid()) AND COALESCE(p.status, 'active') = 'active' AND lower(coalesce(p.role, '')) IN ('founder','admin')
    )
  );

DROP POLICY IF EXISTS "appeals_insert_own" ON public.chaupal_appeals;
CREATE POLICY "appeals_insert_own" ON public.chaupal_appeals
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id AND status = 'pending');

DROP POLICY IF EXISTS "appeals_update_admin" ON public.chaupal_appeals;
CREATE POLICY "appeals_update_admin" ON public.chaupal_appeals
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid()) AND COALESCE(p.status, 'active') = 'active' AND lower(coalesce(p.role, '')) IN ('founder','admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid()) AND COALESCE(p.status, 'active') = 'active' AND lower(coalesce(p.role, '')) IN ('founder','admin')
    )
  );

GRANT SELECT, INSERT, UPDATE ON public.chaupal_appeals TO authenticated;
REVOKE ALL ON public.chaupal_appeals FROM anon;

-- 8. Administrative messaging only (D-19 — strictly private between member & admins!)
CREATE TABLE IF NOT EXISTS public.chaupal_support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN ('support','complaint','appeal','security','privacy','suggestion','room_proposal','general')),
  subject text NOT NULL CHECK (char_length(subject) BETWEEN 3 AND 200),
  message text NOT NULL CHECK (char_length(message) BETWEEN 10 AND 4000),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','under_review','resolved','closed')),
  replies jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.chaupal_support_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "support_select_own_or_admin" ON public.chaupal_support_messages;
CREATE POLICY "support_select_own_or_admin" ON public.chaupal_support_messages
  FOR SELECT TO authenticated
  USING (
    (select auth.uid()) = user_id
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid()) AND COALESCE(p.status, 'active') = 'active' AND lower(coalesce(p.role, '')) IN ('founder','admin')
    )
  );

DROP POLICY IF EXISTS "support_insert_own" ON public.chaupal_support_messages;
CREATE POLICY "support_insert_own" ON public.chaupal_support_messages
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id AND status = 'open');

DROP POLICY IF EXISTS "support_update_admin" ON public.chaupal_support_messages;
CREATE POLICY "support_update_admin" ON public.chaupal_support_messages
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid()) AND COALESCE(p.status, 'active') = 'active' AND lower(coalesce(p.role, '')) IN ('founder','admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid()) AND COALESCE(p.status, 'active') = 'active' AND lower(coalesce(p.role, '')) IN ('founder','admin')
    )
  );

GRANT SELECT, INSERT, UPDATE ON public.chaupal_support_messages TO authenticated;
REVOKE ALL ON public.chaupal_support_messages FROM anon;

CREATE INDEX IF NOT EXISTS idx_chaupal_support_user
  ON public.chaupal_support_messages (user_id, created_at DESC);

-- 9. Extend centralized notifications table with event registry & deduplication columns
ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS event_key text,
  ADD COLUMN IF NOT EXISTS actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS dedup_key text,
  ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_dedup_key_unique
  ON public.notifications (dedup_key) WHERE dedup_key IS NOT NULL;

-- Ensure authenticated members can read & update ONLY their own notifications (post-046 target_user)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'notifications' AND column_name = 'target_user'
  ) THEN
    DROP POLICY IF EXISTS "notifications_select_own_or_staff" ON public.notifications;
    CREATE POLICY "notifications_select_own_or_staff" ON public.notifications
      FOR SELECT TO authenticated
      USING (
        target_user = (select auth.uid())
        OR (
          target_user IS NULL
          AND EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = (select auth.uid()) AND COALESCE(p.status, 'active') = 'active' AND lower(coalesce(p.role, '')) IN ('founder','admin','editor')
          )
        )
      );

    DROP POLICY IF EXISTS "notifications_update_own_or_staff" ON public.notifications;
    CREATE POLICY "notifications_update_own_or_staff" ON public.notifications
      FOR UPDATE TO authenticated
      USING (
        target_user = (select auth.uid())
        OR (
          target_user IS NULL
          AND EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = (select auth.uid()) AND COALESCE(p.status, 'active') = 'active' AND lower(coalesce(p.role, '')) IN ('founder','admin','editor')
          )
        )
      )
      WITH CHECK (
        target_user = (select auth.uid())
        OR (
          target_user IS NULL
          AND EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = (select auth.uid()) AND COALESCE(p.status, 'active') = 'active' AND lower(coalesce(p.role, '')) IN ('founder','admin','editor')
          )
        )
      );

    CREATE INDEX IF NOT EXISTS idx_notifications_target_user_unread
      ON public.notifications (target_user, is_read, created_at DESC)
      WHERE target_user IS NOT NULL;
  END IF;
END $$;

-- 10. Seed the 12 approved initial public Discussion Rooms idempotently
INSERT INTO public.chaupal_rooms (title, slug, topic_key, description, rules, type)
VALUES
  ('राजनीति और शासन', 'politics-governance', 'politics-governance', 'लोकतांत्रिक संस्थाएँ, सार्वजनिक नीति और शासन व्यवस्था पर तथ्यपरक संवाद।', 'व्यक्तिगत आक्षेप नहीं; नीति और प्रमाणों पर आधारित तर्क रखें।', 'public'),
  ('संविधान और विधि', 'constitution-law', 'constitution-law', 'संवैधानिक मूल्य, न्यायपालिका, नागरिक अधिकार और विधिक विमर्श।', 'कानूनी दावों के लिए विश्वसनीय संदर्भ या निर्णय उद्धृत करें।', 'public'),
  ('अर्थव्यवस्था', 'economy', 'economy', 'आर्थिक नीतियाँ, रोज़गार, बजट, कृषि अर्थव्यवस्था और विकास।', 'आँकड़ों का स्रोत और वर्ष स्पष्ट रूप से लिखें।', 'public'),
  ('शिक्षा और शोध', 'education-research', 'education-research', 'उच्च शिक्षा, स्कूली नीतियाँ, अकादमिक शोध और करियर मार्गदर्शन।', 'शोध संदर्भ व सत्यापित संसाधन साझा करें।', 'public'),
  ('पत्रकारिता और मीडिया', 'journalism-media', 'journalism-media', 'प्रेस स्वतंत्रता, मीडिया नैतिकता, डिजिटल पत्रकारिता और तथ्य-जाँच।', 'अपुष्ट अफवाहों से बचें और मूल स्रोतों का सम्मान करें।', 'public'),
  ('साहित्य और संस्कृति', 'literature-culture', 'literature-culture', 'कविता, कहानी, पुस्तक समीक्षा, भाषा, कला और सांस्कृतिक विरासत।', 'मौलिक रचनाओं का श्रेय हमेशा लेखक को दें।', 'public'),
  ('विज्ञान और तकनीक', 'science-technology', 'science-technology', 'कृत्रिम बुद्धिमत्ता, अंतरिक्ष, नवाचार, डिजिटल अधिकार और वैज्ञानिक दृष्टिकोण।', 'अफवाह नहीं, वैज्ञानिक प्रमाण और शोध को प्राथमिकता दें।', 'public'),
  ('पर्यावरण', 'environment', 'environment', 'जलवायु परिवर्तन, जल संरक्षण, वन, प्रदूषण और सतत विकास।', 'पर्यावरणीय दावों के साथ आधिकारिक रिपोर्ट या क्षेत्रीय तथ्य जोड़ें।', 'public'),
  ('अंतर्राष्ट्रीय संबंध', 'international-relations', 'international-relations', 'विदेश नीति, भू-राजनीति, वैश्विक संस्थान और कूटनीतिक विश्लेषण।', 'संतुलित और बहुआयामी दृष्टिकोण प्रस्तुत करें।', 'public'),
  ('समाज और विकास', 'society-development', 'society-development', 'सामाजिक न्याय, स्वास्थ्य, समानता, समुदाय और जनकल्याण।', 'संवेदनशील विषयों पर सम्मानजनक और समावेशी भाषा का प्रयोग करें।', 'public'),
  ('इतिहास और दर्शन', 'history-philosophy', 'history-philosophy', 'ऐतिहासिक परिप्रेक्ष्य, विचार परंपराएँ, नैतिकता और दार्शनिक प्रश्न।', 'ऐतिहासिक प्रसंगों के लिए प्राथमिक या विश्वसनीय द्वितीयक स्रोत दें।', 'public'),
  ('स्थानीय और ग्रामीण मुद्दे', 'local-rural', 'local-rural', 'ग्राम पंचायत, क्षेत्रीय समस्याएँ, बुनियादी ढाँचा और जमीनी पहलें।', 'व्यक्तिगत गोपनीय जानकारी साझा न करें; समाधान-उन्मुख संवाद रखें।', 'public')
ON CONFLICT (slug) WHERE slug IS NOT NULL DO NOTHING;

-- 11. Trigger to keep chaupal_posts.last_activity_at and comment_count fresh on comment insert
CREATE OR REPLACE FUNCTION public.update_chaupal_post_activity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.chaupal_posts
    SET last_activity_at = GREATEST(coalesce(last_activity_at, created_at), NEW.created_at),
        comment_count = coalesce(comment_count, 0) + 1
    WHERE id = NEW.post_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.chaupal_posts
    SET comment_count = GREATEST(0, coalesce(comment_count, 0) - 1)
    WHERE id = OLD.post_id;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_chaupal_post_activity ON public.chaupal_post_comments;
CREATE TRIGGER trg_chaupal_post_activity
  AFTER INSERT OR DELETE ON public.chaupal_post_comments
  FOR EACH ROW EXECUTE FUNCTION public.update_chaupal_post_activity();

REVOKE ALL ON FUNCTION public.update_chaupal_post_activity() FROM PUBLIC, anon, authenticated;

COMMIT;
