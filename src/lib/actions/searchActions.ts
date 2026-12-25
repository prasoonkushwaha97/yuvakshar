"use server";

import { createClient } from "@/utils/supabase/server";
import { sanitizePostgrestSearch } from "@/lib/security/safe";
import { decodeChaupalContent, stripHtmlToText } from "@/lib/chaupal/codec";

export interface SearchResult {
  id: string;
  type:
    | "article"
    | "magazine"
    | "chaupal_post"
    | "chaupal_discussion"
    | "chaupal_group"
    | "author"
    | "category"
    | "tag"
    | "qna_question";
  title: string;
  subtitle?: string;
  thumbnail?: string;
  url: string;
  author?: string;
  date?: string;
  score: number;
  meta?: Record<string, unknown>;
}

/**
 * Score a profile candidate against the NFC-normalized search query.
 */
function scoreProfileMatch(profile: Record<string, any>, rawQuery: string): number {
  if (!profile || !rawQuery) return 0;

  const cleanQ = rawQuery.normalize("NFC").trim().toLowerCase().replace(/^@/, "");
  if (!cleanQ) return 0;

  const compactQ = cleanQ.replace(/[\s\-_\.@]/g, "");

  const name = String(profile.name || "").normalize("NFC").toLowerCase();
  const username = String(profile.username || "").toLowerCase();
  const slug = String(profile.slug || "").toLowerCase();

  const compactName = name.replace(/[\s\-_\.@]/g, "");
  const compactUsername = username.replace(/[\s\-_\.@]/g, "");
  const compactSlug = slug.replace(/[\s\-_\.@]/g, "");

  let score = 0;

  if (
    username === cleanQ ||
    slug === cleanQ ||
    compactUsername === compactQ ||
    compactSlug === compactQ
  ) {
    score = Math.max(score, 200);
  }
  if (name === cleanQ || compactName === compactQ) {
    score = Math.max(score, 180);
  }
  if (
    username.startsWith(cleanQ) ||
    slug.startsWith(cleanQ) ||
    name.startsWith(cleanQ) ||
    compactUsername.startsWith(compactQ) ||
    compactName.startsWith(compactQ)
  ) {
    score = Math.max(score, 140);
  }

  const tokens = cleanQ.split(/\s+/).filter(Boolean);
  if (tokens.length > 1) {
    const allTokensMatch = tokens.every(
      (t) => name.includes(t) || username.includes(t) || slug.includes(t)
    );
    if (allTokensMatch) {
      score = Math.max(score, 120);
    }
  }

  if (
    name.includes(cleanQ) ||
    username.includes(cleanQ) ||
    slug.includes(cleanQ) ||
    compactName.includes(compactQ) ||
    compactUsername.includes(compactQ) ||
    compactSlug.includes(compactQ)
  ) {
    score = Math.max(score, 90);
  }

  return score;
}

export type SearchContext = "global" | "news" | "magazine" | "chaupal";

