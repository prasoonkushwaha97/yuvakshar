-- Migration 054: Yuvakshar Digital Magazine Reconstruction (Strictly Non-Destructive)
-- Preserves all existing magazine tables, rows, and assets.
-- Adds dedicated private/public storage buckets, edition metadata, revision tracking,
-- magazine bookmarks, anonymous aggregated analytics, and operational logs.

BEGIN;

-- 1. Extend public.magazine_issues non-destructively
ALTER TABLE public.magazine_issues
  ADD COLUMN IF NOT EXISTS edition_label text,
  ADD COLUMN IF NOT EXISTS pdf_storage_path text,
  ADD COLUMN IF NOT EXISTS draft_pdf_storage_path text,
  ADD COLUMN IF NOT EXISTS pdf_public_url text,
  ADD COLUMN IF NOT EXISTS pdf_file_size bigint,
  ADD COLUMN IF NOT EXISTS pdf_revision text,
  ADD COLUMN IF NOT EXISTS page_count integer,
  ADD COLUMN IF NOT EXISTS cover_storage_path text,
  ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS scheduled_at timestamptz,
  ADD COLUMN IF NOT EXISTS unpublished_at timestamptz,
  ADD COLUMN IF NOT EXISTS official_chaupal_post_id uuid,
  ADD COLUMN IF NOT EXISTS notification_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS notification_status text,
  ADD COLUMN IF NOT EXISTS upload_status text NOT NULL DEFAULT 'ready',
  ADD COLUMN IF NOT EXISTS last_error text;

-- Ensure existing rows with recognizable month/year titles get normalized numeric month/year
UPDATE public.magazine_issues
SET
  month = CASE
    WHEN month IS NULL AND lower(title) ~ '(^|\s)january(\s|$)' THEN 1
    WHEN month IS NULL AND lower(title) ~ '(^|\s)february(\s|$)' THEN 2
    WHEN month IS NULL AND lower(title) ~ '(^|\s)march(\s|$)' THEN 3
    WHEN month IS NULL AND lower(title) ~ '(^|\s)april(\s|$)' THEN 4
    WHEN month IS NULL AND lower(title) ~ '(^|\s)may(\s|$)' THEN 5
    WHEN month IS NULL AND lower(title) ~ '(^|\s)june(\s|$)' THEN 6
    WHEN month IS NULL AND lower(title) ~ '(^|\s)july(\s|$)' THEN 7
    WHEN month IS NULL AND lower(title) ~ '(^|\s)august(\s|$)' THEN 8
    WHEN month IS NULL AND lower(title) ~ '(^|\s)september(\s|$)' THEN 9
    WHEN month IS NULL AND lower(title) ~ '(^|\s)october(\s|$)' THEN 10
    WHEN month IS NULL AND lower(title) ~ '(^|\s)november(\s|$)' THEN 11
    WHEN month IS NULL AND lower(title) ~ '(^|\s)december(\s|$)' THEN 12
    ELSE month
  END,
  year = CASE
    WHEN year IS NULL AND title ~ '20[0-9]{2}' THEN (substring(title from '(20[0-9]{2})'))::integer
    ELSE year
  END
WHERE month IS NULL OR year IS NULL;

-- Safe constraints (drop & re-add only our named constraints)
ALTER TABLE public.magazine_issues DROP CONSTRAINT IF EXISTS magazine_issues_month_range_check;
ALTER TABLE public.magazine_issues
  ADD CONSTRAINT magazine_issues_month_range_check
  CHECK (month IS NULL OR (month >= 1 AND month <= 12));

ALTER TABLE public.magazine_issues DROP CONSTRAINT IF EXISTS magazine_issues_year_range_check;
ALTER TABLE public.magazine_issues
  ADD CONSTRAINT magazine_issues_year_range_check
  CHECK (year IS NULL OR (year >= 2000 AND year <= 2100));

ALTER TABLE public.magazine_issues DROP CONSTRAINT IF EXISTS magazine_issues_upload_status_check;
ALTER TABLE public.magazine_issues
  ADD CONSTRAINT magazine_issues_upload_status_check
  CHECK (upload_status IN ('pending', 'ready', 'error'));

ALTER TABLE public.magazine_issues DROP CONSTRAINT IF EXISTS magazine_issues_page_count_check;
ALTER TABLE public.magazine_issues
  ADD CONSTRAINT magazine_issues_page_count_check
  CHECK (page_count IS NULL OR page_count >= 1);

