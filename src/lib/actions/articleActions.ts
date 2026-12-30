"use server";

import { revalidatePath } from "next/cache";
import { invalidateArticleCaches } from "@/lib/cache/revalidatePublic";
import { createClient } from "@/utils/supabase/server";
import { hasAnyRole } from "@/lib/rbacService";
import { logGovernanceAction } from "./governanceAuditActions";
import { Article, ArticleStatus } from "@/types/content";
import {
  buildSequentialPickOrders,
  EDITORIAL_PICK_LIMIT_MESSAGE_HI,
  EDITORIAL_PICK_UNPUBLISHED_MESSAGE_HI,
  MAX_EDITORIAL_PICKS,
  normalizeEditorialPickList,
  validateEditorialPickAddition,
} from "@/lib/editorial/editorialPicks";
import { mapDbProfileToProfile } from "@/lib/profileMapper";
import { getArticleImage } from "@/utils/imageHelper";
import { STORAGE_CONFIG } from "@/config/storage.config";
import {
  extractStorageObjectPath,
  filterUuids,
  isUuid,
  safeUrl,
  sanitizePostgrestSearch,
} from "@/lib/security/safe";
import {
  notifyArticlePublished,
  notifyArticleSubmitted,
  notifyArticleSentForReview,
  notifyArticleRejected,
  notifyRevisionRequested,
  notifyArticleArchived,
  notifyArticleUnpublished,
  notifyArticleFeatured,
  notifyArticleUpdated,
} from "@/lib/notificationService";
import {
  checkNotificationRule,
  enqueueNotificationJob,
  processNotificationQueue,
} from "@/lib/server/notificationQueue";

const ALLOWED_SORT_COLUMNS = new Set([
  "created_at",
  "updated_at",
  "title",
  "views",
  "likes",
  "status",
  "editor_pick_order",
]);

const ALLOWED_STATUS_VALUES = new Set<string>(Object.values(ArticleStatus));

const ARTICLE_LIST_SELECT =
  "id, title, english_title, slug, summary, cover_image, article_type, featured, status, views, likes, read_time, scheduled_for, language_code, created_at, updated_at, meta_title, meta_description, meta_keywords, is_editor_pick, editor_pick_order, category_id, author_id, categories(id, name, slug), profiles!articles_author_id_fkey(id, name, username, slug, avatar_url, verified, social_links)";

const ARTICLE_DETAIL_SELECT =
  "id, title, english_title, slug, summary, content, cover_image, article_type, cover_alt, cover_caption, cover_credit, cover_source, public_references, featured, status, views, likes, read_time, scheduled_for, language_code, created_at, updated_at, meta_title, meta_description, meta_keywords, is_editor_pick, editor_pick_order, category_id, author_id, categories(id, name, slug), profiles!articles_author_id_fkey(id, name, username, slug, avatar_url, verified, bio, social_links)";

function mapDbArticleRow(art: Record<string, any>): Article {
  const cat = Array.isArray(art.categories) ? art.categories[0] : art.categories;
  const prof = Array.isArray(art.profiles) ? art.profiles[0] : art.profiles;

  return {
    ...art,
    cover_image: getArticleImage(art.cover_image || art.coverImage),
    coverImage: getArticleImage(art.cover_image || art.coverImage),
    profiles: prof ? mapDbProfileToProfile(prof) : null,
    title_hi: art.title,
    title_en: art.english_title || "",
    summary_hi: art.summary || "",
    summary_en: art.summary || "",
    is_featured: art.featured || false,
    is_editor_pick: art.is_editor_pick || false,
    editor_pick_order: art.editor_pick_order ?? 0,
    editor_pick_at: art.editor_pick_at || null,
    editor_pick_by: art.editor_pick_by || null,
    status: (art.status as ArticleStatus) || ArticleStatus.Draft,
    view_count: art.views || 0,
    like_count: art.likes || 0,
    categories: cat
      ? {
          id: cat.id,
          name_hi: cat.name,
          slug: cat.slug,
          color: "#EA580C",
        }
      : null,
  } as unknown as Article;
}

