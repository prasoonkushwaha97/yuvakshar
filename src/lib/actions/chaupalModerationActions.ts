"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getCurrentUser, hasAnyRole } from "@/lib/rbacService";
import { isUuid } from "@/lib/security/safe";
import { logGovernanceAction } from "./governanceAuditActions";

export interface ChaupalModerationOverview {
  reports: Array<{
    id: string;
    content_type: string;
    content_id: string;
    reason: string;
    status: string;
    created_at: string;
    preview: string;
  }>;
  posts: Array<{
    id: string;
    content: string;
    author_name: string;
    is_hidden: boolean;
    is_pinned: boolean;
    is_locked: boolean;
    is_draft: boolean;
    created_at: string;
  }>;
  comments: Array<{
    id: string;
    post_id: string;
    content: string;
    author_name: string;
    created_at: string;
  }>;
  history: Array<{
    id: string;
    content_type: string;
    content_id: string;
    action_taken: string;
    moderator_name: string;
    notes: string;
    resolved_at: string;
  }>;
  groups: Array<{
    id: string;
    name: string;
    description: string;
    is_private: boolean;
    created_at: string;
  }>;
}

export async function getChaupalModerationOverview(): Promise<ChaupalModerationOverview> {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) throw new Error("Unauthorized");

  const [reportsRes, postsRes, commentsRes, historyRes, groupsRes] = await Promise.all([
    supabaseAdmin
      .from("moderation_reports")
      .select("id, content_type, content_id, reason, status, created_at")
      .order("created_at", { ascending: false })
      .limit(100),
    supabaseAdmin
      .from("chaupal_posts")
      .select("id, author_id, content, is_hidden, is_pinned, is_locked, is_draft, created_at")
      .order("created_at", { ascending: false })
      .limit(60),
    supabaseAdmin
      .from("chaupal_post_comments")
      .select("id, post_id, author_id, content, created_at")
      .order("created_at", { ascending: false })
      .limit(60),
    supabaseAdmin
      .from("moderation_actions")
      .select("id, content_type, content_id, action_taken, moderator_id, notes, resolved_at")
      .order("resolved_at", { ascending: false })
      .limit(80),
    supabaseAdmin
      .from("chaupal_groups")
      .select("id, name, description, is_private, created_at")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  const userIds = new Set<string>();
  for (const p of postsRes.data || []) if (p.author_id) userIds.add(p.author_id);
  for (const c of commentsRes.data || []) if (c.author_id) userIds.add(c.author_id);
  for (const h of historyRes.data || []) if (h.moderator_id) userIds.add(h.moderator_id);

  const namesMap = new Map<string, string>();
  if (userIds.size > 0) {
    const { data: profs } = await supabaseAdmin
      .from("profiles")
      .select("id, name, username")
      .in("id", Array.from(userIds));
    for (const pr of profs || []) {
      namesMap.set(pr.id, pr.name || pr.username || "Member");
    }
  }

  const postContentMap = new Map<string, string>();
  for (const p of postsRes.data || []) {
    postContentMap.set(p.id, String(p.content || "").slice(0, 180));
  }
  const commentContentMap = new Map<string, string>();
  for (const c of commentsRes.data || []) {
    commentContentMap.set(c.id, String(c.content || "").slice(0, 180));
  }

  return {
    reports: (reportsRes.data || []).map((r) => ({
      id: String(r.id),
      content_type: String(r.content_type || "post"),
      content_id: String(r.content_id || ""),
      reason: String(r.reason || ""),
      status: String(r.status || "pending"),
      created_at: String(r.created_at || ""),
      preview:
        postContentMap.get(String(r.content_id)) ||
        commentContentMap.get(String(r.content_id)) ||
        "",
    })),
    posts: (postsRes.data || []).map((p) => ({
      id: String(p.id),
      content: String(p.content || ""),
      author_name: p.author_id ? namesMap.get(p.author_id) || "Member" : "Member",
      is_hidden: Boolean(p.is_hidden),
      is_pinned: Boolean(p.is_pinned),
      is_locked: Boolean(p.is_locked),
      is_draft: Boolean(p.is_draft),
      created_at: String(p.created_at || ""),
    })),
    comments: (commentsRes.data || []).map((c) => ({
      id: String(c.id),
      post_id: String(c.post_id || ""),
      content: String(c.content || ""),
      author_name: c.author_id ? namesMap.get(c.author_id) || "Member" : "Member",
      created_at: String(c.created_at || ""),
    })),
    history: (historyRes.data || []).map((h) => ({
      id: String(h.id),
      content_type: String(h.content_type || ""),
      content_id: String(h.content_id || ""),
      action_taken: String(h.action_taken || ""),
      moderator_name: h.moderator_id ? namesMap.get(h.moderator_id) || "Moderator" : "System",
      notes: String(h.notes || ""),
      resolved_at: String(h.resolved_at || ""),
    })),
    groups: (groupsRes.data || []).map((g) => ({
      id: String(g.id),
      name: String(g.name || ""),
      description: String(g.description || ""),
      is_private: Boolean(g.is_private),
      created_at: String(g.created_at || ""),
    })),
  };
}

export async function toggleChaupalPostModeration(
  postId: string,
  field: "is_hidden" | "is_pinned" | "is_locked",
  value: boolean,
  notes: string
): Promise<{ success: boolean; error?: string }> {
  if (!isUuid(postId)) return { success: false, error: "Invalid post ID" };
  const user = await getCurrentUser();
  if (!user) return { success: false, error: "Unauthorized" };
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) return { success: false, error: "Forbidden" };

  const cleanNotes = String(notes || "").trim().slice(0, 500);
  const { error } = await supabaseAdmin
    .from("chaupal_posts")
    .update({ [field]: Boolean(value), updated_at: new Date().toISOString() })
    .eq("id", postId);
  if (error) return { success: false, error: error.message };

  const actionLabel =
    field === "is_hidden"
      ? value
        ? "hide_post"
        : "restore_post"
      : field === "is_pinned"
        ? value
          ? "pin_post"
          : "unpin_post"
        : value
          ? "lock_post"
          : "unlock_post";

  await Promise.all([
    supabaseAdmin.from("moderation_actions").insert({
      content_type: "post",
      content_id: postId,
      action_taken: actionLabel,
      moderator_id: user.id,
      notes: cleanNotes || actionLabel,
    }),
    logGovernanceAction("CHAUPAL_MODERATION", "chaupal_posts", postId, {
      action: actionLabel,
      notes: cleanNotes,
    }),
  ]);

  revalidatePath("/admin/community");
  return { success: true };
}
