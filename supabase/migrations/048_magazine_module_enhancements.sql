-- 048_magazine_module_enhancements.sql
-- Adds missing columns to magazine_issues table for the full Magazine Management Module

ALTER TABLE public.magazine_issues ADD COLUMN IF NOT EXISTS publication_date TIMESTAMPTZ;
ALTER TABLE public.magazine_issues ADD COLUMN IF NOT EXISTS cover_image_url TEXT;
ALTER TABLE public.magazine_issues ADD COLUMN IF NOT EXISTS pdf_url TEXT;
ALTER TABLE public.magazine_issues ADD COLUMN IF NOT EXISTS pdf_size TEXT;
ALTER TABLE public.magazine_issues ADD COLUMN IF NOT EXISTS page_count INTEGER DEFAULT 0;
ALTER TABLE public.magazine_issues ADD COLUMN IF NOT EXISTS meta_title TEXT;
ALTER TABLE public.magazine_issues ADD COLUMN IF NOT EXISTS meta_description TEXT;
ALTER TABLE public.magazine_issues ADD COLUMN IF NOT EXISTS meta_keywords TEXT;

-- Backfill cover_image_url from cover_image if cover_image_url is null
UPDATE public.magazine_issues 
SET cover_image_url = cover_image 
WHERE cover_image_url IS NULL AND cover_image IS NOT NULL;

-- Backfill pdf_url from pdf_source_url if pdf_url is null
UPDATE public.magazine_issues 
SET pdf_url = pdf_source_url 
WHERE pdf_url IS NULL AND pdf_source_url IS NOT NULL;