export async function getArticles(
  filters?: { status?: string; category_id?: string; author_id?: string; search?: string },
  options?: { page?: number; limit?: number; sortBy?: string; sortOrder?: "asc" | "desc" }
) {
  const supabase = await createClient();
  const isStaff = await hasAnyRole(["founder", "admin", "editor"]);

  const page = Math.max(1, Math.floor(Number(options?.page) || 1));
  const limit = Math.min(100, Math.max(1, Math.floor(Number(options?.limit) || 20)));
  const from = (page - 1) * limit;
  const to = from + limit - 1;

  let query = supabase
    .from("articles")
    .select(ARTICLE_LIST_SELECT, { count: "exact" });

  // Force Published filter for non-staff callers (defense-in-depth alongside RLS)
  if (!isStaff) {
    query = query.eq("status", ArticleStatus.Published);
  } else if (filters?.status && filters.status.toLowerCase() !== "all") {
    const matched = Array.from(ALLOWED_STATUS_VALUES).find(
      (s) => s.toLowerCase() === filters.status!.trim().toLowerCase()
    );
    if (matched) {
      query = query.eq("status", matched);
    }
  }

  if (filters?.category_id && isUuid(filters.category_id)) {
    query = query.eq("category_id", filters.category_id);
  }
  if (filters?.author_id && isUuid(filters.author_id)) {
    query = query.eq("author_id", filters.author_id);
  }

  const cleanSearch = sanitizePostgrestSearch(filters?.search, 100);
  if (cleanSearch) {
    query = query.or(`title.ilike.%${cleanSearch}%,english_title.ilike.%${cleanSearch}%`);
  }

  const sortBy = options?.sortBy && ALLOWED_SORT_COLUMNS.has(options.sortBy) ? options.sortBy : "created_at";
  const sortOrder = options?.sortOrder === "asc";
  query = query.order(sortBy, { ascending: sortOrder }).range(from, to);

  const { data, count, error } = await query;

  if (error) {
    console.error("Error fetching articles:", error.code || error.message);
    return { data: [], count: 0, error: error.message };
  }

  return {
    data: ((data || []) as Record<string, any>[]).map(mapDbArticleRow),
    count: count || 0,
    error: null,
  };
}

/**
 * Fetches an article by UUID respecting RLS strictly (no unauthenticated supabaseAdmin fallback).
 * Non-staff callers can only view Published articles or their own drafts via RLS.
 */
export async function getArticleById(id: string) {
  try {
    if (!isUuid(id)) return null;
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("articles")
      .select(ARTICLE_DETAIL_SELECT)
      .eq("id", id)
      .maybeSingle();

    if (error || !data) return null;
    return mapDbArticleRow(data as Record<string, any>);
  } catch (err) {
    console.error("Exception in getArticleById:", err instanceof Error ? err.message : "unknown");
    return null;
  }
}

/**
 * Fetches an article by exact slug respecting RLS strictly (no unauthenticated supabaseAdmin fallback).
 */
export async function getArticleBySlug(slug: string) {
  try {
    const cleanSlug = typeof slug === "string" ? slug.trim().normalize("NFC") : "";
    if (!cleanSlug || cleanSlug.length > 300) return null;

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("articles")
      .select(ARTICLE_DETAIL_SELECT)
      .eq("slug", cleanSlug)
      .maybeSingle();

    if (error || !data) return null;
    return mapDbArticleRow(data as Record<string, any>);
  } catch (err) {
    console.error("Exception in getArticleBySlug:", err instanceof Error ? err.message : "unknown");
    return null;
  }
}

function mapArticleToDb(data: Partial<Article>, isPrivileged: boolean): Record<string, any> {
  const dbData: Record<string, any> = {};
  if (typeof data.title_hi === "string") dbData.title = data.title_hi.trim().slice(0, 300);
  if (typeof data.title_en === "string") dbData.english_title = data.title_en.trim().slice(0, 300);
  if (typeof data.slug === "string") dbData.slug = data.slug.trim().slice(0, 250);
  if (typeof data.summary_hi === "string") dbData.summary = data.summary_hi.trim().slice(0, 1500);
  if (typeof data.content === "string") dbData.content = data.content;
  if (typeof data.cover_image === "string") {
    const cleaned = safeUrl(data.cover_image, "");
    dbData.cover_image = cleaned || null;
  }
  if (data.category_id !== undefined && (data.category_id === null || isUuid(data.category_id))) {
    dbData.category_id = data.category_id;
  }
  if (typeof data.read_time === "string") dbData.read_time = data.read_time.slice(0, 50);
  if (data.scheduled_publish_at !== undefined) dbData.scheduled_for = data.scheduled_publish_at;
  if (typeof data.language === "string") dbData.language_code = data.language.slice(0, 10);
  if (typeof data.meta_title === "string") dbData.meta_title = data.meta_title.trim().slice(0, 255);
  if (typeof data.meta_description === "string") dbData.meta_description = data.meta_description.trim().slice(0, 500);
  if (typeof data.meta_keywords === "string") dbData.meta_keywords = data.meta_keywords.trim().slice(0, 500);
  if (typeof data.article_type === "string") {
    const allowedTypes = new Set([
      "article",
      "news",
      "report",
      "analysis",
      "opinion",
      "editorial",
      "feature",
      "interview",
      "fact_check",
    ]);
    const normalized = data.article_type.trim().toLowerCase();
    dbData.article_type = allowedTypes.has(normalized) ? normalized : "article";
  }
  if (typeof data.cover_alt === "string") dbData.cover_alt = data.cover_alt.trim().slice(0, 500) || null;
  if (typeof data.cover_caption === "string") dbData.cover_caption = data.cover_caption.trim().slice(0, 1000) || null;
  if (typeof data.cover_credit === "string") dbData.cover_credit = data.cover_credit.trim().slice(0, 300) || null;
  if (typeof data.cover_source === "string") dbData.cover_source = data.cover_source.trim().slice(0, 500) || null;
  if (typeof data.public_references === "string") {
    dbData.public_references = data.public_references.trim().slice(0, 10000) || null;
  }

  // Never accept view_count or like_count from client payloads!
  // Only allow author_id / featured / editorial picks for authorized Admin/Founder/Editor roles.
  if (isPrivileged) {
    if (typeof data.author_id === "string" && isUuid(data.author_id)) {
      dbData.author_id = data.author_id;
    }
    if (typeof data.is_featured === "boolean") dbData.featured = data.is_featured;
    if (typeof data.is_editor_pick === "boolean") dbData.is_editor_pick = data.is_editor_pick;
    if (typeof data.editor_pick_order === "number" && Number.isFinite(data.editor_pick_order)) {
      dbData.editor_pick_order = Math.max(0, Math.floor(data.editor_pick_order));
    }
  }
  return dbData;
}

