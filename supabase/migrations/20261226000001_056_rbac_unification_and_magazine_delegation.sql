-- Migration 056: Yuvakshar RBAC Unification (4 Canonical Roles) & Magazine Publisher Delegation
-- Strictly NON-DESTRUCTIVE. Rehearse on staging BEFORE production approval.
-- Canonical Platform Roles: Founder, Admin, Editor, Member (legacy Subscriber -> Member safely).

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Restricted backup table for safe, distinguishable Subscriber -> Member rollback
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.legacy_subscriber_role_backup (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  previous_role text NOT NULL DEFAULT 'Subscriber',
  migrated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.legacy_subscriber_role_backup ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "legacy_sub_backup_founder_only" ON public.legacy_subscriber_role_backup;
CREATE POLICY "legacy_sub_backup_founder_only"
  ON public.legacy_subscriber_role_backup FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND lower(COALESCE(p.status, 'active')) = 'active'
        AND p.role = 'Founder'
    )
  );

-- Record existing Subscriber accounts before migrating (idempotent)
INSERT INTO public.legacy_subscriber_role_backup (user_id, previous_role)
SELECT id, role
FROM public.profiles
WHERE role = 'Subscriber'
ON CONFLICT (user_id) DO NOTHING;

-- Migrate legacy Subscriber -> Member in place (preserves all IDs, statuses, content, subscriptions)
UPDATE public.profiles
SET role = 'Member'
WHERE role = 'Subscriber';

-- Tighten profiles role default to Member (keep Subscriber temporarily allowed ONLY until app rollout completes,
-- OR validate zero Subscriber rows before tightening in Phase 2).
ALTER TABLE public.profiles ALTER COLUMN role SET DEFAULT 'Member';

-- ---------------------------------------------------------------------------
-- 2. Single-Row Magazine Publisher Delegation + Immutable Audit Log
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.magazine_publisher_delegation (
  id integer PRIMARY KEY CHECK (id = 1),
  editor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_at timestamptz,
  reason text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Initialize empty single row (no Editor auto-designated!)
INSERT INTO public.magazine_publisher_delegation (id, editor_id, assigned_by, assigned_at, reason)
VALUES (1, NULL, NULL, NULL, 'Initial empty state — only Founder may publish magazine issues')
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.magazine_publisher_delegation ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "mag_delegation_staff_select" ON public.magazine_publisher_delegation;
CREATE POLICY "mag_delegation_staff_select"
  ON public.magazine_publisher_delegation FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND lower(COALESCE(p.status, 'active')) = 'active'
        AND p.role IN ('Founder', 'Admin', 'Editor')
    )
  );
-- Direct INSERT/UPDATE/DELETE intentionally denied; all mutations go through Founder-only RPC.

CREATE TABLE IF NOT EXISTS public.magazine_publisher_delegation_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  action text NOT NULL CHECK (action IN ('assign', 'replace', 'revoke', 'auto_revoke')),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  previous_editor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  new_editor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.magazine_publisher_delegation_audit ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "mag_delegation_audit_founder_select" ON public.magazine_publisher_delegation_audit;
CREATE POLICY "mag_delegation_audit_founder_select"
  ON public.magazine_publisher_delegation_audit FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND lower(COALESCE(p.status, 'active')) = 'active'
        AND p.role = 'Founder'
    )
  );

-- ---------------------------------------------------------------------------
-- 3. Authoritative DB Capability Helper: can_publish_magazine(user_id)
-- Only active Founder OR currently delegated active Editor may publish issues.
-- Admin is ALWAYS denied final magazine publication.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.can_publish_magazine(p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = p_user_id
      AND lower(COALESCE(p.status, 'active')) = 'active'
      AND (
        p.role = 'Founder'
        OR (
          p.role = 'Editor'
          AND EXISTS (
            SELECT 1
            FROM public.magazine_publisher_delegation d
            WHERE d.id = 1
              AND d.editor_id = p_user_id
          )
        )
      )
  );
$$;

