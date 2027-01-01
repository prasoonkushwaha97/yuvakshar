import { unstable_cache } from "next/cache";
import { cache } from "react";
import { getPublicSupabaseClient } from "@/lib/supabasePublic";
import { getArticleImage } from "@/utils/imageHelper";
import type { Article, Category } from "@/store/types";
import { MAX_EDITORIAL_PICKS, normalizeEditorialPickList } from "@/lib/editorial/editorialPicks";

export const PUBLIC_ARTICLE_CARD_SELECT =
  "id, title, english_title, slug, summary, cover_image, featured, status, views, likes, read_time, language_code, created_at, updated_at, is_editor_pick, editor_pick_order, category_id, author_id, categories(id, name, slug), profiles!articles_author_id_fkey(id, name, username, slug, avatar_url, verified)";

function normalizePublicArticle(art: Record<string, any>): any {
  const cat = Array.isArray(art.categories) ? art.categories[0] : art.categories;
  const prof = Array.isArray(art.profiles) ? art.profiles[0] : art.profiles;
  const coverUrl = getArticleImage(art.cover_image);

  return {
    id: art.id,
    title: art.title || art.english_title || "",
    title_hi: art.title || art.english_title || "",
    title_en: art.english_title || "",
    english_title: art.english_title || "",
    slug: art.slug || art.id,
    summary: art.summary || "",
    summary_hi: art.summary || "",
    summary_en: art.summary || "",
    cover_image: coverUrl,
    coverImage: coverUrl,
    image_url: coverUrl,
    category: cat?.name || "समाचार",
    category_hi: cat?.name || "समाचार",
    category_id: art.category_id,
    categories: cat ? { id: cat.id, name: cat.name, name_hi: cat.name, slug: cat.slug } : null,
    author: prof?.name || "युवाक्षर",
    author_id: art.author_id,
    authorProfile: prof || null,
    profiles: prof || null,
    date: art.created_at || "",
    published_at: art.created_at || "",
    created_at: art.created_at || "",
    updated_at: art.updated_at || art.created_at || "",
    featured: Boolean(art.featured),
    is_featured: Boolean(art.featured),
    isFeatured: Boolean(art.featured),
    is_editor_pick: Boolean(art.is_editor_pick),
    isEditorPick: Boolean(art.is_editor_pick),
    editor_pick_order: Number(art.editor_pick_order ?? 0),
    status: "Published",
    views: Number(art.views || 0),
    likes: Number(art.likes || 0),
    view_count: Number(art.views || 0),
    like_count: Number(art.likes || 0),
    read_time: art.read_time || null,
    language_code: art.language_code || "hi",
  };
}

export const getCachedSiteSettings = unstable_cache(
  async () => {
    const supabase = getPublicSupabaseClient();
    if (!supabase) return [];
    const { data, error } = await supabase
      .from("site_settings")
      .select("key, value, updated_at")
      .eq("is_public", true);
    if (error || !data) return [];
    return data;
  },
  ["public-site-settings"],
  { revalidate: 300, tags: ["site-settings"] }
);

export const getCachedNavigationMenus = unstable_cache(
  async () => {
    const supabase = getPublicSupabaseClient();
    if (!supabase) return [];
    const { data, error } = await supabase
      .from("navigation_menus")
      .select("id, name, slug, navigation_items(id, label, url, sort_order, is_active, target)")
      .order("created_at", { ascending: true });
    if (error || !data) return [];
    return data;
  },
  ["public-navigation-menus"],
  { revalidate: 300, tags: ["navigation"] }
);

export const getCachedHomepageSections = unstable_cache(
  async () => {
    const supabase = getPublicSupabaseClient();
    if (!supabase) return [];
    const { data, error } = await supabase
      .from("homepage_sections")
      .select("id, section_type, title, subtitle, configuration, sort_order, is_active")
      .order("sort_order", { ascending: true });
    if (error || !data) return [];
    return data;
  },
  ["public-homepage-sections-v2"],
  { revalidate: 60, tags: ["homepage"] }
);

