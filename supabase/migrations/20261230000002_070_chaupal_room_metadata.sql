-- ============================================================================
-- Migration 070: Chaupal Discussion Room Metadata (PROPOSAL — DO NOT APPLY TO
-- PRODUCTION WITHOUT EXPLICIT OWNER APPROVAL)
--
-- Additive-only. Preserves all existing chaupal_rooms rows and chaupal_posts.
-- ============================================================================

ALTER TABLE public.chaupal_rooms
  ADD COLUMN IF NOT EXISTS slug text,
  ADD COLUMN IF NOT EXISTS rules text,
  ADD COLUMN IF NOT EXISTS cover_image_url text,
  ADD COLUMN IF NOT EXISTS cover_alt text,
  ADD COLUMN IF NOT EXISTS cover_credit text,
  ADD COLUMN IF NOT EXISTS cover_source text,
  ADD COLUMN IF NOT EXISTS display_order integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;

CREATE UNIQUE INDEX IF NOT EXISTS idx_chaupal_rooms_slug_unique
  ON public.chaupal_rooms (slug)
  WHERE slug IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_chaupal_rooms_display_order
  ON public.chaupal_rooms (is_active, display_order, created_at);

-- Explicit admin-only write policies (preserves public read on non-group rooms)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'chaupal_rooms'
      AND policyname = 'chaupal_rooms_admin_insert'
  ) THEN
    CREATE POLICY "chaupal_rooms_admin_insert"
      ON public.chaupal_rooms
      FOR INSERT
      TO authenticated
      WITH CHECK (auth_has_any_role(ARRAY['founder'::text, 'admin'::text]));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'chaupal_rooms'
      AND policyname = 'chaupal_rooms_admin_update'
  ) THEN
    CREATE POLICY "chaupal_rooms_admin_update"
      ON public.chaupal_rooms
      FOR UPDATE
      TO authenticated
      USING (auth_has_any_role(ARRAY['founder'::text, 'admin'::text]))
      WITH CHECK (auth_has_any_role(ARRAY['founder'::text, 'admin'::text]));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'chaupal_rooms'
      AND policyname = 'chaupal_rooms_admin_delete'
  ) THEN
    CREATE POLICY "chaupal_rooms_admin_delete"
      ON public.chaupal_rooms
      FOR DELETE
      TO authenticated
      USING (auth_has_any_role(ARRAY['founder'::text, 'admin'::text]));
  END IF;
END $$;

-- ============================================================================
-- ROLLBACK SQL (Run only if Migration 070 must be reverted)
-- ============================================================================
-- DROP POLICY IF EXISTS "chaupal_rooms_admin_delete" ON public.chaupal_rooms;
-- DROP POLICY IF EXISTS "chaupal_rooms_admin_update" ON public.chaupal_rooms;
-- DROP POLICY IF EXISTS "chaupal_rooms_admin_insert" ON public.chaupal_rooms;
-- DROP INDEX IF EXISTS idx_chaupal_rooms_display_order;
-- DROP INDEX IF EXISTS idx_chaupal_rooms_slug_unique;
-- ALTER TABLE public.chaupal_rooms
--   DROP COLUMN IF EXISTS is_active,
--   DROP COLUMN IF EXISTS display_order,
--   DROP COLUMN IF EXISTS cover_source,
--   DROP COLUMN IF EXISTS cover_credit,
--   DROP COLUMN IF EXISTS cover_alt,
--   DROP COLUMN IF EXISTS cover_image_url,
--   DROP COLUMN IF EXISTS rules,
--   DROP COLUMN IF EXISTS slug;