export async function createArticle(data: Partial<Article>) {
  const isAuthorized = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isAuthorized) throw new Error("Unauthorized action.");

  const isAdminOrFounder = await hasAnyRole(["founder", "admin"]);
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData?.user) throw new Error("Unauthorized.");

  const insertData = mapArticleToDb(data, isAdminOrFounder);
  // Enforce safe initial status; only Admin/Founder can create directly as Published
  if (
    typeof data.status === "string" &&
    ALLOWED_STATUS_VALUES.has(data.status) &&
    (isAdminOrFounder || data.status !== ArticleStatus.Published)
  ) {
    insertData.status = data.status;
  } else {
    insertData.status = ArticleStatus.Draft;
  }

  if (!insertData.author_id) {
    insertData.author_id = authData.user.id;
  }

  const { data: result, error } = await supabase
    .from("articles")
    .insert([insertData])
    .select("id")
    .single();

  if (error) throw new Error(error.message);

  await logGovernanceAction("create", "article", result.id, { status: insertData.status });
  revalidatePath("/admin/articles");
  revalidatePath("/admin");
  if (insertData.status === ArticleStatus.Published) {
    invalidateArticleCaches(typeof insertData.slug === "string" ? insertData.slug : null);
  }
  return { success: true, id: result.id };
}

export async function updateArticle(id: string, data: Partial<Article>) {
  if (!isUuid(id)) throw new Error("Invalid article ID.");
  const isAuthorized = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isAuthorized) throw new Error("Unauthorized action.");

  const isAdminOrFounder = await hasAnyRole(["founder", "admin"]);
  const supabase = await createClient();
  const updateData = mapArticleToDb(data, isAdminOrFounder);
  delete updateData.is_editor_pick;
  delete updateData.editor_pick_order;
  updateData.updated_at = new Date().toISOString();

  // Status changes must go through updateArticleStatus() workflow state machine
  const { error } = await supabase
    .from("articles")
    .update(updateData)
    .eq("id", id);

  if (error) throw new Error(error.message);

  await logGovernanceAction("update", "article", id, { fields_updated: Object.keys(updateData) });

  if (data.status) {
    await updateArticleStatus(id, data.status);
  }

  if (typeof data.is_editor_pick === "boolean") {
    await toggleEditorialPick(
      id,
      data.is_editor_pick,
      typeof data.editor_pick_order === "number" ? data.editor_pick_order : undefined
    );
  }

  const titleForNotif = data.title_hi || data.title_en || id;
  notifyArticleUpdated(id, titleForNotif).catch(() => {});

  revalidatePath("/admin/articles");
  revalidatePath("/admin/articles/editorial-picks");
  revalidatePath("/admin");
  revalidatePath(`/admin/articles/${id}`);
  invalidateArticleCaches(typeof updateData.slug === "string" ? updateData.slug : null);
  return { success: true };
}

