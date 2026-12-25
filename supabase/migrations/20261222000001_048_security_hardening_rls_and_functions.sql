-- =============================================================================
-- Migration 048: Security Hardening — RLS, Storage, Functions, & 046/047 Sync
-- Status: PREPARED FOR OWNER REVIEW — DO NOT APPLY TO PRODUCTION WITHOUT APPROVAL
-- Project: Yuvakshar (fbvffiotmlxypxmtlrsz)
-- Generated: 2026-12-22
-- =============================================================================
-- Summary:
--   1. Lock down public.profiles self-updates via BEFORE UPDATE trigger + strict INSERT check.
--   2. Fix catastrophic public write/delete on storage.objects ('yuvakshar-media') & tighten 'articles'/'avatars'.
--   3. Remove USING (true) SELECT policies on public.site_settings that expose private settings.
--   4. Remove legacy role-string policies (Super Admin, Superadmin, Editor-in-Chief, Managing Editor, Section Editor)
--      and standardize on canonical public.auth_has_any_role() backed by active profiles.role.
--   5. Harden SECURITY DEFINER functions (handle_new_user never assigns 'Super Admin', SET search_path = public).
--   6. Safely reconcile migration 046 (notifications, WITHOUT unsafe WITH CHECK (true) INSERT/UPDATE)
--      and migration 047 (editorial picks columns + index).
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Harden Core Helper & Trigger Functions (SET search_path = public)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.auth_has_any_role(role_slugs text[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND COALESCE(status, 'active') = 'active'
      AND LOWER(role) = ANY(SELECT LOWER(r) FROM unnest(role_slugs) AS r)
  );
$$;

-- Align auth_has_role() with canonical profiles.role (instead of stale user_roles)
CREATE OR REPLACE FUNCTION public.auth_has_role(role_slug text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.auth_has_any_role(ARRAY[role_slug]);
$$;

-- Prevent handle_new_user() from ever assigning invalid 'Super Admin' role
-- and populate NOT NULL profiles.username with a unique value matching ^[a-zA-Z0-9_.-]{3,30}$
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_display_name text;
  v_raw_username text;
  v_base text;
  v_candidate text;
  v_suffix int := 1;
BEGIN
  v_display_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'name'), ''),
    NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
    'User'
  );

  v_raw_username := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'username'), ''),
    NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
    'user_' || LEFT(REPLACE(NEW.id::text, '-', ''), 8)
  );

  v_base := LOWER(REGEXP_REPLACE(v_raw_username, '[^a-zA-Z0-9_.-]', '', 'g'));
  IF LENGTH(v_base) < 3 THEN
    v_base := 'user_' || LEFT(REPLACE(NEW.id::text, '-', ''), 8);
  END IF;
  v_base := LEFT(v_base, 24);
  v_candidate := v_base;

  WHILE EXISTS (SELECT 1 FROM public.profiles WHERE LOWER(username) = LOWER(v_candidate)) LOOP
    v_suffix := v_suffix + 1;
    v_candidate := LEFT(v_base, 29 - LENGTH(v_suffix::text)) || '_' || v_suffix::text;
  END LOOP;

  INSERT INTO public.profiles (id, name, username, role, status, created_at)
  VALUES (
    NEW.id,
    v_display_name,
    v_candidate,
    'Subscriber',
    'active',
    NOW()
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

-- Set immutable search_path on all remaining public functions flagged by advisor
ALTER FUNCTION public.handle_new_user_settings() SET search_path = public;
ALTER FUNCTION public.is_article_author(uuid) SET search_path = public;
ALTER FUNCTION public.prevent_role_cycle() SET search_path = public;
ALTER FUNCTION public.trg_roles_set_timestamp() SET search_path = public;
ALTER FUNCTION public.set_updated_at() SET search_path = public;
ALTER FUNCTION public.update_modified_column() SET search_path = public;
ALTER FUNCTION public.generate_unique_profile_slug(text, uuid) SET search_path = public;
ALTER FUNCTION public.set_default_profile_slug() SET search_path = public;

-- Restrict direct execution of trigger functions
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user_settings() FROM PUBLIC, anon, authenticated;

-- NOTE: auth_has_any_role(text[]) and auth_has_role(text) are referenced inside
-- {public} SELECT policies (e.g., articles, magazine_issues, homepage_layouts).
-- They safely return FALSE when auth.uid() IS NULL and must remain executable by
-- anon/authenticated unless all referencing policies are scoped TO authenticated.

-- -----------------------------------------------------------------------------
-- 2. Lock Down public.profiles (Prevent Self Privilege Escalation)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller uuid := (SELECT auth.uid());
  v_actor_role text;
BEGIN
  -- Allow trusted backend sessions (service_role, migrations, postgres superuser)
  IF v_caller IS NULL OR current_setting('role', true) = 'service_role' THEN
    RETURN NEW;
  END IF;

  SELECT LOWER(role) INTO v_actor_role
  FROM public.profiles
  WHERE id = v_caller AND COALESCE(status, 'active') = 'active';

  -- Non-admins cannot mutate privileged columns
  IF v_actor_role IS NULL OR v_actor_role NOT IN ('founder', 'admin') THEN
    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.role IS DISTINCT FROM OLD.role
       OR NEW.status IS DISTINCT FROM OLD.status
       OR NEW.verified IS DISTINCT FROM OLD.verified
       OR NEW.verification_type IS DISTINCT FROM OLD.verification_type
       OR NEW.badge_color IS DISTINCT FROM OLD.badge_color
       OR NEW.badges IS DISTINCT FROM OLD.badges
       OR NEW.views_count IS DISTINCT FROM OLD.views_count THEN
      RAISE EXCEPTION 'Forbidden: cannot modify privileged profile attributes';
    END IF;
    RETURN NEW;
  END IF;

  -- Admins cannot grant or modify Founder role or touch another Founder
  IF v_actor_role = 'admin' THEN
    IF LOWER(COALESCE(OLD.role, '')) = 'founder' OR LOWER(COALESCE(NEW.role, '')) = 'founder' THEN
      RAISE EXCEPTION 'Forbidden: only Founder can assign or modify Founder accounts';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_profile_privilege_escalation() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_prevent_profile_privilege_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_profile_privilege_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can update profiles" ON public.profiles;

CREATE POLICY "Users can insert their own profile"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = id
    AND role IN ('Member', 'Subscriber')
    AND COALESCE(status, 'active') = 'active'
  );

