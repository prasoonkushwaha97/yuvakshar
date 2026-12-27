-- Rollback for Migration 056 (Non-destructive & distinguishes original Members vs migrated Subscribers)
BEGIN;

-- Restore ONLY accounts originally recorded as Subscriber before migration 056
UPDATE public.profiles p
SET role = b.previous_role
FROM public.legacy_subscriber_role_backup b
WHERE p.id = b.user_id
  AND p.role = 'Member';

DROP TRIGGER IF EXISTS trg_prevent_last_active_founder ON public.profiles;
DROP FUNCTION IF EXISTS public.prevent_removing_last_active_founder();

DROP TRIGGER IF EXISTS trg_revoke_magazine_delegation_on_profile_change ON public.profiles;
DROP FUNCTION IF EXISTS public.revoke_magazine_delegation_if_ineligible();

DROP POLICY IF EXISTS "magazine_published_delegate_delete" ON storage.objects;
DROP POLICY IF EXISTS "magazine_published_delegate_update" ON storage.objects;
DROP POLICY IF EXISTS "magazine_published_delegate_insert" ON storage.objects;

DROP FUNCTION IF EXISTS public.set_magazine_publisher_delegation(uuid, text);
DROP FUNCTION IF EXISTS public.can_publish_magazine(uuid);

DROP TABLE IF EXISTS public.magazine_publisher_delegation_audit;
DROP TABLE IF EXISTS public.magazine_publisher_delegation;
DROP TABLE IF EXISTS public.legacy_subscriber_role_backup;

COMMIT;
