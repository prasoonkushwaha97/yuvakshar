-- Migration 064: Yuvakshar Publications (युवाक्षर प्रकाशन) & Publication Studio (प्रकाशन केंद्र)
-- Strictly additive & non-destructive. Does NOT alter, drop, or rewrite existing `magazine_issues` or `articles`.
-- Rollback: supabase/rollbacks/064_yuvakshar_publications_rollback.sql

CREATE TABLE IF NOT EXISTS public.publications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  subtitle text,
  summary text,
  publication_type text NOT NULL CHECK (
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
  ),
  format text NOT NULL DEFAULT 'pdf' CHECK (format IN ('web', 'pdf', 'hybrid')),
  status text NOT NULL DEFAULT 'draft' CHECK (
    status IN (
      'draft',
      'submitted_for_review',
      'under_review',
      'changes_requested',
      'approved',
      'scheduled',
      'published',
      'unpublished',
      'archived'
    )
  ),
  language text NOT NULL DEFAULT 'hi' CHECK (language IN ('hi', 'en', 'bilingual')),
  cover_url text,
  cover_storage_path text,
  pdf_url text,
  pdf_storage_path text,
  web_content text,
  table_of_contents jsonb NOT NULL DEFAULT '[]'::jsonb,
  references_list jsonb NOT NULL DEFAULT '[]'::jsonb,
  citation_text text,
  download_policy text NOT NULL DEFAULT 'allow_download' CHECK (
    download_policy IN ('reader_only', 'allow_download', 'private_editorial')
  ),
  author_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  institutional_credit text,
  subject text,
  tags text[] NOT NULL DEFAULT ARRAY[]::text[],
  is_featured boolean NOT NULL DEFAULT false,
  featured_order integer NOT NULL DEFAULT 0,
  issuing_authority text,
  document_date date,
  reference_number text,
  source_url text,
  page_count integer,
  seo_title text,
  seo_description text,
  revision_note text,
  related_article_id uuid REFERENCES public.articles(id) ON DELETE SET NULL,
  scheduled_for timestamptz,
  published_at timestamptz,
  last_revised_at timestamptz,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at timestamptz,
  withdrawn_at timestamptz,
  archived_at timestamptz,
  view_count integer NOT NULL DEFAULT 0,
  reader_open_count integer NOT NULL DEFAULT 0,
  download_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_publications_public_listing
  ON public.publications(status, published_at DESC)
  WHERE status = 'published';
CREATE INDEX IF NOT EXISTS idx_publications_type_status
  ON public.publications(publication_type, status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_publications_featured
  ON public.publications(is_featured, featured_order ASC, published_at DESC)
  WHERE status = 'published' AND is_featured = true;
CREATE INDEX IF NOT EXISTS idx_publications_scheduled
  ON public.publications(scheduled_for ASC)
  WHERE status = 'scheduled';
CREATE INDEX IF NOT EXISTS idx_publications_author ON public.publications(author_id);

CREATE TABLE IF NOT EXISTS public.publication_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  publication_id uuid NOT NULL REFERENCES public.publications(id) ON DELETE CASCADE,
  title text NOT NULL,
  document_type text,
  document_role text NOT NULL DEFAULT 'public_copy' CHECK (
    document_role IN (
      'source_original',
      'public_copy',
      'supporting_evidence',
      'editorial_commentary'
    )
  ),
  issuing_authority text,
  department text,
  document_date date,
  reference_number text,
  source_url text,
  language text NOT NULL DEFAULT 'hi',
  page_count integer,
  description text,
  storage_bucket text NOT NULL DEFAULT 'publications-private',
  storage_path text,
  public_url text,
  download_policy text NOT NULL DEFAULT 'allow_download' CHECK (
    download_policy IN ('reader_only', 'allow_download', 'private_editorial')
  ),
  privacy_review_status text NOT NULL DEFAULT 'pending_review' CHECK (
    privacy_review_status IN (
      'pending_review',
      'approved_public',
      'restricted_private',
      'redacted_copy_ready'
    )
  ),
  redaction_verified boolean NOT NULL DEFAULT false,
  document_version text NOT NULL DEFAULT '1.0',
  sort_order integer NOT NULL DEFAULT 0,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_publication_documents_pub
  ON public.publication_documents(publication_id, sort_order ASC);

CREATE TABLE IF NOT EXISTS public.publication_contributors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  publication_id uuid NOT NULL REFERENCES public.publications(id) ON DELETE CASCADE,
  profile_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  display_name text NOT NULL,
  role_label text NOT NULL DEFAULT 'Contributor',
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_publication_contributors_pub
  ON public.publication_contributors(publication_id, sort_order ASC);

CREATE TABLE IF NOT EXISTS public.publication_revisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  publication_id uuid NOT NULL REFERENCES public.publications(id) ON DELETE CASCADE,
  version_number text NOT NULL,
  revision_type text NOT NULL CHECK (
    revision_type IN (
      'minor_correction',
      'factual_correction',
      'updated_version',
      'document_replacement',
      'withdrawal'
    )
  ),
  public_note text,
  changed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_publication_revisions_pub
  ON public.publication_revisions(publication_id, created_at DESC);

-- Enable Row Level Security (strict least-privilege; all writes via authorized server actions)
ALTER TABLE public.publications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.publication_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.publication_contributors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.publication_revisions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "publications_select_published" ON public.publications;
CREATE POLICY "publications_select_published"
  ON public.publications FOR SELECT
  TO anon, authenticated
  USING (status = 'published' AND download_policy <> 'private_editorial');

DROP POLICY IF EXISTS "publication_documents_select_approved_public" ON public.publication_documents;
CREATE POLICY "publication_documents_select_approved_public"
  ON public.publication_documents FOR SELECT
  TO anon, authenticated
  USING (
    privacy_review_status = 'approved_public'
    AND download_policy <> 'private_editorial'
    AND EXISTS (
      SELECT 1 FROM public.publications p
      WHERE p.id = publication_id
        AND p.status = 'published'
        AND p.download_policy <> 'private_editorial'
    )
  );

DROP POLICY IF EXISTS "publication_contributors_select_published" ON public.publication_contributors;
CREATE POLICY "publication_contributors_select_published"
  ON public.publication_contributors FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.publications p
      WHERE p.id = publication_id AND p.status = 'published'
    )
  );

DROP POLICY IF EXISTS "publication_revisions_select_published" ON public.publication_revisions;
CREATE POLICY "publication_revisions_select_published"
  ON public.publication_revisions FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.publications p
      WHERE p.id = publication_id AND p.status = 'published'
    )
  );

-- Storage buckets: private drafts/source docs vs approved public copies
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'publications-private',
    'publications-private',
    false,
    52428800,
    ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'publications-public',
    'publications-public',
    true,
    52428800,
    ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
  )
ON CONFLICT (id) DO NOTHING;

-- Targeted navigation menu update (only touches the magazine entry; preserves all custom menus)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'navigation_menus'
  ) THEN
    UPDATE public.navigation_menus
    SET label = 'प्रकाशन', href = '/publications'
    WHERE href = '/magazine' AND label IN ('पत्रिका', 'Magazine');
  END IF;
END $$;