export async function toggleFeaturedArticle(id: string, is_featured: boolean) {
  if (!isUuid(id)) throw new Error("Invalid article ID.");
  const isAuthorized = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isAuthorized) throw new Error("Unauthorized action.");

  const supabase = await createClient();
  const { error } = await supabase
    .from("articles")
    .update({ featured: Boolean(is_featured), updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) throw new Error(error.message);

  await logGovernanceAction("update", "article", id, { fields_updated: ["featured"], new_featured_status: Boolean(is_featured) });

  if (is_featured) {
    const { data: art } = await supabase.from("articles").select("title").eq("id", id).single();
    notifyArticleFeatured(id, art?.title ?? id).catch(() => {});
  }

  revalidatePath("/admin/articles");
  revalidatePath("/admin");
  invalidateArticleCaches();
  return { success: true };
}

async function cleanupCoverImages(supabase: Awaited<ReturnType<typeof createClient>>, urls: (string | null | undefined)[]) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const articleBucketPaths: string[] = [];
  const mediaBucketPaths: string[] = [];

  for (const url of urls) {
    const aPath = extractStorageObjectPath(url, "articles", supabaseUrl);
    if (aPath) {
      articleBucketPaths.push(aPath);
      continue;
    }
    const mPath = extractStorageObjectPath(url, STORAGE_CONFIG.BUCKET_NAME, supabaseUrl);
    if (mPath && mPath.startsWith("articles/")) {
      mediaBucketPaths.push(mPath);
    }
  }

  if (articleBucketPaths.length > 0) {
    await supabase.storage.from("articles").remove(articleBucketPaths);
  }
  if (mediaBucketPaths.length > 0) {
    await supabase.storage.from(STORAGE_CONFIG.BUCKET_NAME).remove(mediaBucketPaths);
  }
}

export async function deleteArticle(id: string) {
  if (!isUuid(id)) throw new Error("Invalid article ID.");
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) throw new Error("Unauthorized action.");

  const supabase = await createClient();
  const { data: art } = await supabase.from("articles").select("cover_image, slug").eq("id", id).single();

  const { error } = await supabase.from("articles").delete().eq("id", id);
  if (error) throw new Error(error.message);

  if (art?.cover_image) {
    await cleanupCoverImages(supabase, [art.cover_image]);
  }

  await logGovernanceAction("delete", "article", id);
  revalidatePath("/admin/articles");
  revalidatePath("/admin");
  invalidateArticleCaches(art?.slug || null);
  return { success: true };
}

export async function bulkDeleteArticles(ids: string[]) {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) throw new Error("Unauthorized action.");

  const safeIds = filterUuids(ids).slice(0, 100);
  if (safeIds.length === 0) return { success: true };

  const supabase = await createClient();
  const { data: arts } = await supabase.from("articles").select("cover_image").in("id", safeIds);

  const { error } = await supabase.from("articles").delete().in("id", safeIds);
  if (error) throw new Error(error.message);

  if (arts && arts.length > 0) {
    await cleanupCoverImages(supabase, arts.map((a) => a.cover_image));
  }

  await logGovernanceAction("bulk_delete", "article", null, { deleted_count: safeIds.length });
  revalidatePath("/admin/articles");
  revalidatePath("/admin");
  invalidateArticleCaches();
  return { success: true };
}

export async function bulkUpdateArticleStatus(ids: string[], status: ArticleStatus | string) {
  const isAuthorized = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isAuthorized) throw new Error("Unauthorized action.");
  if (!ALLOWED_STATUS_VALUES.has(status)) throw new Error("Invalid status value.");

  const safeIds = filterUuids(ids).slice(0, 100);
  if (safeIds.length === 0) return { success: true };

  for (const id of safeIds) {
    await updateArticleStatus(id, status);
  }

  await logGovernanceAction("bulk_status_update", "article", null, { updated_count: safeIds.length, new_status: status });
  revalidatePath("/admin/articles");
  revalidatePath("/admin");
  invalidateArticleCaches();
  return { success: true };
}

export async function duplicateArticle(id: string) {
  if (!isUuid(id)) throw new Error("Invalid article ID.");
  const isAuthorized = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isAuthorized) throw new Error("Unauthorized action.");

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData?.user) throw new Error("Unauthorized.");

  const { data: original, error: fetchError } = await supabase
    .from("articles")
    .select("title, english_title, slug, summary, content, category_id, cover_image, read_time, language_code, meta_title, meta_description, meta_keywords")
    .eq("id", id)
    .single();

  if (fetchError || !original) throw new Error("Article not found");

  const copySuffix = crypto.randomUUID().slice(0, 8);
  const copyData = {
    ...original,
    title: `${original.title} (Copy)`,
    slug: `${original.slug}-copy-${copySuffix}`,
    status: ArticleStatus.Draft,
    author_id: authData.user.id,
    featured: false,
    is_editor_pick: false,
    editor_pick_order: 0,
    views: 0,
    likes: 0,
  };

  const { data: newArticle, error: insertError } = await supabase
    .from("articles")
    .insert([copyData])
    .select("id")
    .single();

  if (insertError) throw new Error(insertError.message);

  await logGovernanceAction("create", "article", newArticle.id, { notes: `Duplicated from ${id}` });
  revalidatePath("/admin/articles");
  revalidatePath("/admin");
  return { success: true, id: newArticle.id };
}

