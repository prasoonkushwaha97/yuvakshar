-- Rollback for Migration 063: Privacy Policy, Data Rights Requests, Consent Records & Private Export Jobs
-- Preserves all existing unrelated tables and data.

DROP POLICY IF EXISTS "privacy_export_jobs_select_own" ON public.privacy_export_jobs;
DROP POLICY IF EXISTS "user_consent_records_select_own" ON public.user_consent_records;
DROP POLICY IF EXISTS "privacy_request_events_select_own_public" ON public.privacy_request_events;
DROP POLICY IF EXISTS "privacy_requests_select_own" ON public.privacy_requests;

DROP TABLE IF EXISTS public.privacy_export_jobs;
DROP TABLE IF EXISTS public.user_consent_records;
DROP TABLE IF EXISTS public.privacy_request_events;
DROP TABLE IF EXISTS public.privacy_request_internal_notes;
DROP TABLE IF EXISTS public.privacy_requests;

-- Note: Does not forcefully delete storage objects; remove privacy-exports objects via Storage API
-- if cleaning up the bucket completely.
