-- =============================================================================
-- Migration 053: P0 Hotfix — Fix public.handle_new_user() Registration Failure
-- Status: PREPARED FOR OWNER APPROVAL — DO NOT APPLY TO PRODUCTION WITHOUT APPROVAL
-- Project: Yuvakshar (fbvffiotmlxypxmtlrsz)
-- Root Cause:
--   Production trigger `on_auth_user_created` calls pre-048 `handle_new_user()`,
--   which inserts into `public.profiles (id, name, role, status, created_at)`
--   WITHOUT `username`. Because `public.profiles.username` is NOT NULL with no
--   default (constraint `profiles_username_check`: ^[a-zA-Z0-9_.-]{3,30}$), EVERY
--   new user signup fails with PostgreSQL error 23502 and rolls back auth.users
--   ("Database error saving new user").
--   It also assigned 'Super Admin' if profiles were empty, violating
--   `profiles_role_check`, and lacked `SET search_path = public`.
--
-- Safety:
--   - Additive, non-destructive, zero downtime, zero data loss.
--   - Preserves all existing auth.users, auth.identities, and public.profiles.
--   - Identical to the handle_new_user() fix in migration 048 (fully idempotent).
--   - Always assigns default least-privilege role 'Subscriber' and status 'active'.
--   - Generates valid, unique username matching ^[a-zA-Z0-9_.-]{3,30}$.
-- =============================================================================

BEGIN;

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

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

COMMIT;