export async function updateArticleStatus(id: string, status: ArticleStatus | string) {
  if (!isUuid(id)) throw new Error("Invalid article ID.");
  if (!ALLOWED_STATUS_VALUES.has(status)) throw new Error("Invalid status value.");

  const isAuthorized = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isAuthorized) throw new Error("Unauthorized action.");

  const supabase = await createClient();
  const { data: currentArticle } = await supabase.from("articles").select("status, title, slug, author_id").eq("id", id).single();
  if (!currentArticle) throw new Error("Article not found.");

  const currentStatus = currentArticle.status || ArticleStatus.Draft;
  if (currentStatus === status) return { success: true };

  const isFounder = await hasAnyRole(["founder"]);
  const isAdminOrFounder = await hasAnyRole(["founder", "admin"]);
  const isEditorial = await hasAnyRole(["founder", "admin", "editor"]);
  const { data: authUserWrap } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  const actorId = authUserWrap?.user?.id || null;

  if (status === ArticleStatus.Archived && !isAdminOrFounder) {
    throw new Error("केवल प्रशासक (Admin) या संस्थापक (Founder) ही लेख को संग्रहीत या वापस ले सकते हैं।");
  }
  if (status === ArticleStatus.Published && !isEditorial) {
    throw new Error("लेख प्रकाशित करने की अनुमति केवल संपादक, प्रशासक या संस्थापक को है।");
  }

  // Never allow publishing another member's unsubmitted private Draft
  if (
    status === ArticleStatus.Published &&
    currentStatus === ArticleStatus.Draft &&
    currentArticle.author_id &&
    currentArticle.author_id !== actorId
  ) {
    throw new Error("किसी अन्य सदस्य के अप्रस्तुत निजी मसौदे को प्रकाशित नहीं किया जा सकता।");
  }

  if (!isFounder) {
    const allowedTransitions: Record<string, string[]> = {
      [ArticleStatus.Draft]: isEditorial
        ? [ArticleStatus.Submitted, ArticleStatus.UnderReview, ArticleStatus.Published]
        : [ArticleStatus.Submitted, ArticleStatus.UnderReview],
      [ArticleStatus.Submitted]: [ArticleStatus.UnderReview, ArticleStatus.RevisionRequested, ArticleStatus.Approved, ArticleStatus.Published, ArticleStatus.Draft, ArticleStatus.Rejected],
      [ArticleStatus.UnderReview]: [ArticleStatus.RevisionRequested, ArticleStatus.Approved, ArticleStatus.Published, ArticleStatus.Draft, ArticleStatus.Rejected],
      [ArticleStatus.RevisionRequested]: [ArticleStatus.Submitted, ArticleStatus.Draft],
      [ArticleStatus.Approved]: [ArticleStatus.Scheduled, ArticleStatus.Published, ArticleStatus.Draft],
      [ArticleStatus.Scheduled]: [ArticleStatus.Published, ArticleStatus.Draft],
      [ArticleStatus.Published]: isAdminOrFounder ? [ArticleStatus.Archived, ArticleStatus.Draft] : [],
      [ArticleStatus.Archived]: isAdminOrFounder ? [ArticleStatus.Published, ArticleStatus.Draft] : [],
      [ArticleStatus.Rejected]: [ArticleStatus.Draft],
    };

    const allowed = allowedTransitions[currentStatus] || [];
    if (!allowed.includes(status)) {
      await logGovernanceAction("workflow_violation", "article", id, {
        current_status: currentStatus,
        attempted_status: status,
        actor_id: actorId,
      });
      throw new Error(`Invalid workflow transition from ${currentStatus} to ${status}`);
    }
  }

  const updatePayload: Record<string, unknown> = {
    status,
    updated_at: new Date().toISOString(),
  };
  if (status !== ArticleStatus.Published) {
    updatePayload.is_editor_pick = false;
    updatePayload.editor_pick_order = 0;
  }
  const { error } = await supabase
    .from("articles")
    .update(updatePayload)
    .eq("id", id);

  if (error) throw new Error(error.message);

  await logGovernanceAction("status_change", "article", id, { old_status: currentStatus, new_status: status });

  const articleTitle = currentArticle.title ?? id;
  switch (status) {
    case ArticleStatus.Published:
      if (currentStatus !== ArticleStatus.Published) {
        notifyArticlePublished(id, articleTitle).catch(() => {});
        // Non-blocking, rule-gated Web Push enqueue (never interrupts publishing)
        (async () => {
          try {
            const rule = await checkNotificationRule("article_published");
            if (!rule.enabled || !rule.pushEnabled) return;
            await enqueueNotificationJob({
              eventKey: "article.published",
              dedupKey: `article_push_${id}`,
              category: rule.category || "articles",
              payload: {
                title: "युवाक्षर | नया लेख",
                body: articleTitle,
                url: currentArticle.slug ? `/articles/${currentArticle.slug}` : "/",
                priority: "normal",
              },
              targetFilter: {
                audience: "all_eligible",
                inApp: false,
                push: true,
              },
            });
            await processNotificationQueue(5);
          } catch {
            // Never interrupt article publishing
          }
        })();
      }
      break;
    case ArticleStatus.Submitted:
      notifyArticleSubmitted(id, articleTitle).catch(() => {});
      break;
    case ArticleStatus.UnderReview:
      notifyArticleSentForReview(id, articleTitle).catch(() => {});
      break;
    case ArticleStatus.Rejected:
      notifyArticleRejected(id, articleTitle).catch(() => {});
      break;
    case ArticleStatus.RevisionRequested:
      notifyRevisionRequested(id, articleTitle).catch(() => {});
      break;
    case ArticleStatus.Archived:
      notifyArticleArchived(id, articleTitle).catch(() => {});
      break;
    case ArticleStatus.Draft:
      if (currentStatus === ArticleStatus.Published) {
        notifyArticleUnpublished(id, articleTitle).catch(() => {});
      }
      break;
    default:
      break;
  }

  revalidatePath("/admin/articles");
  revalidatePath("/admin");
  revalidatePath(`/admin/articles/${id}`);
  invalidateArticleCaches(currentArticle.slug || null);
  return { success: true };
}