-- Indexes for library sorting, scheduling, and single featured edition
CREATE UNIQUE INDEX IF NOT EXISTS idx_magazine_issues_single_featured
  ON public.magazine_issues (is_featured)
  WHERE is_featured = true;

CREATE INDEX IF NOT EXISTS idx_magazine_issues_public_order
  ON public.magazine_issues (status, year DESC NULLS LAST, month DESC NULLS LAST, published_at DESC NULLS LAST);

CREATE INDEX IF NOT EXISTS idx_magazine_issues_scheduled_due
  ON public.magazine_issues (scheduled_at)
  WHERE status = 'scheduled';

CREATE UNIQUE INDEX IF NOT EXISTS idx_magazine_issues_slug_unique
  ON public.magazine_issues (slug);

-- Tighten magazine_issues RLS: only Founder/Admin/Editor/Managing Editor/Editor-in-Chief may manage;
-- Public may ONLY read published editions; Draft/Scheduled/Unpublished stay strictly private.
DROP POLICY IF EXISTS "Allow public read on published magazine_issues" ON public.magazine_issues;
DROP POLICY IF EXISTS "Allow editorial read on all magazine_issues" ON public.magazine_issues;
DROP POLICY IF EXISTS "Allow editorial write on magazine_issues" ON public.magazine_issues;
DROP POLICY IF EXISTS "magazine_issues_select" ON public.magazine_issues;
DROP POLICY IF EXISTS "magazine_issues_insert" ON public.magazine_issues;
DROP POLICY IF EXISTS "magazine_issues_update" ON public.magazine_issues;
DROP POLICY IF EXISTS "magazine_issues_delete" ON public.magazine_issues;

CREATE POLICY "magazine_issues_public_select"
  ON public.magazine_issues
  FOR SELECT
  USING (
    lower(COALESCE(status, 'draft')) = 'published'
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND lower(COALESCE(p.status, 'active')) = 'active'
        AND lower(regexp_replace(COALESCE(p.role, ''), '[\s-]+', '_', 'g')) = ANY(
          ARRAY['founder', 'co_founder', 'admin', 'super_admin', 'editor', 'editor_in_chief', 'managing_editor']
        )
    )
  );

CREATE POLICY "magazine_issues_editorial_insert"
  ON public.magazine_issues
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND lower(COALESCE(p.status, 'active')) = 'active'
        AND lower(regexp_replace(COALESCE(p.role, ''), '[\s-]+', '_', 'g')) = ANY(
          ARRAY['founder', 'co_founder', 'admin', 'super_admin', 'editor', 'editor_in_chief', 'managing_editor']
        )
    )
  );

CREATE POLICY "magazine_issues_editorial_update"
  ON public.magazine_issues
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND lower(COALESCE(p.status, 'active')) = 'active'
        AND lower(regexp_replace(COALESCE(p.role, ''), '[\s-]+', '_', 'g')) = ANY(
          ARRAY['founder', 'co_founder', 'admin', 'super_admin', 'editor', 'editor_in_chief', 'managing_editor']
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND lower(COALESCE(p.status, 'active')) = 'active'
        AND lower(regexp_replace(COALESCE(p.role, ''), '[\s-]+', '_', 'g')) = ANY(
          ARRAY['founder', 'co_founder', 'admin', 'super_admin', 'editor', 'editor_in_chief', 'managing_editor']
        )
    )
  );

-- Only Founder may permanently delete a magazine edition
CREATE POLICY "magazine_issues_founder_delete"
  ON public.magazine_issues
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND lower(COALESCE(p.status, 'active')) = 'active'
        AND lower(COALESCE(p.role, '')) = 'founder'
    )
  );

-- 2. Magazine Bookmarks (owner-only; edition bookmark uses page_number IS NULL)
CREATE TABLE IF NOT EXISTS public.magazine_bookmarks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  issue_id uuid NOT NULL REFERENCES public.magazine_issues(id) ON DELETE CASCADE,
  page_number integer CHECK (page_number IS NULL OR page_number >= 1),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_magazine_bookmarks_unique
  ON public.magazine_bookmarks (user_id, issue_id, COALESCE(page_number, 0));