REVOKE ALL ON FUNCTION public.can_publish_magazine(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_publish_magazine(uuid) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. Atomic Founder-only RPC to Assign / Replace / Revoke Delegation
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_magazine_publisher_delegation(
  p_editor_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS public.magazine_publisher_delegation
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id uuid := auth.uid();
  v_actor_role text;
  v_actor_status text;
  v_prev_editor uuid;
  v_target_role text;
  v_target_status text;
  v_action text;
  v_row public.magazine_publisher_delegation;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Unauthenticated';
  END IF;

  SELECT role, lower(COALESCE(status, 'active'))
  INTO v_actor_role, v_actor_status
  FROM public.profiles
  WHERE id = v_actor_id;

  IF v_actor_role IS DISTINCT FROM 'Founder' OR v_actor_status IS DISTINCT FROM 'active' THEN
    RAISE EXCEPTION 'Only an active Founder may manage magazine publishing delegation';
  END IF;

  -- Lock the singleton row to prevent concurrent races
  SELECT editor_id INTO v_prev_editor
  FROM public.magazine_publisher_delegation
  WHERE id = 1
  FOR UPDATE;

  IF p_editor_id IS NOT NULL THEN
    SELECT role, lower(COALESCE(status, 'active'))
    INTO v_target_role, v_target_status
    FROM public.profiles
    WHERE id = p_editor_id;

    IF v_target_role IS DISTINCT FROM 'Editor' OR v_target_status IS DISTINCT FROM 'active' THEN
      RAISE EXCEPTION 'Selected account must be an active Editor';
    END IF;
  END IF;

  IF p_editor_id IS NULL THEN
    v_action := 'revoke';
  ELSIF v_prev_editor IS NULL THEN
    v_action := 'assign';
  ELSE
    v_action := 'replace';
  END IF;

  UPDATE public.magazine_publisher_delegation
  SET
    editor_id = p_editor_id,
    assigned_by = v_actor_id,
    assigned_at = CASE WHEN p_editor_id IS NULL THEN NULL ELSE now() END,
    reason = left(COALESCE(NULLIF(trim(p_reason), ''), v_action), 300),
    updated_at = now()
  WHERE id = 1
  RETURNING * INTO v_row;

  IF v_prev_editor IS DISTINCT FROM p_editor_id THEN
    INSERT INTO public.magazine_publisher_delegation_audit (
      action, actor_id, previous_editor_id, new_editor_id, reason
    ) VALUES (
      v_action, v_actor_id, v_prev_editor, p_editor_id,
      left(COALESCE(NULLIF(trim(p_reason), ''), v_action), 300)
    );
  END IF;

  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.set_magazine_publisher_delegation(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_magazine_publisher_delegation(uuid, text) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 5. Auto-Revoke Trigger: demotion, suspension, or removal clears grant immediately
-- Reactivation or later promotion NEVER resurrects an old grant.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.revoke_magazine_delegation_if_ineligible()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_delegated_id uuid;
BEGIN
  SELECT editor_id INTO v_delegated_id
  FROM public.magazine_publisher_delegation
  WHERE id = 1
  FOR UPDATE;

  IF v_delegated_id IS NULL THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  IF TG_OP = 'DELETE' AND OLD.id = v_delegated_id THEN
    UPDATE public.magazine_publisher_delegation
    SET editor_id = NULL, assigned_at = NULL, reason = 'Auto-revoked: account removed', updated_at = now()
    WHERE id = 1;

    INSERT INTO public.magazine_publisher_delegation_audit (
      action, actor_id, previous_editor_id, new_editor_id, reason
    ) VALUES (
      'auto_revoke', auth.uid(), v_delegated_id, NULL, 'Account removed'
    );
  ELSIF TG_OP = 'UPDATE' AND NEW.id = v_delegated_id THEN
    IF NEW.role IS DISTINCT FROM 'Editor' OR lower(COALESCE(NEW.status, 'active')) IS DISTINCT FROM 'active' THEN
      UPDATE public.magazine_publisher_delegation
      SET editor_id = NULL, assigned_at = NULL, reason = 'Auto-revoked: account no longer an active Editor', updated_at = now()
      WHERE id = 1;

      INSERT INTO public.magazine_publisher_delegation_audit (
        action, actor_id, previous_editor_id, new_editor_id, reason
      ) VALUES (
        'auto_revoke', auth.uid(), v_delegated_id, NULL,
        format('Role=%s, Status=%s', COALESCE(NEW.role, 'null'), COALESCE(NEW.status, 'null'))
      );
    END IF;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_revoke_magazine_delegation_on_profile_change ON public.profiles;
CREATE TRIGGER trg_revoke_magazine_delegation_on_profile_change
  AFTER UPDATE OF role, status OR DELETE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.revoke_magazine_delegation_if_ineligible();

-- ---------------------------------------------------------------------------
-- 6. Update handle_new_user() default role to Member (safe username generation)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_raw_name text;
  v_base_username text;
  v_username text;
  v_suffix integer := 0;
BEGIN
  v_raw_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data->>'name'), ''),
    NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''),
    NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
    'Member'
  );

  v_base_username := lower(regexp_replace(
    COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'username'), ''), split_part(COALESCE(NEW.email, ''), '@', 1), 'member'),
    '[^a-zA-Z0-9_.-]+', '', 'g'
  ));
  IF length(v_base_username) < 3 THEN
    v_base_username := 'member' || substr(replace(NEW.id::text, '-', ''), 1, 6);
  END IF;
  v_base_username := left(v_base_username, 24);
  v_username := v_base_username;

  WHILE EXISTS (SELECT 1 FROM public.profiles WHERE lower(username) = lower(v_username)) LOOP
    v_suffix := v_suffix + 1;
    v_username := left(v_base_username, 24) || v_suffix::text;
  END LOOP;

  INSERT INTO public.profiles (id, name, username, role, status, created_at)
  VALUES (NEW.id, left(v_raw_name, 100), v_username, 'Member', 'active', now())
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- 7. Tighten magazine-published storage policies to use can_publish_magazine()
-- (Admin is denied publishing/overwriting/deleting public magazine PDFs!)
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "magazine_published_manager_insert" ON storage.objects;
DROP POLICY IF EXISTS "magazine_published_manager_update" ON storage.objects;
DROP POLICY IF EXISTS "magazine_published_manager_delete" ON storage.objects;

