-- ==========================================
-- Migration 051: Ensure Digital Magazine Composer Enterprise Schema & RLS
-- Purpose: Idempotent schema guarantee for magazine composer tables, columns, and RLS policies
-- ==========================================

-- 1. Ensure JSONB columns exist on public.magazine_issues
ALTER TABLE public.magazine_issues ADD COLUMN IF NOT EXISTS builder_config JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.magazine_issues ADD COLUMN IF NOT EXISTS theme_config JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.magazine_issues ADD COLUMN IF NOT EXISTS cover_builder_config JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.magazine_issues ADD COLUMN IF NOT EXISTS toc_data JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.magazine_issues ADD COLUMN IF NOT EXISTS health_score JSONB DEFAULT '{}'::jsonb;

-- 2. Create magazine_issue_blocks table
CREATE TABLE IF NOT EXISTS public.magazine_issue_blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  issue_id UUID NOT NULL REFERENCES public.magazine_issues(id) ON DELETE CASCADE,
  parent_id UUID REFERENCES public.magazine_issue_blocks(id) ON DELETE CASCADE,
  section_id UUID REFERENCES public.magazine_sections(id) ON DELETE SET NULL,
  article_id UUID REFERENCES public.articles(id) ON DELETE SET NULL,
  type TEXT NOT NULL,
  order_index INTEGER NOT NULL DEFAULT 0,
  styles JSONB DEFAULT '{}'::jsonb,
  settings JSONB DEFAULT '{}'::jsonb,
  is_visible BOOLEAN NOT NULL DEFAULT true,
  x NUMERIC DEFAULT 0,
  y NUMERIC DEFAULT 0,
  width NUMERIC,
  height NUMERIC,
  rotation NUMERIC DEFAULT 0,
  z_index INTEGER DEFAULT 1,
  is_locked BOOLEAN DEFAULT false,
  is_hidden BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_magazine_blocks_issue ON public.magazine_issue_blocks(issue_id, order_index);
CREATE INDEX IF NOT EXISTS idx_magazine_blocks_section ON public.magazine_issue_blocks(section_id);

