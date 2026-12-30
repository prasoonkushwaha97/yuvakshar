-- ============================================================================
-- Migration 071: Institutional Partners Editorial Schema
-- EXTENDS existing public.partners table (additive-only, zero duplicate tables).
-- DO NOT APPLY TO PRODUCTION WITHOUT EXPLICIT OWNER APPROVAL.
-- ============================================================================

ALTER TABLE public.partners
  ADD COLUMN IF NOT EXISTS slug text,
  ADD COLUMN IF NOT EXISTS tagline text,
  ADD COLUMN IF NOT EXISTS description_hi text,
  ADD COLUMN IF NOT EXISTS description_en text,
  ADD COLUMN IF NOT EXISTS logo_dark_url text,
  ADD COLUMN IF NOT EXISTS logo_alt text,
  ADD COLUMN IF NOT EXISTS collaboration_types text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'published',
  ADD COLUMN IF NOT EXISTS created_by uuid,
  ADD COLUMN IF NOT EXISTS updated_by uuid;

-- Ensure status check constraint is idempotent
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'partners_status_check'
      AND conrelid = 'public.partners'::regclass
  ) THEN
    ALTER TABLE public.partners
      ADD CONSTRAINT partners_status_check
      CHECK (status IN ('draft', 'published', 'archived'));
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_partners_slug_unique
  ON public.partners (slug)
  WHERE slug IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_partners_public_order
  ON public.partners (status, is_active, display_order, created_at);

-- Align RLS policies with centralized case-insensitive RBAC helper
DROP POLICY IF EXISTS "Public can read active partners" ON public.partners;
DROP POLICY IF EXISTS "Admins can manage partners" ON public.partners;

CREATE POLICY "Public can read active partners"
  ON public.partners
  FOR SELECT
  TO public
  USING (is_active = true AND status = 'published');

CREATE POLICY "Admins can manage partners"
  ON public.partners
  FOR ALL
  TO authenticated
  USING (auth_has_any_role(ARRAY['founder'::text, 'admin'::text]))
  WITH CHECK (auth_has_any_role(ARRAY['founder'::text, 'admin'::text]));

-- Safe, idempotent migration of the existing Kaalchakra institutional partner record
INSERT INTO public.partners (
  name,
  slug,
  tagline,
  description_hi,
  description_en,
  logo_url,
  logo_alt,
  website_url,
  collaboration_types,
  display_order,
  is_active,
  status
)
VALUES (
  'कालचक्र',
  'kaalchakra',
  'खबर नहीं, हकीकत',
  'कालचक्र एक प्रमुख डिजिटल मीडिया प्लेटफॉर्म है जो सत्यनिष्ठ पत्रकारिता और गहरी जांच रिपोर्टिंग के लिए जाना जाता है। यह मंच केवल सतही खबरों से आगे बढ़कर सामाजिक, राजनीतिक और आर्थिक वास्तविकताओं को सामने लाता है, ताकि समाज को एक निष्पक्ष और पारदर्शी दृष्टिकोण मिल सके।',
  'Kaalchakra is a digital media platform known for principled journalism and in-depth investigative reporting. Moving beyond surface-level news, it highlights social, political, and economic realities to foster a fair and transparent public perspective.',
  '/images/partners/kaalchakra-logo.svg',
  'कालचक्र लोगो',
  'https://www.thekaalchakra.com/hindi',
  ARRAY['media_collaboration', 'content_collaboration', 'joint_editorial_projects', 'public_interest_dialogue']::text[],
  1,
  true,
  'published'
)
ON CONFLICT (slug) WHERE slug IS NOT NULL DO NOTHING;

-- ============================================================================
-- ROLLBACK SQL (Run only if Migration 071 must be reverted)
-- ============================================================================
-- DELETE FROM public.partners WHERE slug = 'kaalchakra';
-- DROP POLICY IF EXISTS "Admins can manage partners" ON public.partners;
-- DROP POLICY IF EXISTS "Public can read active partners" ON public.partners;
-- CREATE POLICY "Public can read active partners"
--   ON public.partners FOR SELECT TO public USING (is_active = true);
-- CREATE POLICY "Admins can manage partners"
--   ON public.partners FOR ALL TO public
--   USING (auth.uid() IN (SELECT profiles.id FROM profiles WHERE profiles.role = ANY (ARRAY['Admin'::text, 'Super Admin'::text, 'Founder'::text])));
-- DROP INDEX IF EXISTS idx_partners_public_order;
-- DROP INDEX IF EXISTS idx_partners_slug_unique;
-- ALTER TABLE public.partners DROP CONSTRAINT IF EXISTS partners_status_check;
-- ALTER TABLE public.partners
--   DROP COLUMN IF EXISTS updated_by,
--   DROP COLUMN IF EXISTS created_by,
--   DROP COLUMN IF EXISTS status,
--   DROP COLUMN IF EXISTS collaboration_types,
--   DROP COLUMN IF EXISTS logo_alt,
--   DROP COLUMN IF EXISTS logo_dark_url,
--   DROP COLUMN IF EXISTS description_en,
--   DROP COLUMN IF EXISTS description_hi,
--   DROP COLUMN IF EXISTS tagline,
--   DROP COLUMN IF EXISTS slug;
