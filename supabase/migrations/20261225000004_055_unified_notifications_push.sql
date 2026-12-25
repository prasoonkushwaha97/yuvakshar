-- Migration 055: Yuvakshar Production-Ready Unified Notification & Web Push System
-- Strictly non-destructive. Reuses existing notifications, notification_preferences,
-- notification_templates, and homepage_notifications tables.

BEGIN;

-- 1. Web Push Subscriptions (supports multiple devices per user + anonymous public subscribers)
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  platform text NOT NULL DEFAULT 'web',
  device_label text,
  categories jsonb NOT NULL DEFAULT '{"news":true,"breaking_news":true,"articles":true,"magazine":true,"announcements":true}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  failure_count integer NOT NULL DEFAULT 0,
  last_error text,
  last_used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_push_subs_user_active
  ON public.push_subscriptions (user_id, is_active)
  WHERE user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_push_subs_active
  ON public.push_subscriptions (is_active, created_at DESC)
  WHERE is_active = true;

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "push_subs_owner_select" ON public.push_subscriptions;
DROP POLICY IF EXISTS "push_subs_owner_insert" ON public.push_subscriptions;
DROP POLICY IF EXISTS "push_subs_owner_update" ON public.push_subscriptions;
DROP POLICY IF EXISTS "push_subs_owner_delete" ON public.push_subscriptions;

CREATE POLICY "push_subs_owner_select"
  ON public.push_subscriptions FOR SELECT
  USING (
    user_id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND lower(COALESCE(p.status, 'active')) = 'active'
        AND lower(regexp_replace(COALESCE(p.role, ''), '[\s-]+', '_', 'g')) = ANY(
          ARRAY['founder', 'co_founder', 'admin', 'super_admin']
        )
    )
  );

CREATE POLICY "push_subs_owner_insert"
  ON public.push_subscriptions FOR INSERT
  WITH CHECK (user_id IS NULL OR user_id = (SELECT auth.uid()));

CREATE POLICY "push_subs_owner_update"
  ON public.push_subscriptions FOR UPDATE
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "push_subs_owner_delete"
  ON public.push_subscriptions FOR DELETE
  USING (user_id = (SELECT auth.uid()));

-- 2. Notification Campaigns (Manual & Scheduled Broadcasts)
CREATE TABLE IF NOT EXISTS public.notification_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  body text NOT NULL,
  category text NOT NULL DEFAULT 'announcements',
  icon_url text,
  image_url text,
  action_url text NOT NULL DEFAULT '/',
  target_audience text NOT NULL DEFAULT 'all_eligible'
    CHECK (target_audience IN ('all_eligible', 'registered', 'anonymous', 'category', 'editorial', 'specific_users')),
  target_user_ids uuid[] DEFAULT '{}'::uuid[],
  channels jsonb NOT NULL DEFAULT '{"in_app":true,"push":true}'::jsonb,
  priority text NOT NULL DEFAULT 'normal'
    CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'scheduled', 'processing', 'sent', 'cancelled', 'failed')),
  idempotency_key text UNIQUE,
  scheduled_at timestamptz,
  expires_at timestamptz,
  sent_at timestamptz,
  total_targets integer NOT NULL DEFAULT 0,
  accepted_count integer NOT NULL DEFAULT 0,
  failed_count integer NOT NULL DEFAULT 0,
  expired_count integer NOT NULL DEFAULT 0,
  click_count integer NOT NULL DEFAULT 0,
  last_error text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notif_campaigns_status_sched
  ON public.notification_campaigns (status, scheduled_at)
  WHERE status IN ('scheduled', 'processing');

ALTER TABLE public.notification_campaigns ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "notif_campaigns_managers_all" ON public.notification_campaigns;
CREATE POLICY "notif_campaigns_managers_all"
  ON public.notification_campaigns FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND lower(COALESCE(p.status, 'active')) = 'active'
        AND lower(regexp_replace(COALESCE(p.role, ''), '[\s-]+', '_', 'g')) = ANY(
          ARRAY['founder', 'co_founder', 'admin', 'super_admin', 'editor_in_chief', 'managing_editor']
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND lower(COALESCE(p.status, 'active')) = 'active'
        AND lower(regexp_replace(COALESCE(p.role, ''), '[\s-]+', '_', 'g')) = ANY(
          ARRAY['founder', 'co_founder', 'admin', 'super_admin', 'editor_in_chief', 'managing_editor']
        )
    )
  );

-- 3. Durable Async Notification Delivery Queue
CREATE TABLE IF NOT EXISTS public.notification_delivery_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid REFERENCES public.notification_campaigns(id) ON DELETE SET NULL,
  event_key text NOT NULL,
  dedup_key text UNIQUE,
  category text NOT NULL DEFAULT 'announcements',
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  target_filter jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'processing', 'completed', 'failed', 'cancelled')),
  attempts integer NOT NULL DEFAULT 0,
  max_attempts integer NOT NULL DEFAULT 3,
  next_retry_at timestamptz NOT NULL DEFAULT now(),
  last_error text,
  processed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notif_jobs_ready
  ON public.notification_delivery_jobs (status, next_retry_at)
  WHERE status = 'queued';