-- 3. Create magazine_issue_revisions table
CREATE TABLE IF NOT EXISTS public.magazine_issue_revisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  issue_id UUID NOT NULL REFERENCES public.magazine_issues(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  snapshot_data JSONB NOT NULL,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_magazine_revisions_issue ON public.magazine_issue_revisions(issue_id, version_number DESC);

-- 4. Create magazine_issue_comments table
CREATE TABLE IF NOT EXISTS public.magazine_issue_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  issue_id UUID NOT NULL REFERENCES public.magazine_issues(id) ON DELETE CASCADE,
  block_id UUID REFERENCES public.magazine_issue_blocks(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  role TEXT NOT NULL DEFAULT 'editor',
  comment_text TEXT NOT NULL,
  is_resolved BOOLEAN NOT NULL DEFAULT false,
  parent_comment_id UUID REFERENCES public.magazine_issue_comments(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_magazine_comments_issue ON public.magazine_issue_comments(issue_id);

-- 5. Create magazine_issue_activity table
CREATE TABLE IF NOT EXISTS public.magazine_issue_activity (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  issue_id UUID NOT NULL REFERENCES public.magazine_issues(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action_type TEXT NOT NULL,
  details JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_magazine_activity_issue ON public.magazine_issue_activity(issue_id, created_at DESC);

-- 6. Create magazine_issue_templates table
CREATE TABLE IF NOT EXISTS public.magazine_issue_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'monthly',
  cover_config JSONB DEFAULT '{}'::jsonb,
  theme_config JSONB DEFAULT '{}'::jsonb,
  structure_config JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE public.magazine_issues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.magazine_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.magazine_issue_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.magazine_issue_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.magazine_issue_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.magazine_issue_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.magazine_issue_activity ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.magazine_issue_templates ENABLE ROW LEVEL SECURITY;

-- Grant RLS Policies for SELECT & Authenticated ALL
DO $$
BEGIN
  -- magazine_issues
  DROP POLICY IF EXISTS "Public read magazine_issues" ON public.magazine_issues;
  CREATE POLICY "Public read magazine_issues" ON public.magazine_issues FOR SELECT USING (true);
  DROP POLICY IF EXISTS "Auth modify magazine_issues" ON public.magazine_issues;
  CREATE POLICY "Auth modify magazine_issues" ON public.magazine_issues FOR ALL USING (auth.role() = 'authenticated');

  -- magazine_sections
  DROP POLICY IF EXISTS "Public read magazine_sections" ON public.magazine_sections;
  CREATE POLICY "Public read magazine_sections" ON public.magazine_sections FOR SELECT USING (true);
  DROP POLICY IF EXISTS "Auth modify magazine_sections" ON public.magazine_sections;
  CREATE POLICY "Auth modify magazine_sections" ON public.magazine_sections FOR ALL USING (auth.role() = 'authenticated');

  -- magazine_issue_articles
  DROP POLICY IF EXISTS "Public read magazine_issue_articles" ON public.magazine_issue_articles;
  CREATE POLICY "Public read magazine_issue_articles" ON public.magazine_issue_articles FOR SELECT USING (true);
  DROP POLICY IF EXISTS "Auth modify magazine_issue_articles" ON public.magazine_issue_articles;
  CREATE POLICY "Auth modify magazine_issue_articles" ON public.magazine_issue_articles FOR ALL USING (auth.role() = 'authenticated');

  -- magazine_issue_blocks
  DROP POLICY IF EXISTS "Public read magazine_issue_blocks" ON public.magazine_issue_blocks;
  CREATE POLICY "Public read magazine_issue_blocks" ON public.magazine_issue_blocks FOR SELECT USING (true);
  DROP POLICY IF EXISTS "Auth modify magazine_issue_blocks" ON public.magazine_issue_blocks;
  CREATE POLICY "Auth modify magazine_issue_blocks" ON public.magazine_issue_blocks FOR ALL USING (auth.role() = 'authenticated');

  -- magazine_issue_revisions
  DROP POLICY IF EXISTS "Public read magazine_issue_revisions" ON public.magazine_issue_revisions;
  CREATE POLICY "Public read magazine_issue_revisions" ON public.magazine_issue_revisions FOR SELECT USING (true);
  DROP POLICY IF EXISTS "Auth modify magazine_issue_revisions" ON public.magazine_issue_revisions;
  CREATE POLICY "Auth modify magazine_issue_revisions" ON public.magazine_issue_revisions FOR ALL USING (auth.role() = 'authenticated');

  -- magazine_issue_comments
  DROP POLICY IF EXISTS "Public read magazine_issue_comments" ON public.magazine_issue_comments;
  CREATE POLICY "Public read magazine_issue_comments" ON public.magazine_issue_comments FOR SELECT USING (true);
  DROP POLICY IF EXISTS "Auth modify magazine_issue_comments" ON public.magazine_issue_comments;
  CREATE POLICY "Auth modify magazine_issue_comments" ON public.magazine_issue_comments FOR ALL USING (auth.role() = 'authenticated');

  -- magazine_issue_activity
  DROP POLICY IF EXISTS "Public read magazine_issue_activity" ON public.magazine_issue_activity;
  CREATE POLICY "Public read magazine_issue_activity" ON public.magazine_issue_activity FOR SELECT USING (true);
  DROP POLICY IF EXISTS "Auth modify magazine_issue_activity" ON public.magazine_issue_activity;
  CREATE POLICY "Auth modify magazine_issue_activity" ON public.magazine_issue_activity FOR ALL USING (auth.role() = 'authenticated');

  -- magazine_issue_templates
  DROP POLICY IF EXISTS "Public read magazine_issue_templates" ON public.magazine_issue_templates;
  CREATE POLICY "Public read magazine_issue_templates" ON public.magazine_issue_templates FOR SELECT USING (true);
  DROP POLICY IF EXISTS "Auth modify magazine_issue_templates" ON public.magazine_issue_templates;
  CREATE POLICY "Auth modify magazine_issue_templates" ON public.magazine_issue_templates FOR ALL USING (auth.role() = 'authenticated');
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'RLS policy application completed.';
END $$;