export async function getRelatedArticlesForInfiniteScroll(
  excludeIds: string[],
  categoryId?: string,
  limit: number = 2
): Promise<Article[]> {
  try {
    const safeExcludes = filterUuids(excludeIds).slice(0, 100);
    const safeLimit = Math.min(24, Math.max(1, Math.floor(Number(limit) || 2)));
    const supabase = await createClient();

    if (categoryId && isUuid(categoryId)) {
      let catQuery = supabase
        .from("articles")
        .select(ARTICLE_LIST_SELECT)
        .eq("status", ArticleStatus.Published)
        .eq("category_id", categoryId)
        .order("created_at", { ascending: false })
        .limit(safeLimit);

      if (safeExcludes.length > 0) {
        catQuery = catQuery.not("id", "in", `(${safeExcludes.join(",")})`);
      }

      const { data: catData, error: catError } = await catQuery;
      if (!catError && catData && catData.length > 0) {
        const results = [...catData];
        if (results.length < safeLimit) {
          const newExcludes = filterUuids([...safeExcludes, ...results.map((r) => r.id)]);
          let fallbackQuery = supabase
            .from("articles")
            .select(ARTICLE_LIST_SELECT)
            .eq("status", ArticleStatus.Published)
            .order("created_at", { ascending: false })
            .limit(safeLimit - results.length);
          if (newExcludes.length > 0) {
            fallbackQuery = fallbackQuery.not("id", "in", `(${newExcludes.join(",")})`);
          }
          const { data: fallbackData } = await fallbackQuery;
          if (fallbackData) results.push(...fallbackData);
        }
        return (results as Record<string, any>[]).map(mapDbArticleRow);
      }
    }

    let query = supabase
      .from("articles")
      .select(ARTICLE_LIST_SELECT)
      .eq("status", ArticleStatus.Published)
      .order("created_at", { ascending: false })
      .limit(safeLimit);

    if (safeExcludes.length > 0) {
      query = query.not("id", "in", `(${safeExcludes.join(",")})`);
    }

    const { data, error } = await query;
    if (error || !data) return [];
    return (data as Record<string, any>[]).map(mapDbArticleRow);
  } catch {
    return [];
  }
}

export async function getAuthorsForSelect() {
  try {
    const isAuthorized = await hasAnyRole(["founder", "admin", "editor"]);
    if (!isAuthorized) return [];

    const supabase = await createClient();
    // Fix live schema bug: profiles table has `name`, NOT `display_name`
    const { data, error } = await supabase
      .from("profiles")
      .select("id, name, username")
      .order("name", { ascending: true })
      .limit(200);

    if (error) {
      console.error("Error fetching authors for select:", error.code || error.message);
      return [];
    }
    return (data || []).map((row) => ({ ...row, display_name: row.name }));
  } catch {
    return [];
  }
}