ALTER TABLE public.notification_delivery_jobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "notif_jobs_admins_select" ON public.notification_delivery_jobs;
CREATE POLICY "notif_jobs_admins_select"
  ON public.notification_delivery_jobs FOR SELECT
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

-- 4. Delivery Logs & Click Analytics (push service acceptance ≠ guaranteed device display)
CREATE TABLE IF NOT EXISTS public.notification_delivery_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid REFERENCES public.notification_delivery_jobs(id) ON DELETE SET NULL,
  campaign_id uuid REFERENCES public.notification_campaigns(id) ON DELETE SET NULL,
  subscription_id uuid REFERENCES public.push_subscriptions(id) ON DELETE SET NULL,
  channel text NOT NULL CHECK (channel IN ('push', 'in_app')),
  status text NOT NULL CHECK (status IN ('accepted', 'failed', 'expired', 'clicked', 'skipped')),
  http_status integer,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notif_logs_campaign_status
  ON public.notification_delivery_logs (campaign_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notif_logs_created
  ON public.notification_delivery_logs (created_at DESC);

ALTER TABLE public.notification_delivery_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "notif_logs_admins_select" ON public.notification_delivery_logs;
CREATE POLICY "notif_logs_admins_select"
  ON public.notification_delivery_logs FOR SELECT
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

-- 5. Configurable Automatic Notification Rules
CREATE TABLE IF NOT EXISTS public.notification_rules (
  rule_key text PRIMARY KEY,
  label_hi text NOT NULL,
  category text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  push_enabled boolean NOT NULL DEFAULT false,
  in_app_enabled boolean NOT NULL DEFAULT true,
  min_interval_minutes integer NOT NULL DEFAULT 15,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.notification_rules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "notif_rules_admins_all" ON public.notification_rules;
CREATE POLICY "notif_rules_admins_all"
  ON public.notification_rules FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND lower(COALESCE(p.status, 'active')) = 'active'
        AND lower(regexp_replace(COALESCE(p.role, ''), '[\s-]+', '_', 'g')) = ANY(
          ARRAY['founder', 'co_founder', 'admin', 'super_admin', 'editor_in_chief', 'managing_editor']
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND lower(COALESCE(p.status, 'active')) = 'active'
        AND lower(regexp_replace(COALESCE(p.role, ''), '[\s-]+', '_', 'g')) = ANY(
          ARRAY['founder', 'co_founder', 'admin', 'super_admin', 'editor_in_chief', 'managing_editor']
        )
    )
  );

INSERT INTO public.notification_rules (rule_key, label_hi, category, enabled, push_enabled, in_app_enabled, min_interval_minutes)
VALUES
  ('news_published', 'नए समाचार प्रकाशन', 'news', true, false, true, 30),
  ('breaking_news', 'ब्रेकिंग न्यूज़ प्रकाशन', 'breaking_news', true, true, true, 5),
  ('article_published', 'नए लेख प्रकाशन', 'articles', true, false, true, 30),
  ('magazine_published', 'नई पत्रिका प्रकाशन', 'magazine', true, true, true, 60),
  ('chaupal_activity', 'चौपाल गतिविधि (उत्तर/उल्लेख)', 'chaupal', true, false, true, 10),
  ('editorial_workflow', 'संपादकीय कार्यप्रवाह अपडेट', 'editorial', true, false, true, 0),
  ('system_announcements', 'प्रशासनिक एवं सिस्टम घोषणाएँ', 'announcements', true, true, true, 15)
ON CONFLICT (rule_key) DO NOTHING;

-- 6. Notification Audit Logs
CREATE TABLE IF NOT EXISTS public.notification_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  details jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notif_audit_created
  ON public.notification_audit_logs (created_at DESC);

ALTER TABLE public.notification_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "notif_audit_admins_select" ON public.notification_audit_logs;
CREATE POLICY "notif_audit_admins_select"
  ON public.notification_audit_logs FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND lower(COALESCE(p.status, 'active')) = 'active'
        AND lower(regexp_replace(COALESCE(p.role, ''), '[\s-]+', '_', 'g')) = ANY(
          ARRAY['founder', 'co_founder', 'admin', 'super_admin']
        )
    )
  );

-- 7. Seed Hindi-first Notification Templates (idempotent)
INSERT INTO public.notification_templates (name, category, subject_template, body_template, version)
SELECT v.name, v.category, v.subject, v.body, 1
FROM (VALUES
  ('news_default', 'Editorial', 'युवाक्षर | नया समाचार', '{{headline}}'),
  ('breaking_news_default', 'Editorial', 'युवाक्षर | ब्रेकिंग न्यूज़', '{{headline}}'),
  ('magazine_default', 'Editorial', 'युवाक्षर | नई पत्रिका', 'युवाक्षर का नया अंक ({{issue_label}}) प्रकाशित हो गया है।'),
  ('chaupal_default', 'Community', 'चौपाल | नई प्रतिक्रिया', 'आपकी पोस्ट पर नई प्रतिक्रिया आई है।'),
  ('editorial_default', 'Editorial', 'संपादकीय सूचना', 'आपके लेख की संपादकीय स्थिति अपडेट हुई है।')
) AS v(name, category, subject, body)
WHERE NOT EXISTS (
  SELECT 1 FROM public.notification_templates t WHERE t.name = v.name
);

COMMIT;