CREATE POLICY "Users can update own profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

CREATE POLICY "Admins can update profiles"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (public.auth_has_any_role(ARRAY['founder', 'admin']))
  WITH CHECK (public.auth_has_any_role(ARRAY['founder', 'admin']));

-- -----------------------------------------------------------------------------
-- 3. Fix Critical Storage Exposure (storage.objects & storage.buckets)
-- -----------------------------------------------------------------------------

-- Drop unsafe public/unauthenticated write & delete policies on yuvakshar-media
DROP POLICY IF EXISTS "Authenticated Delete Access yuvakshar-media" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated Update Access yuvakshar-media" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated Upload Access yuvakshar-media" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete own yuvakshar media" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update own yuvakshar media" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload yuvakshar media" ON storage.objects;

CREATE POLICY "Authenticated users can upload yuvakshar media"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'yuvakshar-media');

DROP POLICY IF EXISTS "Owners or staff can update yuvakshar media" ON storage.objects;
CREATE POLICY "Owners or staff can update yuvakshar media"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'yuvakshar-media'
    AND (owner = (SELECT auth.uid()) OR public.auth_has_any_role(ARRAY['founder', 'admin', 'editor']))
  )
  WITH CHECK (
    bucket_id = 'yuvakshar-media'
    AND (owner = (SELECT auth.uid()) OR public.auth_has_any_role(ARRAY['founder', 'admin', 'editor']))
  );

