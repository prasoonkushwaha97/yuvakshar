-- Migration 065: Unify publication category management across magazine_issues and publications
-- Strictly additive & reversible. Does NOT delete, duplicate, or break any existing magazine_issues records, PDFs, covers, or reader URLs.
-- Rollback: supabase/rollbacks/065_unified_publication_categories_rollback.sql

ALTER TABLE public.magazine_issues
  ADD COLUMN IF NOT EXISTS publication_type text NOT NULL DEFAULT 'magazine';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'magazine_issues_publication_type_check'
      AND conrelid = 'public.magazine_issues'::regclass
  ) THEN
    ALTER TABLE public.magazine_issues
      ADD CONSTRAINT magazine_issues_publication_type_check
      CHECK (
        publication_type IN (
          'magazine',
          'special_issue',
          'special_story',
          'research_publication',
          'report',
          'document',
          'literary_collection',
          'booklet'
        )
      );
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_magazine_issues_pub_type_status
  ON public.magazine_issues (publication_type, status, published_at DESC);
