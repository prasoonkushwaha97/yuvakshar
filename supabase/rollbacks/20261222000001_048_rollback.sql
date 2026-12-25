-- Rollback for Migration 048
-- CAUTION: Only run if rolling back immediately after a failed release and before
-- untrusted public traffic relies on hardened RLS. Re-enabling old permissive policies
-- re-introduces critical security vulnerabilities documented in SECURITY_REPORT.md.

BEGIN;

DROP TRIGGER IF EXISTS trg_prevent_profile_privilege_escalation ON public.profiles;
DROP FUNCTION IF EXISTS public.prevent_profile_privilege_escalation();

DROP INDEX IF EXISTS public.idx_articles_editor_pick;
ALTER TABLE public.articles
  DROP COLUMN IF EXISTS editor_pick_at,
  DROP COLUMN IF EXISTS editor_pick_by;

-- NOTE: Restoring old empty public.notifications schema requires dropping the 046 schema;
-- do NOT drop if rows have been inserted since 048 was applied. Export rows first!

-- Restore auth_has_role/handle_new_user/RLS policies only from verified pre-migration pg_dump snapshot.
-- See docs/audit/ROLLBACK_PLAN.md for full point-in-time recovery steps.

COMMIT;