DROP POLICY IF EXISTS "Owners or staff can delete yuvakshar media" ON storage.objects;
CREATE POLICY "Owners or staff can delete yuvakshar media"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'yuvakshar-media'
    AND (owner = (SELECT auth.uid()) OR public.auth_has_any_role(ARRAY['founder', 'admin', 'editor']))
  );

-- Restrict articles bucket UPDATE/DELETE to owner or editorial staff
DROP POLICY IF EXISTS "Authenticated users can delete articles" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update articles" ON storage.objects;

DROP POLICY IF EXISTS "Owners or staff can update articles media" ON storage.objects;
CREATE POLICY "Owners or staff can update articles media"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'articles'
    AND (owner = (SELECT auth.uid()) OR public.auth_has_any_role(ARRAY['founder', 'admin', 'editor']))
  )
  WITH CHECK (
    bucket_id = 'articles'
    AND (owner = (SELECT auth.uid()) OR public.auth_has_any_role(ARRAY['founder', 'admin', 'editor']))
  );

DROP POLICY IF EXISTS "Owners or staff can delete articles media" ON storage.objects;
CREATE POLICY "Owners or staff can delete articles media"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'articles'
    AND (owner = (SELECT auth.uid()) OR public.auth_has_any_role(ARRAY['founder', 'admin', 'editor']))
  );

-- Scope avatars uploads strictly to the authenticated user's <uid>/ folder prefix
-- (verified read-only: all 8 live objects in avatars follow <uid>/... naming)
DROP POLICY IF EXISTS "Authenticated users can upload avatars" ON storage.objects;
DROP POLICY IF EXISTS "Owners can update avatars" ON storage.objects;
DROP POLICY IF EXISTS "Owners can delete avatars" ON storage.objects;

DROP POLICY IF EXISTS "Authenticated users can upload own avatars" ON storage.objects;
CREATE POLICY "Authenticated users can upload own avatars"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

DROP POLICY IF EXISTS "Owners can update own avatars" ON storage.objects;
CREATE POLICY "Owners can update own avatars"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'avatars' AND owner = (SELECT auth.uid()))
  WITH CHECK (bucket_id = 'avatars' AND owner = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Owners can delete own avatars" ON storage.objects;
CREATE POLICY "Owners can delete own avatars"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (owner = (SELECT auth.uid()) OR public.auth_has_any_role(ARRAY['founder', 'admin']))
  );

-- Apply bucket-level size & MIME guardrails
UPDATE storage.buckets
SET file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif']
WHERE id = 'avatars';

UPDATE storage.buckets
SET file_size_limit = 20971520,
    allowed_mime_types = ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif', 'application/pdf']
WHERE id = 'articles';

-- -----------------------------------------------------------------------------
-- 4. Fix site_settings Private Data Exposure
-- -----------------------------------------------------------------------------

DROP POLICY IF EXISTS "Public can read site settings" ON public.site_settings;
DROP POLICY IF EXISTS "Site settings are viewable by everyone" ON public.site_settings;
DROP POLICY IF EXISTS "Admins can manage site settings" ON public.site_settings;
DROP POLICY IF EXISTS "Site settings are manageable by admins" ON public.site_settings;
DROP POLICY IF EXISTS "Admins can manage site_settings" ON public.site_settings;
DROP POLICY IF EXISTS "Admins can view private settings" ON public.site_settings;
DROP POLICY IF EXISTS "Public Site Settings are viewable by everyone" ON public.site_settings;

DROP POLICY IF EXISTS "Public site settings are viewable by everyone" ON public.site_settings;
CREATE POLICY "Public site settings are viewable by everyone"
  ON public.site_settings
  FOR SELECT
  USING (is_public = true);

DROP POLICY IF EXISTS "Admins can view all site settings" ON public.site_settings;
CREATE POLICY "Admins can view all site settings"
  ON public.site_settings
  FOR SELECT
  TO authenticated
  USING (public.auth_has_any_role(ARRAY['founder', 'admin']));

