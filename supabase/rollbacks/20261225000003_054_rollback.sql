-- Rollback for Migration 054 (Non-destructive where possible)
-- Keeps existing magazine_issues records intact.
BEGIN;

DROP POLICY IF EXISTS "magazine_published_manager_delete" ON storage.objects;
DROP POLICY IF EXISTS "magazine_published_manager_update" ON storage.objects;
DROP POLICY IF EXISTS "magazine_published_manager_insert" ON storage.objects;
DROP POLICY IF EXISTS "magazine_published_public_select" ON storage.objects;
DROP POLICY IF EXISTS "magazine_private_founder_delete" ON storage.objects;
DROP POLICY IF EXISTS "magazine_private_editorial_update" ON storage.objects;
DROP POLICY IF EXISTS "magazine_private_editorial_insert" ON storage.objects;
DROP POLICY IF EXISTS "magazine_private_editorial_select" ON storage.objects;

DROP TABLE IF EXISTS public.magazine_operational_logs;
DROP TABLE IF EXISTS public.magazine_analytics_events;
DROP TABLE IF EXISTS public.magazine_bookmarks;

DROP INDEX IF EXISTS public.idx_magazine_issues_slug_unique;
DROP INDEX IF EXISTS public.idx_magazine_issues_scheduled_due;
DROP INDEX IF EXISTS public.idx_magazine_issues_public_order;
DROP INDEX IF EXISTS public.idx_magazine_issues_single_featured;

COMMIT;