CREATE INDEX IF NOT EXISTS idx_magazine_bookmarks_user
  ON public.magazine_bookmarks (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_magazine_bookmarks_issue
  ON public.magazine_bookmarks (issue_id);

ALTER TABLE public.magazine_bookmarks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "magazine_bookmarks_owner_select" ON public.magazine_bookmarks;
DROP POLICY IF EXISTS "magazine_bookmarks_owner_insert" ON public.magazine_bookmarks;
DROP POLICY IF EXISTS "magazine_bookmarks_owner_delete" ON public.magazine_bookmarks;

CREATE POLICY "magazine_bookmarks_owner_select"
  ON public.magazine_bookmarks FOR SELECT
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "magazine_bookmarks_owner_insert"
  ON public.magazine_bookmarks FOR INSERT
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "magazine_bookmarks_owner_delete"
  ON public.magazine_bookmarks FOR DELETE
  USING (user_id = (SELECT auth.uid()));

-- 3. Anonymous Aggregated Magazine Analytics (NO user_id, NO IP, NO PII)
CREATE TABLE IF NOT EXISTS public.magazine_analytics_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  issue_id uuid REFERENCES public.magazine_issues(id) ON DELETE SET NULL,
  event_type text NOT NULL CHECK (event_type IN ('view', 'page_view', 'session_duration', 'completion', 'share', 'bookmark')),
  page_number integer CHECK (page_number IS NULL OR page_number >= 1),
  duration_seconds integer CHECK (duration_seconds IS NULL OR (duration_seconds >= 0 AND duration_seconds <= 7200)),
  session_hash text,
  traffic_source text CHECK (traffic_source IS NULL OR traffic_source IN ('direct', 'chaupal', 'notification', 'social', 'referral')),
  device_category text CHECK (device_category IS NULL OR device_category IN ('mobile', 'desktop', 'tablet')),
  country_code text,
  region_code text,
  event_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mag_analytics_event_date
  ON public.magazine_analytics_events (event_date DESC, event_type);

CREATE INDEX IF NOT EXISTS idx_mag_analytics_issue_date
  ON public.magazine_analytics_events (issue_id, event_date DESC);

CREATE INDEX IF NOT EXISTS idx_mag_analytics_page
  ON public.magazine_analytics_events (issue_id, page_number)
  WHERE page_number IS NOT NULL;

ALTER TABLE public.magazine_analytics_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "magazine_analytics_managers_select" ON public.magazine_analytics_events;

CREATE POLICY "magazine_analytics_managers_select"
  ON public.magazine_analytics_events FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND lower(COALESCE(p.status, 'active')) = 'active'
        AND lower(regexp_replace(COALESCE(p.role, ''), '[\s-]+', '_', 'g')) = ANY(
          ARRAY['founder', 'co_founder', 'admin', 'super_admin', 'editor_in_chief', 'managing_editor']
        )
    )
  );
-- Inserts are intentionally performed exclusively by server-side API route using service role.

-- 4. Minimal Operational / Error Logging (no PII)
CREATE TABLE IF NOT EXISTS public.magazine_operational_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  issue_id uuid REFERENCES public.magazine_issues(id) ON DELETE SET NULL,
  event_type text NOT NULL,
  status text NOT NULL CHECK (status IN ('ok', 'warning', 'error')),
  message text,
  details jsonb DEFAULT '{}'::jsonb,
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mag_ops_logs_created
  ON public.magazine_operational_logs (created_at DESC);

ALTER TABLE public.magazine_operational_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "magazine_ops_logs_managers_select" ON public.magazine_operational_logs;

CREATE POLICY "magazine_ops_logs_managers_select"
  ON public.magazine_operational_logs FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND lower(COALESCE(p.status, 'active')) = 'active'
        AND lower(regexp_replace(COALESCE(p.role, ''), '[\s-]+', '_', 'g')) = ANY(
          ARRAY['founder', 'co_founder', 'admin', 'super_admin', 'editor_in_chief', 'managing_editor']
        )
    )
  );

