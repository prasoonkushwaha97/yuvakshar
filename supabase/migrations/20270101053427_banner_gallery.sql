-- Creates banner_gallery (queried by bannerGalleryService.ts, missing in production).
-- Additive only and safe to re-run. Taken from section 2 of migration 049.

BEGIN;

-- Banner gallery, seeded with the built-in presets so the first admin edit
-- does not replace the whole gallery with a single row.
CREATE TABLE IF NOT EXISTS public.banner_gallery (
  id          text PRIMARY KEY,
  title       text NOT NULL,
  category    text NOT NULL DEFAULT 'Abstract',
  image_url   text NOT NULL CHECK (image_url ~ '^https?://|^/'),
  status      text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  sort_order  integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.banner_gallery ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.banner_gallery FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.banner_gallery TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.banner_gallery TO authenticated;
GRANT ALL ON public.banner_gallery TO service_role;

DROP POLICY IF EXISTS "Public can read active banners" ON public.banner_gallery;
CREATE POLICY "Public can read active banners" ON public.banner_gallery
  FOR SELECT USING (status = 'active' OR public.auth_has_any_role(ARRAY['founder', 'admin']));
DROP POLICY IF EXISTS "Admins can manage banner_gallery" ON public.banner_gallery;
CREATE POLICY "Admins can manage banner_gallery" ON public.banner_gallery
  FOR ALL TO authenticated
  USING (public.auth_has_any_role(ARRAY['founder', 'admin']))
  WITH CHECK (public.auth_has_any_role(ARRAY['founder', 'admin']));

INSERT INTO public.banner_gallery (id, title, category, image_url, sort_order) VALUES
  ('bg-books-1', 'विद्वत पुस्तकालय (Literary Library)', 'Books & Library', 'https://images.unsplash.com/photo-1507842229565-8942957584de?auto=format&fit=crop&w=1500&q=80', 1),
  ('bg-journalism-1', 'पत्रकारिता एवं समाचार (Journalism & Press)', 'Journalism', 'https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=1500&q=80', 2),
  ('bg-culture-1', 'भारतीय संस्कृति एवं विरासत (Bharat Heritage)', 'Culture', 'https://images.unsplash.com/photo-1524492412937-b28074a5d7da?auto=format&fit=crop&w=1500&q=80', 3),
  ('bg-nature-1', 'प्राकृतिक शांति (Peaceful Nature)', 'Nature', 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1500&q=80', 4),
  ('bg-writing-1', 'लेखन मेज़ एवं कलम (Writing Desk)', 'Literature', 'https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=1500&q=80', 5),
  ('bg-education-1', 'शिक्षा एवं विद्या (Education & Learning)', 'Education', 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?auto=format&fit=crop&w=1500&q=80', 6),
  ('bg-tech-1', 'तकनीक एवं एआई (Tech & AI)', 'Technology', 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1500&q=80', 7),
  ('bg-abstract-1', 'न्यूनतम आधुनिक कला (Abstract Minimal)', 'Abstract', 'https://images.unsplash.com/photo-1541701494587-cb58502866ab?auto=format&fit=crop&w=1500&q=80', 8)
ON CONFLICT (id) DO NOTHING;

COMMIT;