export async function toggleEditorialPick(id: string, is_editor_pick: boolean, order?: number) {
  if (!isUuid(id)) throw new Error("Invalid article ID.");
  const isAuthorized = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isAuthorized) throw new Error("Unauthorized action.");

  const supabase = await createClient();
  const nextFlag = Boolean(is_editor_pick);

  const { data: target, error: targetErr } = await supabase
    .from("articles")
    .select("id, status, is_editor_pick, editor_pick_order, created_at")
    .eq("id", id)
    .maybeSingle();

  if (targetErr) throw new Error(targetErr.message);
  if (!target) throw new Error("लेख नहीं मिला।");

  let updateData: Record<string, unknown>;

  if (nextFlag) {
    const { data: currentRows, error: currentErr } = await supabase
      .from("articles")
      .select("id, status, is_editor_pick, editor_pick_order, created_at")
      .eq("is_editor_pick", true)
      .order("editor_pick_order", { ascending: true })
      .order("created_at", { ascending: false });

    if (currentErr) throw new Error(currentErr.message);

    if (target.is_editor_pick) {
      if (target.status !== ArticleStatus.Published) {
        throw new Error(EDITORIAL_PICK_UNPUBLISHED_MESSAGE_HI);
      }
      updateData = {
        is_editor_pick: true,
        updated_at: new Date().toISOString(),
        ...(typeof order === "number" && Number.isFinite(order)
          ? { editor_pick_order: Math.max(0, Math.floor(order)) }
          : {}),
      };
    } else {
      const validation = validateEditorialPickAddition({
        currentPicks: currentRows || [],
        candidate: target,
        max: MAX_EDITORIAL_PICKS,
      });
      if (!validation.ok) {
        throw new Error(validation.error);
      }
      updateData = {
        is_editor_pick: true,
        editor_pick_order:
          typeof order === "number" && Number.isFinite(order)
            ? Math.max(0, Math.floor(order))
            : validation.nextOrder,
        updated_at: new Date().toISOString(),
      };
    }
  } else {
    updateData = {
      is_editor_pick: false,
      editor_pick_order: 0,
      updated_at: new Date().toISOString(),
    };
  }

  const { data, error } = await supabase
    .from("articles")
    .update(updateData)
    .eq("id", id)
    .select("id, is_editor_pick, editor_pick_order");

  if (error) throw new Error(error.message);
  if (!data || data.length === 0) {
    throw new Error("संपादकीय चयन अपडेट नहीं हो सका (अनुमति या रिकॉर्ड उपलब्ध नहीं)।");
  }

  await logGovernanceAction("editorial_pick_toggle", "article", id, {
    is_editor_pick: nextFlag,
    editor_pick_order: data[0].editor_pick_order,
  });
  revalidatePath("/admin/articles");
  revalidatePath("/admin/articles/editorial-picks");
  revalidatePath("/admin");
  invalidateArticleCaches();
  return { success: true, data };
}

