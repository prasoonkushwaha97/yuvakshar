"use server";

import { createClient } from "@/utils/supabase/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getCurrentUser, getCurrentUserRoles, hasAnyRole } from "@/lib/rbacService";
import { sanitizePostgrestSearch, safeUrl } from "@/lib/security/safe";

export interface AdminShellBadges {
  contactMessages: number;
  notifications: number;
  moderationReports: number;
  pendingReviews: number;
}

export interface AdminQuickNotification {
  id: string;
  title: string;
  description: string;
  type: string;
  priority: string;
  is_read: boolean;
  action_url: string | null;
  created_at: string;
}

export interface AdminGlobalSearchResult {
  articles: Array<{ id: string; title: string; status: string; category?: string }>;
  users: Array<{ id: string; name: string; username: string; role: string }>;
  categories: Array<{ id: string; name: string; slug: string }>;
  magazines: Array<{ id: string; title: string; status: string }>;
  messages: Array<{ id: string; subject: string; name: string; status: string }>;
}

/**
 * Permission-scoped badge counts for the unified Admin shell.
 * Editors never receive contact_messages or moderation_reports counts.
 */
export async function getAdminShellBadges(): Promise<AdminShellBadges> {
  const user = await getCurrentUser();
  if (!user) {
    return { contactMessages: 0, notifications: 0, moderationReports: 0, pendingReviews: 0 };
  }
  const roles = await getCurrentUserRoles();
  const slug = roles[0]?.slug || "";
  if (!["founder", "admin", "editor"].includes(slug)) {
    return { contactMessages: 0, notifications: 0, moderationReports: 0, pendingReviews: 0 };
  }

  const isAdminOrFounder = slug === "founder" || slug === "admin";
  const supabase = await createClient();

  const [pendingRes, notifRes, msgRes, repRes] = await Promise.all([
    supabaseAdmin
      .from("articles")
      .select("id", { count: "exact", head: true })
      .in("status", ["Submitted", "Under Review", "Revision Requested"]),
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("recipient_id", user.id)
      .eq("is_read", false),
    isAdminOrFounder
      ? supabaseAdmin
          .from("contact_messages")
          .select("id", { count: "exact", head: true })
          .in("status", ["New", "NEW"])
          .not("category", "like", "chaupal:%")
      : Promise.resolve({ count: 0 }),
    isAdminOrFounder
      ? supabaseAdmin
          .from("moderation_reports")
          .select("id", { count: "exact", head: true })
          .eq("status", "pending")
      : Promise.resolve({ count: 0 }),
  ]);

  return {
    pendingReviews: pendingRes.count ?? 0,
    notifications: notifRes.count ?? 0,
    contactMessages: msgRes.count ?? 0,
    moderationReports: repRes.count ?? 0,
  };
}

export async function getAdminQuickNotifications(limit = 8): Promise<AdminQuickNotification[]> {
  const user = await getCurrentUser();
  if (!user) return [];
  const isStaff = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isStaff) return [];

  const safeLimit = Math.min(20, Math.max(1, Math.floor(limit)));
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notifications")
    .select("id, title, message, type, priority, is_read, created_at")
    .eq("recipient_id", user.id)
    .order("created_at", { ascending: false })
    .limit(safeLimit);

  if (error || !data) return [];

  return data.map((row) => ({
    id: row.id,
    title: String(row.title || ""),
    description: String(row.message || ""),
    type: String(row.type || "info"),
    priority: String(row.priority || "medium"),
    is_read: Boolean(row.is_read),
    action_url: safeUrl("/admin/notifications", "/admin/notifications"),
    created_at: String(row.created_at || ""),
  }));
}

/**
 * Permission-aware live global search for the CMS Cmd+K command palette.
 * Never returns private contact messages or user records to unauthorized roles.
 */
export async function searchAdminGlobal(rawQuery: string): Promise<AdminGlobalSearchResult> {
  const empty: AdminGlobalSearchResult = {
    articles: [],
    users: [],
    categories: [],
    magazines: [],
    messages: [],
  };

  const isStaff = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isStaff) return empty;

  const q = sanitizePostgrestSearch(rawQuery, 80);
  if (q.length < 2) return empty;

  const term = `%${q}%`;
  const isAdminOrFounder = await hasAnyRole(["founder", "admin"]);

  const [articlesRes, categoriesRes, magazinesRes, usersRes, messagesRes] = await Promise.all([
    supabaseAdmin
      .from("articles")
      .select("id, title, status, categories(name)")
      .or(`title.ilike.${term},english_title.ilike.${term},slug.ilike.${term}`)
      .order("updated_at", { ascending: false })
      .limit(6),
    supabaseAdmin
      .from("categories")
      .select("id, name, slug")
      .or(`name.ilike.${term},slug.ilike.${term}`)
      .limit(5),
    supabaseAdmin
      .from("magazine_issues")
      .select("id, title, status")
      .or(`title.ilike.${term},slug.ilike.${term}`)
      .order("created_at", { ascending: false })
      .limit(5),
    isAdminOrFounder
      ? supabaseAdmin
          .from("profiles")
          .select("id, name, username, role")
          .or(`name.ilike.${term},username.ilike.${term}`)
          .limit(5)
      : Promise.resolve({ data: [] as Array<{ id: string; name: string; username: string; role: string }> }),
    isAdminOrFounder
      ? supabaseAdmin
          .from("contact_messages")
          .select("id, subject, name, status")
          .or(`subject.ilike.${term},name.ilike.${term}`)
          .not("category", "like", "chaupal:%")
          .order("created_at", { ascending: false })
          .limit(5)
      : Promise.resolve({ data: [] as Array<{ id: string; subject: string; name: string; status: string }> }),
  ]);

  return {
    articles: (articlesRes.data || []).map((a: Record<string, unknown>) => {
      const cat = Array.isArray(a.categories) ? a.categories[0] : a.categories;
      return {
        id: String(a.id),
        title: String(a.title || "Untitled"),
        status: String(a.status || "Draft"),
        category: cat && typeof cat === "object" && "name" in cat ? String((cat as { name?: string }).name || "") : undefined,
      };
    }),
    categories: (categoriesRes.data || []).map((c: Record<string, unknown>) => ({
      id: String(c.id),
      name: String(c.name || ""),
      slug: String(c.slug || ""),
    })),
    magazines: (magazinesRes.data || []).map((m: Record<string, unknown>) => ({
      id: String(m.id),
      title: String(m.title || ""),
      status: String(m.status || "draft"),
    })),
    users: (usersRes.data || []).map((u) => ({
      id: String(u.id),
      name: String(u.name || u.username || "User"),
      username: String(u.username || ""),
      role: String(u.role || "Member"),
    })),
    messages: (messagesRes.data || []).map((m) => ({
      id: String(m.id),
      subject: String(m.subject || "—"),
      name: String(m.name || "—"),
      status: String(m.status || "New"),
    })),
  };
}
