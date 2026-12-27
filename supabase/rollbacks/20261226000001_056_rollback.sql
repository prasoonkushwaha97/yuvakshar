-- Rollback for Migration 056
-- Restores affected database objects, policies, defaults, and backed-up Subscriber role records.
-- Does NOT destroy user accounts, articles, magazine issues, or historical records.
BEGIN;

-- 1. Restore ONLY accounts originally recorded as Subscriber before migration 056
UPDATE public.profiles p
SET role = b.previous_role
FROM public.legacy_subscriber_role_backup b
WHERE p.id = b.user_id
  AND p.role = 'Member';

-- 2. Restore previous profiles.role column default
ALTER TABLE public.profiles ALTER COLUMN role SET DEFAULT 'Subscriber';

-- 3. Drop triggers & helper functions added by migration 056
DROP TRIGGER IF EXISTS trg_prevent_last_active_founder ON public.profiles;
DROP FUNCTION IF EXISTS public.prevent_removing_last_active_founder();

DROP TRIGGER IF EXISTS trg_revoke_magazine_delegation_on_profile_change ON public.profiles;
DROP FUNCTION IF EXISTS public.revoke_magazine_delegation_if_ineligible();

-- 4. Restore previous magazine-published storage policies (from migration 054)
DROP POLICY IF EXISTS "magazine_published_delegate_delete" ON storage.objects;
DROP POLICY IF EXISTS "magazine_published_delegate_update" ON storage.objects;
DROP POLICY IF EXISTS "magazine_published_delegate_insert" ON storage.objects;

DROP POLICY IF EXISTS "magazine_published_manager_insert" ON storage.objects;
DROP POLICY IF EXISTS "magazine_published_manager_update" ON storage.objects;
DROP POLICY IF EXISTS "magazine_published_manager_delete" ON storage.objects;

CREATE POLICY "magazine_published_manager_insert"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'magazine-published'::text
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND lower(COALESCE(p.status, 'active')) = 'active'
        AND lower(regexp_replace(COALESCE(p.role, ''), '[\s-]+', '_', 'g'))
            = ANY (ARRAY['founder','co_founder','admin','super_admin','editor_in_chief','managing_editor'])
    )
  );

CREATE POLICY "magazine_published_manager_update"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'magazine-published'::text
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND lower(COALESCE(p.status, 'active')) = 'active'
        AND lower(regexp_replace(COALESCE(p.role, ''), '[\s-]+', '_', 'g'))
            = ANY (ARRAY['founder','co_founder','admin','super_admin','editor_in_chief','managing_editor'])
    )
  )
  WITH CHECK (
    bucket_id = 'magazine-published'::text
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND lower(COALESCE(p.status, 'active')) = 'active'
        AND lower(regexp_replace(COALESCE(p.role, ''), '[\s-]+', '_', 'g'))
            = ANY (ARRAY['founder','co_founder','admin','super_admin','editor_in_chief','managing_editor'])
    )
  );

CREATE POLICY "magazine_published_manager_delete"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'magazine-published'::text
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND lower(COALESCE(p.status, 'active')) = 'active'
        AND lower(regexp_replace(COALESCE(p.role, ''), '[\s-]+', '_', 'g'))
            = ANY (ARRAY['founder','co_founder','admin','super_admin','editor_in_chief','managing_editor'])
    )
  );

-- 5. Drop delegation RPC, helper, audit & delegation tables, and backup table
DROP FUNCTION IF EXISTS public.set_magazine_publisher_delegation(uuid, text);
DROP FUNCTION IF EXISTS public.can_publish_magazine(uuid);

DROP TABLE IF EXISTS public.magazine_publisher_delegation_audit;
DROP TABLE IF EXISTS public.magazine_publisher_delegation;
DROP TABLE IF EXISTS public.legacy_subscriber_role_backup;

-- NOTE: handle_new_user() is intentionally NOT reverted to the pre-056 version
-- because the pre-056 trigger lacked search_path and safe username generation
-- (and assigned legacy 'Super Admin'/'Subscriber' roles). Leaving the safe
-- 'Member' trigger in place prevents signup outages and privilege escalation.

COMMIT;