export async function bulkUpdateEditorialPicks(ids: string[], is_editor_pick: boolean) {
  const isAuthorized = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isAuthorized) throw new Error("Unauthorized action.");

  const safeIds = Array.from(new Set(filterUuids(ids))).slice(0, 100);
  if (safeIds.length === 0) return { success: true, data: [] };

  const supabase = await createClient();
  const nextFlag = Boolean(is_editor_pick);

  if (nextFlag) {
    const [{ data: currentRows, error: currentErr }, { data: candidateRows, error: candidateErr }] =
      await Promise.all([
        supabase
          .from("articles")
          .select("id, status, is_editor_pick, editor_pick_order, created_at")
          .eq("is_editor_pick", true)
          .order("editor_pick_order", { ascending: true })
          .order("created_at", { ascending: false }),
        supabase
          .from("articles")
          .select("id, status, is_editor_pick, editor_pick_order, created_at")
          .in("id", safeIds),
      ]);

    if (currentErr) throw new Error(currentErr.message);
    if (candidateErr) throw new Error(candidateErr.message);

    const eligibleCurrent = normalizeEditorialPickList(currentRows || [], Number.MAX_SAFE_INTEGER);
    const currentIdSet = new Set(eligibleCurrent.map((r) => r.id));
    const candidates = candidateRows || [];

    const hasUnpublished = candidates.some((c) => c.status !== ArticleStatus.Published);
    if (hasUnpublished) {
      throw new Error(EDITORIAL_PICK_UNPUBLISHED_MESSAGE_HI);
    }

    const toAdd = candidates.filter((c) => !currentIdSet.has(c.id));
    if (eligibleCurrent.length + toAdd.length > MAX_EDITORIAL_PICKS) {
      throw new Error(EDITORIAL_PICK_LIMIT_MESSAGE_HI);
    }

    let nextOrder = eligibleCurrent.reduce((acc, p) => {
      const o = Number(p.editor_pick_order);
      return Number.isFinite(o) && o > acc ? Math.floor(o) : acc;
    }, -1) + 1;

    const nowIso = new Date().toISOString();
    const updatedRows: { id: string; is_editor_pick: boolean; editor_pick_order: number }[] = [];
    for (const candidate of toAdd) {
      const { data, error } = await supabase
        .from("articles")
        .update({
          is_editor_pick: true,
          editor_pick_order: nextOrder++,
          updated_at: nowIso,
        })
        .eq("id", candidate.id)
        .select("id, is_editor_pick, editor_pick_order");
      if (error) throw new Error(error.message);
      if (data && data[0]) updatedRows.push(data[0]);
    }

    await logGovernanceAction("editorial_pick_bulk", "article", null, {
      count: updatedRows.length,
      is_editor_pick: true,
    });
    revalidatePath("/admin/articles");
    revalidatePath("/admin/articles/editorial-picks");
    revalidatePath("/admin");
    invalidateArticleCaches();
    return { success: true, data: updatedRows };
  }

  const { data, error } = await supabase
    .from("articles")
    .update({
      is_editor_pick: false,
      editor_pick_order: 0,
      updated_at: new Date().toISOString(),
    })
    .in("id", safeIds)
    .select("id, is_editor_pick, editor_pick_order");

  if (error) throw new Error(error.message);

  await logGovernanceAction("editorial_pick_bulk", "article", null, {
    count: (data || []).length,
    is_editor_pick: false,
  });
  revalidatePath("/admin/articles");
  revalidatePath("/admin/articles/editorial-picks");
  revalidatePath("/admin");
  invalidateArticleCaches();
  return { success: true, data };
}

export async function updateEditorialPickOrders(items: { id: string; editor_pick_order: number }[]) {
  const isAuthorized = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isAuthorized) throw new Error("Unauthorized action.");

  if (!Array.isArray(items) || items.length === 0 || items.length > MAX_EDITORIAL_PICKS * 2) {
    return { success: true };
  }

  const supabase = await createClient();
  const sortedValid = items
    .filter((item) => isUuid(item.id) && Number.isFinite(Number(item.editor_pick_order)))
    .sort((a, b) => Number(a.editor_pick_order) - Number(b.editor_pick_order));

  const sequentialItems = buildSequentialPickOrders(sortedValid.map((i) => i.id));
  const nowIso = new Date().toISOString();

  await Promise.all(
    sequentialItems.map(async (item) => {
      const { data, error } = await supabase
        .from("articles")
        .update({ editor_pick_order: item.editor_pick_order, updated_at: nowIso })
        .eq("id", item.id)
        .eq("is_editor_pick", true)
        .select("id");
      if (error) throw new Error(error.message);
      if (!data || data.length === 0) {
        throw new Error("क्रम सहेजा नहीं जा सका (चयनित लेख उपलब्ध नहीं)।");
      }
    })
  );

  await logGovernanceAction("editorial_pick_reorder", "article", null, { count: sequentialItems.length });
  revalidatePath("/admin/articles");
  revalidatePath("/admin/articles/editorial-picks");
  revalidatePath("/admin");
  invalidateArticleCaches();
  return { success: true };
}

/**
 * Fetches Published editorial picks using RLS-scoped server client (no draft leak).
 * Defaults to MAX_EDITORIAL_PICKS (8); CMS management passes a higher limit to detect stale extras.
 */
export async function getEditorialPicks(limit = MAX_EDITORIAL_PICKS) {
  try {
    const safeLimit = Math.min(50, Math.max(1, Math.floor(Number(limit) || MAX_EDITORIAL_PICKS)));
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("articles")
      .select(ARTICLE_LIST_SELECT)
      .eq("is_editor_pick", true)
      .eq("status", ArticleStatus.Published)
      .order("editor_pick_order", { ascending: true })
      .order("created_at", { ascending: false })
      .limit(safeLimit);

    if (error || !data) return [];
    const mapped = (data as Record<string, any>[]).map(mapDbArticleRow);
    return normalizeEditorialPickList(mapped, safeLimit);
  } catch {
    return [];
  }
}