export const getCachedAdvertisements = unstable_cache(
  async () => {
    const supabase = getPublicSupabaseClient();
    if (!supabase) return [];
    const { data, error } = await supabase
      .from("advertisements")
      .select("id, name, placement_id, ad_type, target_url, is_active, start_date, end_date")
      .eq("is_active", true)
      .order("created_at", { ascending: false });
    if (error || !data) return [];
    return data;
  },
  ["public-advertisements"],
  { revalidate: 300, tags: ["ads"] }
);

export const getCachedPublicCategories = unstable_cache(
  async (): Promise<Category[] | any[]> => {
    const supabase = getPublicSupabaseClient();
    if (!supabase) return [];
    const [catRes, artCountRes] = await Promise.all([
      supabase.from("categories").select("id, name, slug, description, parent_id, created_at"),
      supabase.from("articles").select("category_id").eq("status", "Published"),
    ]);
    if (catRes.error || !catRes.data) return [];

    const counts: Record<string, number> = {};
    for (const row of artCountRes.data || []) {
      if (row.category_id) counts[row.category_id] = (counts[row.category_id] || 0) + 1;
    }

    return catRes.data.map((cat) => ({
      id: cat.id,
      name: cat.name,
      name_hi: cat.name,
      name_en: cat.name,
      slug: cat.slug,
      description_hi: cat.description || "",
      description_en: cat.description || "",
      color: "#EA580C",
      is_active: true,
      sort_order: 0,
      parent_id: cat.parent_id,
      created_at: cat.created_at,
      updated_at: cat.created_at,
      _count: { articles: counts[cat.id] || 0 },
    }));
  },
  ["public-categories"],
  { revalidate: 300, tags: ["categories"] }
);

export const getCachedPublishedArticles = unstable_cache(
  async (limit = 60): Promise<Article[]> => {
    const supabase = getPublicSupabaseClient();
    if (!supabase) return [];
    const safeLimit = Math.min(120, Math.max(1, limit));
    const { data, error } = await supabase
      .from("articles")
      .select(PUBLIC_ARTICLE_CARD_SELECT)
      .eq("status", "Published")
      .order("created_at", { ascending: false })
      .limit(safeLimit);
    if (error || !data) return [];
    return (data as Record<string, any>[]).map(normalizePublicArticle);
  },
  ["public-published-articles"],
  { revalidate: 60, tags: ["public-articles"] }
);

export const getCachedEditorialPicks = unstable_cache(
  async (limit = MAX_EDITORIAL_PICKS): Promise<Article[]> => {
    const supabase = getPublicSupabaseClient();
    if (!supabase) return [];
    const safeLimit = Math.min(MAX_EDITORIAL_PICKS, Math.max(1, Math.floor(Number(limit) || MAX_EDITORIAL_PICKS)));
    const { data, error } = await supabase
      .from("articles")
      .select(PUBLIC_ARTICLE_CARD_SELECT)
      .eq("status", "Published")
      .eq("is_editor_pick", true)
      .order("editor_pick_order", { ascending: true })
      .order("created_at", { ascending: false })
      .limit(safeLimit);
    if (error || !data) return [];
    const normalized = (data as Record<string, any>[]).map(normalizePublicArticle);
    return normalizeEditorialPickList(normalized, safeLimit);
  },
  ["public-editorial-picks"],
  { revalidate: 60, tags: ["public-articles", "homepage"] }
);

