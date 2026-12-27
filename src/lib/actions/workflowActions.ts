"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { hasAnyRole } from "@/lib/rbacService";
import { isUuid, sanitizePostgrestSearch } from "@/lib/security/safe";
import { invalidateArticleCaches } from "@/lib/cache/revalidatePublic";
import { ArticleStatus } from "@/types/content";
import { logGovernanceAction } from "./governanceAuditActions";

const VALID_STATUSES = new Set<string>(Object.values(ArticleStatus));

const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  [ArticleStatus.Draft]: [ArticleStatus.Submitted, ArticleStatus.UnderReview, ArticleStatus.Published],
  [ArticleStatus.Submitted]: [ArticleStatus.UnderReview, ArticleStatus.RevisionRequested, ArticleStatus.Approved, ArticleStatus.Published, ArticleStatus.Draft, ArticleStatus.Rejected],
  [ArticleStatus.UnderReview]: [ArticleStatus.RevisionRequested, ArticleStatus.Approved, ArticleStatus.Published, ArticleStatus.Draft, ArticleStatus.Rejected],
  [ArticleStatus.RevisionRequested]: [ArticleStatus.Submitted, ArticleStatus.Draft],
  [ArticleStatus.Approved]: [ArticleStatus.Scheduled, ArticleStatus.Published, ArticleStatus.Draft],
  [ArticleStatus.Scheduled]: [ArticleStatus.Published, ArticleStatus.Draft],
  [ArticleStatus.Published]: [ArticleStatus.Archived, ArticleStatus.Draft],
  [ArticleStatus.Archived]: [ArticleStatus.Published, ArticleStatus.Draft],
  [ArticleStatus.Rejected]: [ArticleStatus.Draft],
};

export interface EditorialDeskArticle {
  id: string;
  title: string;
  english_title: string | null;
  slug: string | null;
  status: ArticleStatus;
  category_id: string | null;
  category_name: string;
  author_id: string | null;
  author_name: string;
  scheduled_for: string | null;
  cover_image: string | null;
  featured: boolean;
  is_editor_pick: boolean;
  views: number;
  created_at: string;
  updated_at: string;
}

export interface EditorialDeskCategory {
  id: string;
  name: string;
}

export interface EditorialDeskAuthor {
  id: string;
  name: string;
  role: string;
}

export async function getEditorialDeskData(filters?: {
  search?: string;
  status?: string;
  categoryId?: string;
  authorId?: string;
  limit?: number;
}): Promise<{
  articles: EditorialDeskArticle[];
  categories: EditorialDeskCategory[];
  authors: EditorialDeskAuthor[];
  canPublishDirect: boolean;
  canDelete: boolean;
}> {
  const isStaff = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isStaff) {
    throw new Error("Unauthorized");
  }
  const canPublishDirect = await hasAnyRole(["founder", "admin"]);

  const safeLimit = Math.min(300, Math.max(20, Math.floor(Number(filters?.limit) || 180)));
  let query = supabaseAdmin
    .from("articles")
    .select(
      "id, title, english_title, slug, status, category_id, author_id, scheduled_for, cover_image, featured, is_editor_pick, views, created_at, updated_at, categories(id, name), profiles!articles_author_id_fkey(id, name, username)"
    )
    .order("updated_at", { ascending: false })
    .limit(safeLimit);

  if (filters?.status && filters.status !== "all" && VALID_STATUSES.has(filters.status)) {
    query = query.eq("status", filters.status);
  }
  if (filters?.categoryId && isUuid(filters.categoryId)) {
    query = query.eq("category_id", filters.categoryId);
  }
  if (filters?.authorId && isUuid(filters.authorId)) {
    query = query.eq("author_id", filters.authorId);
  }
  const q = sanitizePostgrestSearch(filters?.search, 80);
  if (q) {
    const term = `%${q}%`;
    query = query.or(`title.ilike.${term},english_title.ilike.${term},slug.ilike.${term}`);
  }

  const [articlesRes, categoriesRes, authorsRes] = await Promise.all([
    query,
    supabaseAdmin.from("categories").select("id, name").order("name", { ascending: true }),
    supabaseAdmin
      .from("profiles")
      .select("id, name, username, role")
      .eq("status", "active")
      .order("name", { ascending: true })
      .limit(200),
  ]);

  if (articlesRes.error) {
    throw new Error(articlesRes.error.message);
  }

  const articles: EditorialDeskArticle[] = (articlesRes.data || []).map((row: Record<string, unknown>) => {
    const cat = Array.isArray(row.categories) ? row.categories[0] : row.categories;
    const prof = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    return {
      id: String(row.id),
      title: String(row.title || row.english_title || "Untitled"),
      english_title: row.english_title ? String(row.english_title) : null,
      slug: row.slug ? String(row.slug) : null,
      status: (row.status as ArticleStatus) || ArticleStatus.Draft,
      category_id: row.category_id ? String(row.category_id) : null,
      category_name:
        cat && typeof cat === "object" && "name" in cat
          ? String((cat as { name?: string }).name || "—")
          : "—",
      author_id: row.author_id ? String(row.author_id) : null,
      author_name:
        prof && typeof prof === "object" && "name" in prof
          ? String((prof as { name?: string; username?: string }).name || (prof as { username?: string }).username || "—")
          : "—",
      scheduled_for: row.scheduled_for ? String(row.scheduled_for) : null,
      cover_image: row.cover_image ? String(row.cover_image) : null,
      featured: Boolean(row.featured),
      is_editor_pick: Boolean(row.is_editor_pick),
      views: Number(row.views || 0),
      created_at: String(row.created_at || ""),
      updated_at: String(row.updated_at || row.created_at || ""),
    };
  });

  return {
    articles,
    categories: (categoriesRes.data || []).map((c) => ({ id: String(c.id), name: String(c.name || "") })),
    authors: (authorsRes.data || []).map((u) => ({
      id: String(u.id),
      name: String(u.name || u.username || "User"),
      role: String(u.role || "Member"),
    })),
    canPublishDirect,
    canDelete: canPublishDirect,
  };
}