CREATE POLICY "Admins can manage site settings"
  ON public.site_settings
  FOR ALL
  TO authenticated
  USING (public.auth_has_any_role(ARRAY['founder', 'admin']))
  WITH CHECK (public.auth_has_any_role(ARRAY['founder', 'admin']));

-- -----------------------------------------------------------------------------
-- 5. Standardize Legacy Role-String Policies to Canonical Active RBAC
-- -----------------------------------------------------------------------------

-- articles: drop legacy SELECT policy; keep clean articles_select/insert/update/delete
DROP POLICY IF EXISTS "Articles are viewable by everyone if published" ON public.articles;

-- audit_logs
DROP POLICY IF EXISTS "Allow admin all access to audit_logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Admins can access audit_logs" ON public.audit_logs;
CREATE POLICY "Admins can access audit_logs"
  ON public.audit_logs
  FOR ALL
  TO authenticated
  USING (public.auth_has_any_role(ARRAY['founder', 'admin']))
  WITH CHECK (public.auth_has_any_role(ARRAY['founder', 'admin']));

-- comments
DROP POLICY IF EXISTS "Admins can manage comments" ON public.comments;
DROP POLICY IF EXISTS "Comments are viewable if approved" ON public.comments;
DROP POLICY IF EXISTS "Comments are viewable if approved or staff" ON public.comments;
CREATE POLICY "Comments are viewable if approved or staff"
  ON public.comments
  FOR SELECT
  USING (status = 'approved' OR public.auth_has_any_role(ARRAY['founder', 'admin', 'editor']));
DROP POLICY IF EXISTS "Staff can manage comments" ON public.comments;
CREATE POLICY "Staff can manage comments"
  ON public.comments
  FOR ALL
  TO authenticated
  USING (public.auth_has_any_role(ARRAY['founder', 'admin', 'editor']))
  WITH CHECK (public.auth_has_any_role(ARRAY['founder', 'admin', 'editor']));

-- contact_messages
DROP POLICY IF EXISTS "Contact messages manageable by staff" ON public.contact_messages;
DROP POLICY IF EXISTS "Contact messages insertable by public" ON public.contact_messages;
DROP POLICY IF EXISTS "Admins can manage contact_messages" ON public.contact_messages;
CREATE POLICY "Admins can manage contact_messages"
  ON public.contact_messages
  FOR ALL
  TO authenticated
  USING (public.auth_has_any_role(ARRAY['founder', 'admin']))
  WITH CHECK (public.auth_has_any_role(ARRAY['founder', 'admin']));

-- guest_submissions
DROP POLICY IF EXISTS "Allow editors to update guest submissions" ON public.guest_submissions;
DROP POLICY IF EXISTS "Allow editors to view guest submissions" ON public.guest_submissions;
DROP POLICY IF EXISTS "Staff can view guest submissions" ON public.guest_submissions;
CREATE POLICY "Staff can view guest submissions"
  ON public.guest_submissions
  FOR SELECT
  TO authenticated
  USING (public.auth_has_any_role(ARRAY['founder', 'admin', 'editor']));
DROP POLICY IF EXISTS "Staff can update guest submissions" ON public.guest_submissions;
CREATE POLICY "Staff can update guest submissions"
  ON public.guest_submissions
  FOR UPDATE
  TO authenticated
  USING (public.auth_has_any_role(ARRAY['founder', 'admin', 'editor']))
  WITH CHECK (public.auth_has_any_role(ARRAY['founder', 'admin', 'editor']));