export async function globalSearch(
  query: string,
  options?: { context?: SearchContext }
): Promise<SearchResult[]> {
  if (typeof query !== "string") return [];
  const context: SearchContext = options?.context || "global";
  const normalizedRaw = query.normalize("NFC").trim();
  if (normalizedRaw.length < 2) return [];

  const cleanQ = sanitizePostgrestSearch(normalizedRaw.replace(/^@/, ""), 100).toLowerCase();
  if (cleanQ.length < 2) return [];

  const compactQ = cleanQ.replace(/[\s\-_\.@]/g, "");
  const likeClean = `%${cleanQ}%`;
  const likeCompact = compactQ.length >= 2 ? `%${compactQ}%` : likeClean;

  const supabase = await createClient();
  const results: SearchResult[] = [];
  const seenIds = new Set<string>();

  try {
    // Run all authorized public search queries in parallel!
    const [profilesRes, articlesRes, magIssuesRes, postsRes, roomsRes, categoriesRes, tagsRes] =
      await Promise.all([
        // 1. Public active authors/profiles (uses live `verified` column, NOT nonexistent `is_verified`)
        supabase
          .from("profiles")
          .select("id, name, username, slug, bio, avatar_url, verified, status")
          .or("status.is.null,status.eq.active")
          .or(
            `name.ilike.${likeClean},username.ilike.${likeClean},slug.ilike.${likeClean},name.ilike.${likeCompact},username.ilike.${likeCompact},slug.ilike.${likeCompact}`
          )
          .limit(20),

        // 2. Published articles ONLY
        supabase
          .from("articles")
          .select(
            "id, title, english_title, slug, summary, updated_at, categories(slug), profiles!articles_author_id_fkey(name)"
          )
          .eq("status", "Published")
          .or(`title.ilike.${likeClean},english_title.ilike.${likeClean},summary.ilike.${likeClean}`)
          .limit(15),

        // 3. Published magazine issues ONLY (live table is `magazine_issues`, not empty `magazines`)
        supabase
          .from("magazine_issues")
          .select("id, title, slug, month, year, cover_image, status, published_at")
          .in("status", ["published", "Published"])
          .or(`title.ilike.${likeClean},slug.ilike.${likeClean}`)
          .limit(5),

        // 4. Public non-draft, non-hidden, non-private-group Chaupal posts ONLY
        supabase
          .from("chaupal_posts")
          .select("id, content, created_at, profiles!chaupal_posts_author_id_fkey(name, username, avatar_url)")
          .eq("is_draft", false)
          .eq("is_hidden", false)
          .is("group_id", null)
          .ilike("content", likeClean)
          .limit(5),

        // 5. Public discussion rooms ONLY (exclude private group rooms)
        supabase
          .from("chaupal_rooms")
          .select("id, title, description, type, created_at")
          .neq("type", "group")
          .or(`title.ilike.${likeClean},description.ilike.${likeClean}`)
          .limit(5),

        // 6. Categories
        supabase
          .from("categories")
          .select("id, name, slug, description")
          .or(`name.ilike.${likeClean},description.ilike.${likeClean},slug.ilike.${likeClean}`)
          .limit(5),

        // 7. Tags
        supabase
          .from("tags")
          .select("id, name, slug")
          .or(`name.ilike.${likeClean},slug.ilike.${likeClean}`)
          .limit(5),
      ]);

    // 1. Map Profiles
    for (const p of (profilesRes.data || []) as Record<string, any>[]) {
      const score = scoreProfileMatch(p, normalizedRaw);
      const uniqueId = `profile-${p.id}`;
      const handle = p.username || p.slug || p.id;
      if (score > 0 && !seenIds.has(uniqueId)) {
        seenIds.add(uniqueId);
        results.push({
          id: uniqueId,
          type: "author",
          title: p.name || p.username || "लेखक",
          subtitle: p.username ? `@${p.username}` : p.bio,
          thumbnail: p.avatar_url,
          url: `/u/${encodeURIComponent(String(handle))}`,
          score,
          meta: {
            username: p.username || p.slug,
            slug: p.slug || p.username,
            is_verified: Boolean(p.verified),
          },
        });
      }
    }

    // 2. Map Published Articles
    for (const a of (articlesRes.data || []) as Record<string, any>[]) {
      let score = 40;
      const titleLower = String(a.title || "").normalize("NFC").toLowerCase();
      const engLower = String(a.english_title || "").toLowerCase();

      if (titleLower === cleanQ || engLower === cleanQ) score = 150;
      else if (titleLower.startsWith(cleanQ) || engLower.startsWith(cleanQ)) score = 120;
      else if (titleLower.includes(cleanQ) || engLower.includes(cleanQ)) score = 80;

      const catObj = Array.isArray(a.categories) ? a.categories[0] : a.categories;
      const profObj = Array.isArray(a.profiles) ? a.profiles[0] : a.profiles;
      const uniqueId = `article-${a.id}`;
      if (!seenIds.has(uniqueId) && a.slug) {
        seenIds.add(uniqueId);
        results.push({
          id: uniqueId,
          type: "article",
          title: a.title || a.english_title,
          subtitle: a.summary,
          url: `/articles/${encodeURIComponent(String(a.slug))}`,
          date: a.updated_at,
          author: profObj?.name || undefined,
          score,
          meta: { categorySlug: catObj?.slug },
        });
      }
    }

    // 3. Map Published Magazine Issues
    for (const m of (magIssuesRes.data || []) as Record<string, any>[]) {
      let score = 50;
      if (String(m.title || "").toLowerCase().includes(cleanQ)) score += 50;
      const uniqueId = `magazine-${m.id}`;
      if (!seenIds.has(uniqueId)) {
        seenIds.add(uniqueId);
        results.push({
          id: uniqueId,
          type: "magazine",
          title: m.title || `${m.month || ""} ${m.year || ""}`.trim(),
          subtitle: m.year ? `अंक ${m.year}` : undefined,
          thumbnail: m.cover_image,
          url: `/magazine/${encodeURIComponent(String(m.slug || m.id))}`,
          date: m.published_at || undefined,
          score,
        });
      }
    }

    // 4. Map Public Chaupal Posts (decodes v2 titles & strips HTML envelope safely)
    for (const post of (postsRes.data || []) as Record<string, any>[]) {
      const profile = Array.isArray(post.profiles) ? post.profiles[0] : post.profiles;
      const uniqueId = `chaupal-${post.id}`;
      if (!seenIds.has(uniqueId)) {
        seenIds.add(uniqueId);
        const decoded = decodeChaupalContent(String(post.content || ""));
        const plainBody = stripHtmlToText(decoded.body, 140);
        const displayTitle = decoded.envelope?.title || (plainBody ? (plainBody.length > 80 ? `${plainBody.slice(0, 80)}...` : plainBody) : "चौपाल चर्चा");
        results.push({
          id: uniqueId,
          type: "chaupal_post",
          title: displayTitle,
          subtitle: decoded.envelope?.title ? plainBody : undefined,
          author: profile?.name || "उपयोगकर्ता",
          thumbnail: profile?.avatar_url,
          url: `/community/discussion/thread/${encodeURIComponent(String(post.id))}`,
          date: post.created_at,
          score: decoded.envelope?.title?.toLowerCase().includes(cleanQ) ? 95 : 50,
        });
      }
    }

    // 5. Map Public Chaupal Rooms
    for (const room of (roomsRes.data || []) as Record<string, any>[]) {
      const uniqueId = `room-${room.id}`;
      if (!seenIds.has(uniqueId)) {
        seenIds.add(uniqueId);
        results.push({
          id: uniqueId,
          type: "chaupal_discussion",
          title: room.title,
          subtitle: room.description,
          url: `/community/discussion/${encodeURIComponent(String(room.id))}`,
          date: room.created_at,
          score: 50,
        });
      }
    }

    // 6. Map Categories
    for (const c of (categoriesRes.data || []) as Record<string, any>[]) {
      let score = 60;
      if (String(c.name || "").normalize("NFC").toLowerCase() === cleanQ || String(c.slug || "").toLowerCase() === cleanQ) {
        score += 60;
      }
      const uniqueId = `category-${c.id}`;
      if (!seenIds.has(uniqueId)) {
        seenIds.add(uniqueId);
        results.push({
          id: uniqueId,
          type: "category",
          title: c.name,
          subtitle: c.description,
          url: `/category/${encodeURIComponent(String(c.slug))}`,
          score,
        });
      }
    }

    // 7. Map Tags (links to /search?q=... since /category/[tag] can 404 if no matching category)
    for (const t of (tagsRes.data || []) as Record<string, any>[]) {
      let score = 55;
      if (String(t.name || "").normalize("NFC").toLowerCase() === cleanQ || String(t.slug || "").toLowerCase() === cleanQ) {
        score += 55;
      }
      const uniqueId = `tag-${t.id}`;
      if (!seenIds.has(uniqueId)) {
        seenIds.add(uniqueId);
        results.push({
          id: uniqueId,
          type: "tag",
          title: t.name,
          url: `/search?q=${encodeURIComponent(String(t.name || t.slug))}`,
          score,
        });
      }
    }

    // D-18: Context-aware relevance boost (prioritizes originating section without excluding other public results)
    if (context !== "global") {
      for (const r of results) {
        if (context === "chaupal" && (r.type === "chaupal_post" || r.type === "chaupal_discussion")) {
          r.score += 60;
        } else if (context === "news" && r.type === "article") {
          r.score += 60;
        } else if (context === "magazine" && r.type === "magazine") {
          r.score += 60;
        }
      }
    }

    results.sort((a, b) => b.score - a.score);
    return results;
  } catch (error) {
    console.error("Global search error:", error instanceof Error ? error.message : "unknown");
    return [];
  }
}