export const getCachedPublishedMagazines = unstable_cache(
  async () => {
    const supabase = getPublicSupabaseClient();
    if (!supabase) return [];

    const [magRes, pubRes] = await Promise.all([
      supabase
        .from("magazine_issues")
        .select(
          "id, title, slug, publication_type, cover_image, volume, issue_number, month, year, editorial_note, status, published_at, created_at"
        )
        .in("status", ["published", "Published"])
        .order("published_at", { ascending: false }),
      supabase
        .from("publications")
        .select(
          "id, title, slug, subtitle, summary, publication_type, format, cover_url, status, download_policy, published_at, created_at"
        )
        .eq("status", "published")
        .neq("download_policy", "private_editorial")
        .order("published_at", { ascending: false }),
    ]);

    const seenSlugs = new Set<string>();
    const combined: Array<Record<string, any>> = [];

    for (const m of magRes.data || []) {
      const slug = String(m.slug || m.id).trim();
      if (!slug || seenSlugs.has(slug)) continue;
      seenSlugs.add(slug);
      combined.push({
        ...m,
        source: "magazine",
        slug,
        status: "Published",
        publication_type: m.publication_type || "magazine",
        coverImage: m.cover_image,
        cover_url: m.cover_image,
        published_at: m.published_at || m.created_at || null,
        href: `/magazine/${encodeURIComponent(slug)}`,
      });
    }

    for (const p of pubRes.data || []) {
      const slug = String(p.slug || p.id).trim();
      if (!slug || seenSlugs.has(slug)) continue;
      seenSlugs.add(slug);
      combined.push({
        id: `pub:${p.id}`,
        source: "publication",
        slug,
        title: p.title,
        subtitle: p.subtitle || null,
        summary: p.summary || null,
        publication_type: p.publication_type || "report",
        status: "Published",
        cover_image: p.cover_url || null,
        coverImage: p.cover_url || null,
        cover_url: p.cover_url || null,
        published_at: p.published_at || p.created_at || null,
        href: `/publications/${encodeURIComponent(slug)}`,
      });
    }

    combined.sort((a, b) => {
      const ta = a.published_at ? Date.parse(String(a.published_at)) : 0;
      const tb = b.published_at ? Date.parse(String(b.published_at)) : 0;
      return tb - ta;
    });

    return combined;
  },
  ["public-magazine-issues"],
  { revalidate: 300, tags: ["magazines", "publications"] }
);

/**
 * Request-deduplicated public published article lookup for metadata + SSR page rendering.
 */
export const getPublishedArticleBySlugCached = cache(async (slug: string) => {
  const cleanSlug = typeof slug === "string" ? slug.trim().normalize("NFC") : "";
  if (!cleanSlug || cleanSlug.length > 300) return null;
  const supabase = getPublicSupabaseClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("articles")
    .select(
      "id, title, english_title, slug, summary, content, cover_image, featured, status, views, likes, read_time, language_code, created_at, updated_at, meta_title, meta_description, meta_keywords, is_editor_pick, editor_pick_order, category_id, author_id, categories(id, name, slug), profiles!articles_author_id_fkey(id, name, username, slug, avatar_url, verified, bio, social_links)"
    )
    .eq("slug", cleanSlug)
    .eq("status", "Published")
    .maybeSingle();

  if (error || !data) return null;
  const normalized = normalizePublicArticle(data as Record<string, any>);
  return {
    ...normalized,
    content: data.content || "",
    meta_title: data.meta_title || null,
    meta_description: data.meta_description || null,
    meta_keywords: data.meta_keywords || null,
  };
});

export const getCachedRelatedArticles = unstable_cache(
  async (excludeId: string, categoryId?: string | null, limit = 8): Promise<Article[]> => {
    const supabase = getPublicSupabaseClient();
    if (!supabase) return [];
    const safeLimit = Math.min(24, Math.max(1, limit));

    if (categoryId) {
      const { data: catData } = await supabase
        .from("articles")
        .select(PUBLIC_ARTICLE_CARD_SELECT)
        .eq("status", "Published")
        .eq("category_id", categoryId)
        .neq("id", excludeId)
        .order("created_at", { ascending: false })
        .limit(safeLimit);

      const results = [...(catData || [])];
      if (results.length < safeLimit) {
        const excluded = new Set([excludeId, ...results.map((r) => r.id)]);
        const { data: more } = await supabase
          .from("articles")
          .select(PUBLIC_ARTICLE_CARD_SELECT)
          .eq("status", "Published")
          .order("created_at", { ascending: false })
          .limit(safeLimit + excluded.size);
        for (const row of more || []) {
          if (!excluded.has(row.id)) {
            results.push(row);
            excluded.add(row.id);
          }
          if (results.length >= safeLimit) break;
        }
      }
      return (results as Record<string, any>[]).map(normalizePublicArticle);
    }

    const { data } = await supabase
      .from("articles")
      .select(PUBLIC_ARTICLE_CARD_SELECT)
      .eq("status", "Published")
      .neq("id", excludeId)
      .order("created_at", { ascending: false })
      .limit(safeLimit);

    return ((data || []) as Record<string, any>[]).map(normalizePublicArticle);
  },
  ["public-related-articles"],
  { revalidate: 120, tags: ["public-articles"] }
);