-- homepage_layouts (remove duplicate permissive/legacy policies)
DROP POLICY IF EXISTS "Admins and Editors can manage homepage layouts" ON public.homepage_layouts;
DROP POLICY IF EXISTS "Homepage layouts manageable by editors and admins" ON public.homepage_layouts;
DROP POLICY IF EXISTS "Homepage layouts viewable by everyone" ON public.homepage_layouts;
DROP POLICY IF EXISTS "homepage_layouts_public_select" ON public.homepage_layouts;
DROP POLICY IF EXISTS "homepage_layouts_admin_all" ON public.homepage_layouts;
DROP POLICY IF EXISTS "Staff can manage homepage layouts" ON public.homepage_layouts;
CREATE POLICY "Staff can manage homepage layouts"
  ON public.homepage_layouts
  FOR ALL
  TO authenticated
  USING (public.auth_has_any_role(ARRAY['founder', 'admin', 'editor']))
  WITH CHECK (public.auth_has_any_role(ARRAY['founder', 'admin', 'editor']));

-- magazine_issues (normalize legacy roles + case-insensitive published check)
DROP POLICY IF EXISTS "Allow editorial read on all magazine_issues" ON public.magazine_issues;
DROP POLICY IF EXISTS "Allow editorial write on magazine_issues" ON public.magazine_issues;
DROP POLICY IF EXISTS "Allow public read on published magazine_issues" ON public.magazine_issues;
DROP POLICY IF EXISTS "magazine_issues_select" ON public.magazine_issues;
DROP POLICY IF EXISTS "magazine_issues_insert" ON public.magazine_issues;
DROP POLICY IF EXISTS "magazine_issues_update" ON public.magazine_issues;
DROP POLICY IF EXISTS "magazine_issues_delete" ON public.magazine_issues;

CREATE POLICY "magazine_issues_select"
  ON public.magazine_issues
  FOR SELECT
  USING (
    LOWER(status::text) IN ('published', 'archived')
    OR public.auth_has_any_role(ARRAY['founder', 'admin', 'editor'])
  );

CREATE POLICY "magazine_issues_insert"
  ON public.magazine_issues
  FOR INSERT
  TO authenticated
  WITH CHECK (public.auth_has_any_role(ARRAY['founder', 'admin', 'editor']));

CREATE POLICY "magazine_issues_update"
  ON public.magazine_issues
  FOR UPDATE
  TO authenticated
  USING (public.auth_has_any_role(ARRAY['founder', 'admin', 'editor']))
  WITH CHECK (public.auth_has_any_role(ARRAY['founder', 'admin', 'editor']));

CREATE POLICY "magazine_issues_delete"
  ON public.magazine_issues
  FOR DELETE
  TO authenticated
  USING (public.auth_has_any_role(ARRAY['founder', 'admin']));

-- media_assets
DROP POLICY IF EXISTS "Allow admin all access for media_assets" ON public.media_assets;
DROP POLICY IF EXISTS "Admins and editors can manage media_assets" ON public.media_assets;
CREATE POLICY "Admins and editors can manage media_assets"
  ON public.media_assets
  FOR ALL
  TO authenticated
  USING (public.auth_has_any_role(ARRAY['founder', 'admin', 'editor']))
  WITH CHECK (public.auth_has_any_role(ARRAY['founder', 'admin', 'editor']));

