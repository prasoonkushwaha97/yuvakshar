-- Migration 063: Privacy Policy, Data Rights Requests, Consent Records & Private Export Jobs
-- Additive, non-destructive migration. Does NOT alter or drop existing user/content tables.
-- Rollback: supabase/rollbacks/063_privacy_and_data_rights_rollback.sql

CREATE TABLE IF NOT EXISTS public.privacy_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_code text NOT NULL UNIQUE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  request_type text NOT NULL CHECK (
    request_type IN (
      'data_access',
      'data_correction',
      'data_deletion',
      'account_deletion',
      'consent_withdrawal',
      'privacy_complaint',
      'nomination',
      'other_statutory_right'
    )
  ),
  category text,
  status text NOT NULL DEFAULT 'submitted' CHECK (
    status IN (
      'submitted',
      'identity_verification_required',
      'under_review',
      'additional_info_required',
      'approved',
      'in_progress',
      'completed',
      'partially_completed',
      'rejected',
      'cancelled'
    )
  ),
  requester_name text NOT NULL,
  requester_email text NOT NULL,
  subject text NOT NULL,
  description text NOT NULL,
  target_reference text,
  supporting_notes text,
  identity_verified boolean NOT NULL DEFAULT false,
  identity_verified_at timestamptz,
  public_response text,
  rejection_reason text,
  assigned_to uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  resolved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  resolved_at timestamptz,
  cancelled_at timestamptz,
  is_guest_submission boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_privacy_requests_user_id ON public.privacy_requests(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_privacy_requests_status ON public.privacy_requests(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_privacy_requests_type ON public.privacy_requests(request_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_privacy_requests_email ON public.privacy_requests(lower(requester_email));

-- Dedicated locked-down table for internal administrative notes.
-- RLS is enabled with ZERO anon/authenticated policies so notes can ONLY be accessed
-- server-side via service_role after verifying manage_privacy_requests permission.
CREATE TABLE IF NOT EXISTS public.privacy_request_internal_notes (
  request_id uuid PRIMARY KEY REFERENCES public.privacy_requests(id) ON DELETE CASCADE,
  internal_notes text,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.privacy_request_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.privacy_requests(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_role text,
  event_type text NOT NULL CHECK (
    event_type IN (
      'submitted',
      'status_changed',
      'note_added',
      'response_updated',
      'identity_verified',
      'export_generated',
      'export_downloaded',
      'cancelled'
    )
  ),
  from_status text,
  to_status text,
  message text,
  is_internal boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_privacy_request_events_req ON public.privacy_request_events(request_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.user_consent_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  purpose_key text NOT NULL CHECK (
    purpose_key IN (
      'optional_email',
      'newsletter',
      'browser_push',
      'promotional_comms',
      'non_essential_analytics'
    )
  ),
  granted boolean NOT NULL,
  source text NOT NULL DEFAULT 'privacy_center' CHECK (
    source IN (
      'privacy_center',
      'notification_settings',
      'account_registration',
      'withdrawal_action'
    )
  ),
  policy_version text NOT NULL DEFAULT '2026-12-28',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_consent_records_user ON public.user_consent_records(user_id, purpose_key, created_at DESC);

CREATE TABLE IF NOT EXISTS public.privacy_export_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid REFERENCES public.privacy_requests(id) ON DELETE SET NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  format text NOT NULL DEFAULT 'json' CHECK (format IN ('json', 'csv')),
  storage_bucket text NOT NULL DEFAULT 'privacy-exports',
  storage_path text,
  status text NOT NULL DEFAULT 'ready' CHECK (
    status IN ('pending', 'ready', 'downloaded', 'expired', 'failed')
  ),
  record_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  expires_at timestamptz NOT NULL,
  downloaded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_privacy_export_jobs_user ON public.privacy_export_jobs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_privacy_export_jobs_expires ON public.privacy_export_jobs(expires_at) WHERE status = 'ready';

-- Enable Row Level Security (strict least-privilege)
ALTER TABLE public.privacy_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.privacy_request_internal_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.privacy_request_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_consent_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.privacy_export_jobs ENABLE ROW LEVEL SECURITY;

-- Note: All writes, admin reads (with internal_notes), and guest submissions flow through
-- validated server actions using service_role after server-side auth & RBAC verification.
-- Authenticated users may only SELECT their own non-internal records directly.
DROP POLICY IF EXISTS "privacy_requests_select_own" ON public.privacy_requests;
CREATE POLICY "privacy_requests_select_own"
  ON public.privacy_requests FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "privacy_request_events_select_own_public" ON public.privacy_request_events;
CREATE POLICY "privacy_request_events_select_own_public"
  ON public.privacy_request_events FOR SELECT
  TO authenticated
  USING (
    is_internal = false
    AND EXISTS (
      SELECT 1 FROM public.privacy_requests pr
      WHERE pr.id = request_id AND pr.user_id = (select auth.uid())
    )
  );

DROP POLICY IF EXISTS "user_consent_records_select_own" ON public.user_consent_records;
CREATE POLICY "user_consent_records_select_own"
  ON public.user_consent_records FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "privacy_export_jobs_select_own" ON public.privacy_export_jobs;
CREATE POLICY "privacy_export_jobs_select_own"
  ON public.privacy_export_jobs FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

-- Private storage bucket for short-lived personal data exports (ZERO public read policies)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'privacy-exports',
  'privacy-exports',
  false,
  10485760,
  ARRAY['application/json', 'text/csv']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['application/json', 'text/csv'];