export async function moveArticleStatus(
  article_id: string,
  new_status: string,
  options?: { expectedUpdatedAt?: string; notes?: string }
): Promise<{ success: true; updated_at: string } | { success: false; error: string; conflict?: boolean }> {
  if (!isUuid(article_id)) return { success: false, error: "Invalid article ID" };
  if (!VALID_STATUSES.has(new_status)) return { success: false, error: "Invalid target status" };

  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth
    .getUser()
    .catch(() => ({ data: { user: null }, error: { message: "Auth network error" } }));
  if (authError || !authData?.user) return { success: false, error: "Unauthorized" };

  const isStaff = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isStaff) return { success: false, error: "Forbidden: Cannot move article" };

  const isFounderOrAdmin = await hasAnyRole(["founder", "admin"]);
  const isFounder = await hasAnyRole(["founder"]);

  const { data: article, error: fetchError } = await supabase
    .from("articles")
    .select("status, title, updated_at, slug, author_id")
    .eq("id", article_id)
    .single();

  if (fetchError || !article) return { success: false, error: "Article not found" };

  if (
    options?.expectedUpdatedAt &&
    article.updated_at &&
    Date.parse(article.updated_at) !== Date.parse(options.expectedUpdatedAt)
  ) {
    return {
      success: false,
      conflict: true,
      error: "Article was modified by another user. Please refresh.",
    };
  }

  const old_status = article.status || ArticleStatus.Draft;

  // Exact parity with articleActions.ts & articleWorkflowActions.ts:
  // - Only Founder/Admin may Archive or move articles out of Published/Archived
  if (
    (new_status === ArticleStatus.Archived ||
      old_status === ArticleStatus.Published ||
      old_status === ArticleStatus.Archived) &&
    !isFounderOrAdmin
  ) {
    return {
      success: false,
      error: "Forbidden: Only Admin or Founder can archive or unpublish articles",
    };
  }

  // - Never allow publishing another member's unsubmitted private Draft
  if (
    new_status === ArticleStatus.Published &&
    old_status === ArticleStatus.Draft &&
    article.author_id &&
    article.author_id !== authData.user.id
  ) {
    return {
      success: false,
      error: "Forbidden: Cannot publish another member's unsubmitted private draft",
    };
  }

  if (!isFounder) {
    const allowed = ALLOWED_TRANSITIONS[old_status] || [];
    if (!allowed.includes(new_status)) {
      return { success: false, error: `Invalid transition from ${old_status} to ${new_status}` };
    }
  }

  const nowIso = new Date().toISOString();
  const { error: updateError } = await supabase
    .from("articles")
    .update({ status: new_status, updated_at: nowIso })
    .eq("id", article_id);

  if (updateError) {
    return { success: false, error: updateError.message };
  }

  const cleanNotes = typeof options?.notes === "string" ? options.notes.trim().slice(0, 500) : null;

  await Promise.all([
    supabaseAdmin.from("workflow_history").insert({
      article_id,
      old_status,
      new_status,
      actor_id: authData.user.id,
      notes: cleanNotes,
    }),
    logGovernanceAction("WORKFLOW_TRANSITION", "articles", article_id, {
      title: article.title,
      transition: `${old_status} -> ${new_status}`,
    }),
  ]);

  revalidatePath("/admin/articles");
  revalidatePath("/admin/editorial");
  revalidatePath("/admin/editorial/calendar");
  invalidateArticleCaches(article.slug);
  return { success: true, updated_at: nowIso };
}

/**
 * Authorized rescheduling (Admin/Founder only). Stores UTC ISO timestamp cleanly.
 */
export async function rescheduleArticle(
  articleId: string,
  scheduledForUtcIso: string | null
): Promise<{ success: true; updated_at: string } | { success: false; error: string }> {
  if (!isUuid(articleId)) return { success: false, error: "Invalid article ID" };

  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) {
    return { success: false, error: "Only Admin or Founder can reschedule articles" };
  }

  let normalizedIso: string | null = null;
  if (scheduledForUtcIso) {
    const parsed = new Date(scheduledForUtcIso);
    if (Number.isNaN(parsed.getTime())) {
      return { success: false, error: "Invalid date/time" };
    }
    normalizedIso = parsed.toISOString();
  }

  const supabase = await createClient();
  const { data: existing, error: fetchErr } = await supabase
    .from("articles")
    .select("id, title, status, scheduled_for, slug")
    .eq("id", articleId)
    .single();
  if (fetchErr || !existing) return { success: false, error: "Article not found" };

  const nowIso = new Date().toISOString();
  const { error: updateErr } = await supabase
    .from("articles")
    .update({ scheduled_for: normalizedIso, updated_at: nowIso })
    .eq("id", articleId);

  if (updateErr) return { success: false, error: updateErr.message };

  await logGovernanceAction("ARTICLE_RESCHEDULED", "articles", articleId, {
    title: existing.title,
    previous_scheduled_for: existing.scheduled_for,
    new_scheduled_for: normalizedIso,
  });

  revalidatePath("/admin/editorial");
  revalidatePath("/admin/editorial/calendar");
  revalidatePath("/admin/articles");
  return { success: true, updated_at: nowIso };
}
