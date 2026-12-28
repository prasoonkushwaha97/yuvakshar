-- Rollback for Migration 064: Yuvakshar Publications
-- Preserves all existing `magazine_issues`, `articles`, and unrelated navigation settings.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'navigation_menus'
  ) THEN
    UPDATE public.navigation_menus
    SET label = 'पत्रिका', href = '/magazine'
    WHERE href = '/publications' AND label = 'प्रकाशन';
  END IF;
END $$;

DROP POLICY IF EXISTS "publication_revisions_select_published" ON public.publication_revisions;
DROP POLICY IF EXISTS "publication_contributors_select_published" ON public.publication_contributors;
DROP POLICY IF EXISTS "publication_documents_select_approved_public" ON public.publication_documents;
DROP POLICY IF EXISTS "publications_select_published" ON public.publications;

DROP TABLE IF EXISTS public.publication_revisions;
DROP TABLE IF EXISTS public.publication_contributors;
DROP TABLE IF EXISTS public.publication_documents;
DROP TABLE IF EXISTS public.publications;