-- -----------------------------------------------------------------------------
-- 6. Safely Reconcile Migration 046 (notifications) with Hardened RLS
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  v_has_target_user boolean;
  v_row_count bigint;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'notifications' AND column_name = 'target_user'
  ) INTO v_has_target_user;

  IF NOT v_has_target_user THEN
    SELECT count(*) INTO v_row_count FROM public.notifications;
    IF v_row_count > 0 THEN
      RAISE EXCEPTION 'Aborting notifications migration: old table has % rows; migrate rows before replacing.', v_row_count;
    END IF;

    DROP TABLE IF EXISTS public.notifications;

    CREATE TABLE public.notifications (
      id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      title        TEXT NOT NULL,
      description  TEXT NOT NULL DEFAULT '',
      type         TEXT NOT NULL DEFAULT 'info'
                     CHECK (type IN ('success', 'info', 'warning', 'error')),
      category     TEXT NOT NULL DEFAULT 'system'
                     CHECK (category IN ('articles', 'magazine', 'community', 'contact', 'users', 'system', 'banners', 'settings')),
      priority     TEXT NOT NULL DEFAULT 'medium'
                     CHECK (priority IN ('low', 'medium', 'high', 'critical')),
      created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      created_by   UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
      target_role  TEXT NOT NULL DEFAULT 'all',
      target_user  UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
      entity_type  TEXT,
      entity_id    TEXT,
      action_url   TEXT,
      is_read      BOOLEAN NOT NULL DEFAULT FALSE,
      read_at      TIMESTAMPTZ
    );

    CREATE INDEX idx_notif_created_at  ON public.notifications (created_at DESC);
    CREATE INDEX idx_notif_is_read     ON public.notifications (is_read);
    CREATE INDEX idx_notif_category    ON public.notifications (category);
    CREATE INDEX idx_notif_priority    ON public.notifications (priority);
    CREATE INDEX idx_notif_target_role ON public.notifications (target_role);
    CREATE INDEX idx_notif_target_user ON public.notifications (target_user);
  END IF;
END;
$$;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.notifications FROM PUBLIC, anon;
GRANT SELECT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;

DROP POLICY IF EXISTS "Staff can read broadcast notifications" ON public.notifications;
DROP POLICY IF EXISTS "User can read own targeted notifications" ON public.notifications;
DROP POLICY IF EXISTS "Staff can update notification read state" ON public.notifications;
DROP POLICY IF EXISTS "Staff can delete notifications" ON public.notifications;
DROP POLICY IF EXISTS "Service role can insert notifications" ON public.notifications;
DROP POLICY IF EXISTS "Allow users to read own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Allow users to update own notifications" ON public.notifications;

CREATE POLICY "Staff can read broadcast notifications"
  ON public.notifications
  FOR SELECT
  TO authenticated
  USING (
    target_user IS NULL
    AND public.auth_has_any_role(ARRAY['founder', 'admin', 'editor'])
  );

CREATE POLICY "User can read own targeted notifications"
  ON public.notifications
  FOR SELECT
  TO authenticated
  USING (target_user = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Staff can update broadcast notification read state" ON public.notifications;
CREATE POLICY "Staff can update broadcast notification read state"
  ON public.notifications
  FOR UPDATE
  TO authenticated
  USING (
    target_user IS NULL
    AND public.auth_has_any_role(ARRAY['founder', 'admin', 'editor'])
  )
  WITH CHECK (
    target_user IS NULL
    AND public.auth_has_any_role(ARRAY['founder', 'admin', 'editor'])
  );

DROP POLICY IF EXISTS "User can update own targeted notifications" ON public.notifications;
CREATE POLICY "User can update own targeted notifications"
  ON public.notifications
  FOR UPDATE
  TO authenticated
  USING (target_user = (SELECT auth.uid()))
  WITH CHECK (target_user = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Admins can delete notifications" ON public.notifications;
CREATE POLICY "Admins can delete notifications"
  ON public.notifications
  FOR DELETE
  TO authenticated
  USING (public.auth_has_any_role(ARRAY['founder', 'admin']));

-- Strict: ONLY service_role can insert notifications (no public/anon forgery!)
CREATE POLICY "Service role can insert notifications"
  ON public.notifications
  FOR INSERT
  TO service_role
  WITH CHECK (true);

-- -----------------------------------------------------------------------------
-- 7. Safely Reconcile Migration 047 (Editorial Picks columns + index)
-- -----------------------------------------------------------------------------
ALTER TABLE public.articles
  ADD COLUMN IF NOT EXISTS is_editor_pick BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS editor_pick_order INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS editor_pick_at TIMESTAMPTZ DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS editor_pick_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_articles_editor_pick
  ON public.articles (is_editor_pick, editor_pick_order ASC)
  WHERE is_editor_pick = TRUE;

COMMIT;