export const getSitemapData = unstable_cache(
  async () => {
    const supabase = getPublicSupabaseClient();
    if (!supabase) {
      return { articles: [], categories: [], magazines: [], authors: [] };
    }
    const [articlesRes, categoriesRes, magazinesRes, authorsRes] = await Promise.all([
      supabase
        .from("articles")
        .select("slug, title, created_at, updated_at, cover_image")
        .eq("status", "Published")
        .order("updated_at", { ascending: false })
        .limit(1000),
      supabase.from("categories").select("slug, created_at").limit(100),
      supabase
        .from("magazine_issues")
        .select("slug, id, updated_at, published_at")
        .in("status", ["published", "Published"])
        .limit(100),
      supabase
        .from("profiles")
        .select("username, slug, updated_at")
        .or("status.is.null,status.eq.active")
        .limit(500),
    ]);

    return {
      articles: articlesRes.data || [],
      categories: categoriesRes.data || [],
      magazines: magazinesRes.data || [],
      authors: (authorsRes.data || []).filter((a) => Boolean(a.username || a.slug)),
    };
  },
  ["public-sitemap-data"],
  { revalidate: 1800, tags: ["public-articles", "categories", "magazines"] }
);

/** Published articles for a homepage section that has a category source. */
export const getCachedHomepageCategoryArticles = unstable_cache(
  async (categoryId: string, limit: number): Promise<Article[]> => {
    const supabase = getPublicSupabaseClient();
    if (!supabase) return [];
    const { data, error } = await supabase
      .from("articles")
      .select(PUBLIC_ARTICLE_CARD_SELECT)
      .eq("status", "Published")
      .eq("category_id", categoryId)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error || !data) return [];
    return (data as Record<string, any>[]).map(normalizePublicArticle);
  },
  ["public-homepage-category-articles"],
  { revalidate: 60, tags: ["public-articles", "homepage"] }
);

/**
 * Cached Published-only category lookup + article list for ISR /category/[slug] pages.
 * Never returns Draft, Submitted, Under Review, Rejected, Scheduled, or Archived articles.
 */
export const getCachedCategoryArticles = unstable_cache(
  async (rawSlug: string, limit = 60) => {
    const cleanSlug = typeof rawSlug === "string" ? decodeURIComponent(rawSlug).trim().normalize("NFC") : "";
    if (!cleanSlug || cleanSlug.length > 150) return { category: null, articles: [] as Article[] };
    const supabase = getPublicSupabaseClient();
    if (!supabase) return { category: null, articles: [] as Article[] };

    const { data: catData } = await supabase
      .from("categories")
      .select("id, name, slug, description, parent_id")
      .eq("slug", cleanSlug)
      .maybeSingle();

    let category = catData;
    if (!category) {
      const { data: byName } = await supabase
        .from("categories")
        .select("id, name, slug, description, parent_id")
        .eq("name", cleanSlug)
        .maybeSingle();
      category = byName;
    }

    if (!category) {
      return { category: null, articles: [] as Article[] };
    }

    const { data: arts } = await supabase
      .from("articles")
      .select(PUBLIC_ARTICLE_CARD_SELECT)
      .eq("status", "Published")
      .eq("category_id", category.id)
      .order("created_at", { ascending: false })
      .limit(Math.min(120, Math.max(1, limit)));

    return {
      category,
      articles: ((arts || []) as Record<string, any>[]).map(normalizePublicArticle),
    };
  },
  ["public-category-articles"],
  { revalidate: 60, tags: ["public-articles", "categories"] }
);
