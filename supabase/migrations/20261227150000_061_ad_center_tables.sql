-- Migration 061: Optional dedicated tables for Yuvakshar Ad Center (first-party advertising)
-- Additive and non-destructive. Default runtime uses site_settings (ad_center_config / ad_center_private_advertisers)
-- with strict server-only RBAC so production operates safely with ZERO unapproved DDL.
-- Apply to staging first and obtain explicit owner approval before applying to production.

BEGIN;

CREATE TABLE IF NOT EXISTS public.ad_center_advertisers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  company text,
  contact_email text,
  contact_phone text,
  notes text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'archived')),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ad_center_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  advertiser_id uuid REFERENCES public.ad_center_advertisers(id) ON DELETE SET NULL,
  name text NOT NULL,
  slot_id text NOT NULL CHECK (slot_id IN ('AD01', 'AD02', 'AD03', 'AD04', 'AD05', 'AD06', 'AD07', 'AD08')),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'active', 'paused', 'completed', 'archived')),
  priority integer NOT NULL DEFAULT 10,
  desktop_image_url text NOT NULL,
  mobile_image_url text,
  alt_text text NOT NULL DEFAULT 'विज्ञापन',
  destination_url text NOT NULL,
  label text NOT NULL DEFAULT 'विज्ञापन',
  device_target text NOT NULL DEFAULT 'all' CHECK (device_target IN ('all', 'desktop', 'mobile')),
  excluded_categories text[] NOT NULL DEFAULT '{}',
  start_at timestamptz,
  end_at timestamptz,
  impressions bigint NOT NULL DEFAULT 0,
  viewable_impressions bigint NOT NULL DEFAULT 0,
  clicks bigint NOT NULL DEFAULT 0,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ad_center_campaigns_slot_status
  ON public.ad_center_campaigns (slot_id, status, priority DESC);

ALTER TABLE public.ad_center_advertisers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_center_campaigns ENABLE ROW LEVEL SECURITY;

-- Strict RLS: private advertisers readable/writable only by Founder/Admin
DROP POLICY IF EXISTS "ad_center_advertisers_admin_all" ON public.ad_center_advertisers;
CREATE POLICY "ad_center_advertisers_admin_all"
  ON public.ad_center_advertisers
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND p.role IN ('Founder', 'Admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND p.role IN ('Founder', 'Admin')
    )
  );

-- Active public campaign creatives can be queried only via server action/public projection;
-- direct table management is restricted to Founder/Admin.
DROP POLICY IF EXISTS "ad_center_campaigns_admin_all" ON public.ad_center_campaigns;
CREATE POLICY "ad_center_campaigns_admin_all"
  ON public.ad_center_campaigns
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND p.role IN ('Founder', 'Admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND p.role IN ('Founder', 'Admin')
    )
  );

DROP POLICY IF EXISTS "ad_center_campaigns_public_read_active" ON public.ad_center_campaigns;
CREATE POLICY "ad_center_campaigns_public_read_active"
  ON public.ad_center_campaigns
  FOR SELECT
  TO anon, authenticated
  USING (
    status = 'active'
    AND (start_at IS NULL OR start_at <= now())
    AND (end_at IS NULL OR end_at > now())
  );

COMMIT;