-- 5. Dedicated Magazine Storage Buckets (separate private draft vs public published boundaries)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('magazine-private', 'magazine-private', false, 52428800, ARRAY['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp']),
  ('magazine-published', 'magazine-published', true, 52428800, ARRAY['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Storage Policies: magazine-private (strictly authorized editorial users only)
DROP POLICY IF EXISTS "magazine_private_editorial_select" ON storage.objects;
DROP POLICY IF EXISTS "magazine_private_editorial_insert" ON storage.objects;
DROP POLICY IF EXISTS "magazine_private_editorial_update" ON storage.objects;
DROP POLICY IF EXISTS "magazine_private_editorial_delete" ON storage.objects;

CREATE POLICY "magazine_private_editorial_select"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'magazine-private'
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND lower(COALESCE(p.status, 'active')) = 'active'
        AND lower(regexp_replace(COALESCE(p.role, ''), '[\s-]+', '_', 'g')) = ANY(
          ARRAY['founder', 'co_founder', 'admin', 'super_admin', 'editor', 'editor_in_chief', 'managing_editor']
        )
    )
  );

CREATE POLICY "magazine_private_editorial_insert"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'magazine-private'
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND lower(COALESCE(p.status, 'active')) = 'active'
        AND lower(regexp_replace(COALESCE(p.role, ''), '[\s-]+', '_', 'g')) = ANY(
          ARRAY['founder', 'co_founder', 'admin', 'super_admin', 'editor', 'editor_in_chief', 'managing_editor']
        )
    )
  );

CREATE POLICY "magazine_private_editorial_update"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'magazine-private'
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND lower(COALESCE(p.status, 'active')) = 'active'
        AND lower(regexp_replace(COALESCE(p.role, ''), '[\s-]+', '_', 'g')) = ANY(
          ARRAY['founder', 'co_founder', 'admin', 'super_admin', 'editor', 'editor_in_chief', 'managing_editor']
        )
    )
  )
  WITH CHECK (
    bucket_id = 'magazine-private'
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND lower(COALESCE(p.status, 'active')) = 'active'
        AND lower(regexp_replace(COALESCE(p.role, ''), '[\s-]+', '_', 'g')) = ANY(
          ARRAY['founder', 'co_founder', 'admin', 'super_admin', 'editor', 'editor_in_chief', 'managing_editor']
        )
    )
  );

CREATE POLICY "magazine_private_founder_delete"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'magazine-private'
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND lower(COALESCE(p.status, 'active')) = 'active'
        AND lower(COALESCE(p.role, '')) = 'founder'
    )
  );

-- Storage Policies: magazine-published (public read, management publishers write)
DROP POLICY IF EXISTS "magazine_published_public_select" ON storage.objects;
DROP POLICY IF EXISTS "magazine_published_manager_insert" ON storage.objects;
DROP POLICY IF EXISTS "magazine_published_manager_update" ON storage.objects;
DROP POLICY IF EXISTS "magazine_published_manager_delete" ON storage.objects;

CREATE POLICY "magazine_published_public_select"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'magazine-published');

CREATE POLICY "magazine_published_manager_insert"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'magazine-published'
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND lower(COALESCE(p.status, 'active')) = 'active'
        AND lower(regexp_replace(COALESCE(p.role, ''), '[\s-]+', '_', 'g')) = ANY(
          ARRAY['founder', 'co_founder', 'admin', 'super_admin', 'editor_in_chief', 'managing_editor']
        )
    )
  );

CREATE POLICY "magazine_published_manager_update"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'magazine-published'
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND lower(COALESCE(p.status, 'active')) = 'active'
        AND lower(regexp_replace(COALESCE(p.role, ''), '[\s-]+', '_', 'g')) = ANY(
          ARRAY['founder', 'co_founder', 'admin', 'super_admin', 'editor_in_chief', 'managing_editor']
        )
    )
  )
  WITH CHECK (
    bucket_id = 'magazine-published'
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND lower(COALESCE(p.status, 'active')) = 'active'
        AND lower(regexp_replace(COALESCE(p.role, ''), '[\s-]+', '_', 'g')) = ANY(
          ARRAY['founder', 'co_founder', 'admin', 'super_admin', 'editor_in_chief', 'managing_editor']
        )
    )
  );

CREATE POLICY "magazine_published_manager_delete"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'magazine-published'
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND lower(COALESCE(p.status, 'active')) = 'active'
        AND lower(regexp_replace(COALESCE(p.role, ''), '[\s-]+', '_', 'g')) = ANY(
          ARRAY['founder', 'co_founder', 'admin', 'super_admin', 'editor_in_chief', 'managing_editor']
        )
    )
  );

COMMIT;
