"use server";

import { createClient } from "@/utils/supabase/server";
import { isUuid, safeUrl } from "@/lib/security/safe";
import type { EditorialSourceRef, EditorialSourceType } from "@/lib/chaupal/types";
import { stripMarkdown } from "@/lib/markdown";

/**
 * Resolve and authorize a single editorial source for Chaupal Repost Composer & Cards.
 * Strictly returns ONLY publicly published content — never exposes drafts,
 * archived, restricted, or unpublished editorial records or protected PDFs.
 */
export async function resolveEditorialSource(
  sourceType: EditorialSourceType,
  sourceIdOrSlug: string
): Promise<EditorialSourceRef | null> {
  if (!sourceIdOrSlug || typeof sourceIdOrSlug !== "string") return null;
  const cleanKey = sourceIdOrSlug.trim().normalize("NFC");
  if (!cleanKey) return null;

  const supabase = await createClient();

  if (sourceType === "article" || sourceType === "magazine_article") {
    let query = supabase
      .from("articles")
      .select(
        "id, slug, title, english_title, title_hi, title_en, summary, summary_hi, summary_en, cover_image, status, created_at, updated_at, categories(name, slug), profiles!articles_author_id_fkey(name, username, slug)"
      )
      .eq("status", "Published");

    if (isUuid(cleanKey)) {
      query = query.eq("id", cleanKey);
    } else {
      query = query.eq("slug", cleanKey);
    }

    const { data, error } = await query.maybeSingle();
    if (error || !data) {
      return {
        sourceType,
        sourceId: isUuid(cleanKey) ? cleanKey : "",
        sourceSlug: isUuid(cleanKey) ? null : cleanKey,
        status: "unavailable",
        title: "यह मूल सामग्री अब उपलब्ध नहीं है।",
      };
    }

    const author = Array.isArray(data.profiles) ? data.profiles[0] : data.profiles;
    const category = Array.isArray(data.categories) ? data.categories[0] : data.categories;
    const rawTitle = data.title_hi || data.title || data.title_en || data.english_title || "लेख";
    const rawSummary = data.summary_hi || data.summary || data.summary_en || "";
    const slug = data.slug || data.id;

    return {
      sourceType,
      sourceId: data.id,
      sourceSlug: slug,
      status: "available",
      title: stripMarkdown(String(rawTitle)).slice(0, 200),
      excerpt: stripMarkdown(String(rawSummary)).slice(0, 280),
      authorName: author?.name || "युवाक्षर डेस्क",
      authorUsername: author?.username || author?.slug || null,
      coverImage: data.cover_image ? safeUrl(data.cover_image, "") || null : null,
      canonicalUrl: `/articles/${encodeURIComponent(slug)}`,
      categoryName: category?.name || null,
      publishedAt: data.updated_at || data.created_at || null,
    };
  }

  if (sourceType === "magazine_issue") {
    let query = supabase
      .from("magazine_issues")
      .select("id, title, slug, cover_image, volume, issue_number, month, year, editorial_note, status, published_at, created_at")
      .in("status", ["published", "Published"]);

    if (isUuid(cleanKey)) {
      query = query.eq("id", cleanKey);
    } else {
      query = query.eq("slug", cleanKey);
    }

    const { data, error } = await query.maybeSingle();
    if (error || !data) {
      return {
        sourceType: "magazine_issue",
        sourceId: isUuid(cleanKey) ? cleanKey : "",
        sourceSlug: isUuid(cleanKey) ? null : cleanKey,
        status: "unavailable",
        title: "यह पत्रिका अंक अब उपलब्ध नहीं है।",
      };
    }

    const slug = data.slug || data.id;
    return {
      sourceType: "magazine_issue",
      sourceId: data.id,
      sourceSlug: slug,
      status: "available",
      title: String(data.title || "युवाक्षर ई-पत्रिका").slice(0, 200),
      excerpt: stripMarkdown(String(data.editorial_note || "")).slice(0, 260),
      authorName: "युवाक्षर पत्रिका संपादकीय",
      authorUsername: null,
      coverImage: data.cover_image ? safeUrl(data.cover_image, "") || null : null,
      canonicalUrl: `/magazine/${encodeURIComponent(slug)}`,
      categoryName: data.volume ? `खंड ${data.volume}${data.issue_number ? ` · अंक ${data.issue_number}` : ""}` : "ई-पत्रिका",
      publishedAt: data.published_at || data.created_at || null,
    };
  }

  if (sourceType === "chaupal_post") {
    if (!isUuid(cleanKey)) {
      return {
        sourceType: "chaupal_post",
        sourceId: "",
        status: "unavailable",
        title: "यह चर्चा अब उपलब्ध नहीं है।",
      };
    }

    const { data, error } = await supabase
      .from("chaupal_posts")
      .select(
        "id, content, media_url, created_at, updated_at, is_draft, is_hidden, group_id, profiles!chaupal_posts_author_id_fkey(name, username)"
      )
      .eq("id", cleanKey)
      .maybeSingle();

    if (error || !data || data.is_draft || data.is_hidden || data.group_id) {
      return {
        sourceType: "chaupal_post",
        sourceId: cleanKey,
        status: "unavailable",
        title: "यह चर्चा अब उपलब्ध नहीं है।",
      };
    }

    const author = Array.isArray(data.profiles) ? data.profiles[0] : (data.profiles as Record<string, unknown> | null);
    const decodedText = String(data.content || "")
      .replace(/<!--CHAUPAL_META:[\s\S]*?-->/g, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    let title = decodedText.slice(0, 140) || "चौपाल चर्चा";
    const metaMatch = String(data.content || "").match(/<!--CHAUPAL_META:([\s\S]*?)-->/);
    let categoryLabel = "चौपाल";
    if (metaMatch?.[1]) {
      try {
        const parsed = JSON.parse(metaMatch[1]) as { title?: string; topic?: string };
        if (parsed.title && parsed.title.trim()) {
          title = parsed.title.trim().slice(0, 180);
        }
        if (parsed.topic) {
          categoryLabel = "चौपाल";
        }
      } catch {
        // Keep plain text fallback
      }
    }

    return {
      sourceType: "chaupal_post",
      sourceId: String(data.id),
      sourceSlug: String(data.id),
      status: "available",
      title,
      authorName: String(author?.name || "सदस्य"),
      authorUsername: typeof author?.username === "string" ? author.username : null,
      coverImage: data.media_url ? safeUrl(String(data.media_url), "") || null : null,
      canonicalUrl: `/community/discussion/thread/${encodeURIComponent(String(data.id))}`,
      categoryName: categoryLabel,
      publishedAt: String(data.updated_at || data.created_at || ""),
    };
  }

  return null;
}

/**
 * Batch-resolve editorial source references for a list of Chaupal feed posts (avoids N+1 queries!).
 * If an original article/issue becomes unpublished, restricted, or deleted, returns `status: "unavailable"`
 * and NEVER leaks private editorial content.
 */
export async function batchResolveEditorialSources(
  refs: Array<{ sourceType: EditorialSourceType; sourceId: string; sourceSlug?: string | null }>
): Promise<Map<string, EditorialSourceRef>> {
  const result = new Map<string, EditorialSourceRef>();
  if (!refs || refs.length === 0) return result;

  const articleIds = Array.from(
    new Set(
      refs
        .filter((r) => (r.sourceType === "article" || r.sourceType === "magazine_article") && isUuid(r.sourceId))
        .map((r) => r.sourceId)
    )
  );
  const issueIds = Array.from(
    new Set(
      refs
        .filter((r) => r.sourceType === "magazine_issue" && isUuid(r.sourceId))
        .map((r) => r.sourceId)
    )
  );

  const supabase = await createClient();

  const [articlesRes, issuesRes] = await Promise.all([
    articleIds.length > 0
      ? supabase
          .from("articles")
          .select(
            "id, slug, title, english_title, title_hi, title_en, summary, summary_hi, summary_en, cover_image, status, updated_at, created_at, categories(name), profiles!articles_author_id_fkey(name, username, slug)"
          )
          .eq("status", "Published")
          .in("id", articleIds)
      : Promise.resolve({ data: [] as Record<string, unknown>[] }),
    issueIds.length > 0
      ? supabase
          .from("magazine_issues")
          .select("id, title, slug, cover_image, volume, issue_number, editorial_note, status, published_at, created_at")
          .in("status", ["published", "Published"])
          .in("id", issueIds)
      : Promise.resolve({ data: [] as Record<string, unknown>[] }),
  ]);

  const articleMap = new Map<string, Record<string, unknown>>();
  for (const row of (articlesRes.data || []) as Record<string, unknown>[]) {
    articleMap.set(String(row.id), row);
  }
  const issueMap = new Map<string, Record<string, unknown>>();
  for (const row of (issuesRes.data || []) as Record<string, unknown>[]) {
    issueMap.set(String(row.id), row);
  }

  for (const ref of refs) {
    const key = `${ref.sourceType}:${ref.sourceId}`;
    if (ref.sourceType === "article" || ref.sourceType === "magazine_article") {
      const data = articleMap.get(ref.sourceId);
      if (!data) {
        result.set(key, {
          sourceType: ref.sourceType,
          sourceId: ref.sourceId,
          sourceSlug: ref.sourceSlug ?? null,
          status: "unavailable",
          title: "मूल सामग्री अब उपलब्ध नहीं है।",
        });
        continue;
      }
      const author = Array.isArray(data.profiles) ? data.profiles[0] : (data.profiles as Record<string, unknown> | null);
      const category = Array.isArray(data.categories) ? data.categories[0] : (data.categories as Record<string, unknown> | null);
      const slug = String(data.slug || data.id);
      result.set(key, {
        sourceType: ref.sourceType,
        sourceId: String(data.id),
        sourceSlug: slug,
        status: "available",
        title: stripMarkdown(String(data.title_hi || data.title || data.title_en || data.english_title || "लेख")).slice(0, 200),
        excerpt: stripMarkdown(String(data.summary_hi || data.summary || data.summary_en || "")).slice(0, 240),
        authorName: String(author?.name || "युवाक्षर डेस्क"),
        authorUsername: (author?.username || author?.slug || null) as string | null,
        coverImage: data.cover_image ? safeUrl(String(data.cover_image), "") || null : null,
        canonicalUrl: `/articles/${encodeURIComponent(slug)}`,
        categoryName: (category?.name || null) as string | null,
        publishedAt: String(data.updated_at || data.created_at || ""),
      });
    } else if (ref.sourceType === "magazine_issue") {
      const data = issueMap.get(ref.sourceId);
      if (!data) {
        result.set(key, {
          sourceType: "magazine_issue",
          sourceId: ref.sourceId,
          sourceSlug: ref.sourceSlug ?? null,
          status: "unavailable",
          title: "मूल पत्रिका अंक अब उपलब्ध नहीं है।",
        });
        continue;
      }
      const slug = String(data.slug || data.id);
      result.set(key, {
        sourceType: "magazine_issue",
        sourceId: String(data.id),
        sourceSlug: slug,
        status: "available",
        title: String(data.title || "युवाक्षर ई-पत्रिका").slice(0, 200),
        excerpt: stripMarkdown(String(data.editorial_note || "")).slice(0, 240),
        authorName: "युवाक्षर पत्रिका संपादकीय",
        authorUsername: null,
        coverImage: data.cover_image ? safeUrl(String(data.cover_image), "") || null : null,
        canonicalUrl: `/magazine/${encodeURIComponent(slug)}`,
        categoryName: data.volume ? `खंड ${data.volume}${data.issue_number ? ` · अंक ${data.issue_number}` : ""}` : "ई-पत्रिका",
        publishedAt: String(data.published_at || data.created_at || ""),
      });
    }
  }

  const chaupalPostIds = Array.from(
    new Set(
      refs
        .filter((r) => r.sourceType === "chaupal_post" && isUuid(r.sourceId))
        .map((r) => r.sourceId)
    )
  );
  const chaupalMap = new Map<string, Record<string, unknown>>();
  if (chaupalPostIds.length > 0) {
    const { data: cpRows } = await supabase
      .from("chaupal_posts")
      .select("id, content, media_url, created_at, updated_at, is_draft, is_hidden, group_id, profiles!chaupal_posts_author_id_fkey(name, username)")
      .in("id", chaupalPostIds);
    for (const row of (cpRows || []) as Record<string, unknown>[]) {
      if (!row.is_draft && !row.is_hidden && !row.group_id) {
        chaupalMap.set(String(row.id), row);
      }
    }
  }

  for (const ref of refs) {
    if (ref.sourceType !== "chaupal_post") continue;
    const key = `${ref.sourceType}:${ref.sourceId}`;
    const data = chaupalMap.get(ref.sourceId);
    if (!data) {
      result.set(key, {
        sourceType: "chaupal_post",
        sourceId: ref.sourceId,
        sourceSlug: ref.sourceSlug ?? null,
        status: "unavailable",
        title: "यह चर्चा अब उपलब्ध नहीं है।",
      });
      continue;
    }
    const author = Array.isArray(data.profiles) ? data.profiles[0] : (data.profiles as Record<string, unknown> | null);
    const decodedText = String(data.content || "")
      .replace(/<!--CHAUPAL_META:[\s\S]*?-->/g, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    let title = decodedText.slice(0, 140) || "चौपाल चर्चा";
    const metaMatch = String(data.content || "").match(/<!--CHAUPAL_META:([\s\S]*?)-->/);
    if (metaMatch?.[1]) {
      try {
        const parsed = JSON.parse(metaMatch[1]) as { title?: string };
        if (parsed.title && parsed.title.trim()) title = parsed.title.trim().slice(0, 180);
      } catch {
        // Ignore malformed envelope metadata
      }
    }
    result.set(key, {
      sourceType: "chaupal_post",
      sourceId: String(data.id),
      sourceSlug: String(data.id),
      status: "available",
      title,
      authorName: String(author?.name || "सदस्य"),
      authorUsername: (author?.username || null) as string | null,
      coverImage: data.media_url ? safeUrl(String(data.media_url), "") || null : null,
      canonicalUrl: `/community/discussion/thread/${encodeURIComponent(String(data.id))}`,
      categoryName: "चौपाल",
      publishedAt: String(data.updated_at || data.created_at || ""),
    });
  }

  return result;
}
