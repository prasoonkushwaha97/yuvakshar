"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { hasAnyRole } from "@/lib/rbacService";
import { isUuid } from "@/lib/security/safe";
import { ArticleStatus } from "@/types/content";
import { updateArticleStatus as canonicalUpdateArticleStatus } from "./articleActions";

const ALLOWED_STATUS_VALUES = new Set<string>(Object.values(ArticleStatus));

export async function getAdminEditorialQueue(statusFilter?: string) {
  const isAuthorized = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isAuthorized) {
    return { data: [], error: "Unauthorized" };
  }

  const supabase = await createClient();

  let query = supabase
    .from("articles")
    .select(
      "id, title, english_title, slug, summary, cover_image, status, featured, is_editor_pick, editor_pick_order, views, likes, category_id, author_id, scheduled_for, created_at, updated_at, authorProfile:profiles!articles_author_id_fkey(id, name, username, avatar_url)"
    )
    .order("created_at", { ascending: false })
    .limit(200);

  if (statusFilter && statusFilter.toLowerCase() !== "all") {
    const matched = Array.from(ALLOWED_STATUS_VALUES).find(
      (s) => s.toLowerCase() === statusFilter.trim().toLowerCase()
    );
    if (!matched) {
      return { data: [], error: "Invalid status filter" };
    }
    query = query.eq("status", matched);
  }

  const { data, error } = await query;

  if (error) {
    console.error("Failed to fetch editorial queue:", error.code || error.message);
    return { data: [], error: error.message };
  }

  return { data: data || [], error: null };
}

export async function updateArticleStatus(articleId: string, newStatus: string) {
  if (!isUuid(articleId)) {
    return { error: "Invalid article ID" };
  }
  const isAuthorized = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isAuthorized) {
    return { error: "Unauthorized" };
  }
  try {
    await canonicalUpdateArticleStatus(articleId, newStatus);
    revalidatePath("/admin/articles");
    return { success: true };
  } catch (err: unknown) {
    return { error: err instanceof Error ? err.message : "Failed to update article status" };
  }
}