CREATE POLICY "magazine_published_delegate_insert"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'magazine-published' AND public.can_publish_magazine((SELECT auth.uid())));

CREATE POLICY "magazine_published_delegate_update"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'magazine-published' AND public.can_publish_magazine((SELECT auth.uid())))
  WITH CHECK (bucket_id = 'magazine-published' AND public.can_publish_magazine((SELECT auth.uid())));

CREATE POLICY "magazine_published_delegate_delete"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'magazine-published' AND public.can_publish_magazine((SELECT auth.uid())));

-- Track last active Founder protection trigger
CREATE OR REPLACE FUNCTION public.prevent_removing_last_active_founder()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_remaining integer;
BEGIN
  IF (TG_OP = 'DELETE' AND OLD.role = 'Founder' AND lower(COALESCE(OLD.status, 'active')) = 'active')
     OR (TG_OP = 'UPDATE' AND OLD.role = 'Founder' AND lower(COALESCE(OLD.status, 'active')) = 'active'
         AND (NEW.role IS DISTINCT FROM 'Founder' OR lower(COALESCE(NEW.status, 'active')) IS DISTINCT FROM 'active'))
  THEN
    SELECT count(*) INTO v_remaining
    FROM public.profiles
    WHERE role = 'Founder'
      AND lower(COALESCE(status, 'active')) = 'active'
      AND id <> OLD.id;

    IF v_remaining < 1 THEN
      RAISE EXCEPTION 'Cannot remove, suspend, or demote the last active Founder';
    END IF;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_last_active_founder ON public.profiles;
CREATE TRIGGER trg_prevent_last_active_founder
  BEFORE UPDATE OF role, status OR DELETE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_removing_last_active_founder();

COMMIT;
