-- Rollback for Migration 065 (065_unified_publication_categories)
-- Safely reverts magazine_issues to its pre-065 schema without deleting any magazine rows or files.

DROP INDEX IF EXISTS public.idx_magazine_issues_pub_type_status;
ALTER TABLE public.magazine_issues DROP CONSTRAINT IF EXISTS magazine_issues_publication_type_check;
ALTER TABLE public.magazine_issues DROP COLUMN IF EXISTS publication_type;
