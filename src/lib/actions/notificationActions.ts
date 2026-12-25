"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { hasAnyRole } from "@/lib/rbacService";
import { isUuid, sanitizePostgrestSearch, safeUrl } from "@/lib/security/safe";
import type {
  NotificationCategory,
  NotificationPriority,
  NotificationType,
} from "@/lib/server/notificationEmitter";

// ─── Types ────────────────────────────────────────────────────────────────────

export type NotificationRecord = {
  id: string;
  title: string;
  description: string;
  type: NotificationType;
  category: NotificationCategory;
  priority: NotificationPriority;
  created_at: string;
  created_by?: string | null;
  target_role?: string | null;
  target_user?: string | null;
  entity_type?: string | null;
  entity_id?: string | null;
  action_url?: string | null;
  is_read: boolean;
  read_at?: string | null;
};

/** Alias for backward compat */
export type Notification = NotificationRecord;

const PRIORITY_RANK: Record<string, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

const VALID_CATEGORIES = new Set(["articles", "magazine", "community", "contact", "users", "system", "banners", "settings"]);
const VALID_PRIORITIES = new Set(["low", "medium", "high", "critical"]);

function sanitizeNotificationRecord(row: Record<string, unknown>): NotificationRecord {
  const rawActionUrl = typeof row.action_url === "string" ? row.action_url : null;
  return {
    id: String(row.id || ""),
    title: String(row.title || ""),
    // Graceful compatibility if legacy notifications schema (pre-046) uses `message` instead of `description`
    description: String(row.description ?? row.message ?? ""),
    type: (["success", "info", "warning", "error"].includes(String(row.type))
      ? String(row.type)
      : "info") as NotificationType,
    category: (VALID_CATEGORIES.has(String(row.category))
      ? String(row.category)
      : "system") as NotificationCategory,
    priority: (VALID_PRIORITIES.has(String(row.priority))
      ? String(row.priority)
      : "medium") as NotificationPriority,
    created_at: String(row.created_at || new Date().toISOString()),
    created_by: typeof row.created_by === "string" ? row.created_by : null,
    target_role: typeof row.target_role === "string" ? row.target_role : "all",
    target_user: typeof row.target_user === "string" ? row.target_user : typeof row.recipient_id === "string" ? row.recipient_id : null,
    entity_type: typeof row.entity_type === "string" ? row.entity_type : null,
    entity_id: typeof row.entity_id === "string" ? row.entity_id : null,
    action_url: rawActionUrl ? safeUrl(rawActionUrl, "") || null : null,
    is_read: Boolean(row.is_read),
    read_at: typeof row.read_at === "string" ? row.read_at : null,
  };
}

// ─── Queries (Founder/Admin/Editor ONLY) ──────────────────────────────────────

export async function getAdminNotifications(options?: {
  filter?: "all" | "unread" | "read";
  category?: string;
  priority?: string;
  search?: string;
  limit?: number;
  offset?: number;
  sort?: "newest" | "oldest";
}) {
  try {
    const isAuthorized = await hasAnyRole(["founder", "admin", "editor"]);
    if (!isAuthorized) {
      return { success: false, data: [] as NotificationRecord[], count: 0, error: "अनधिकृत पहुँच।" };
    }

    let query = supabaseAdmin
      .from("notifications")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: options?.sort === "oldest" });

    if (options?.filter === "unread") {
      query = query.eq("is_read", false);
    } else if (options?.filter === "read") {
      query = query.eq("is_read", true);
    }

    if (options?.category && options.category !== "all" && VALID_CATEGORIES.has(options.category)) {
      query = query.eq("category", options.category);
    }

    if (options?.priority && options.priority !== "all" && VALID_PRIORITIES.has(options.priority)) {
      query = query.eq("priority", options.priority);
    }

    const cleanSearch = sanitizePostgrestSearch(options?.search, 100);
    if (cleanSearch) {
      const term = `%${cleanSearch}%`;
      query = query.or(`title.ilike.${term},description.ilike.${term}`);
    }

    const safeLimit = Math.min(100, Math.max(1, Math.floor(Number(options?.limit) || 20)));
    const safeOffset = Math.max(0, Math.floor(Number(options?.offset) || 0));
    query = query.range(safeOffset, safeOffset + safeLimit - 1);

    const { data, error, count } = await query;

    if (error) {
      console.error("getAdminNotifications error:", error.code || error.message);
      return { success: false, data: [] as NotificationRecord[], count: 0, error: "सूचनाएँ प्राप्त करने में त्रुटि।" };
    }

    const mapped = ((data || []) as Record<string, unknown>[]).map(sanitizeNotificationRecord);
    if (options?.sort !== "oldest") {
      mapped.sort((a, b) => {
        const pDiff = (PRIORITY_RANK[a.priority] ?? 99) - (PRIORITY_RANK[b.priority] ?? 99);
        if (pDiff !== 0) return pDiff;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
    }

    return {
      success: true,
      data: mapped,
      count: count ?? 0,
      error: null,
    };
  } catch (err: unknown) {
    console.error("Exception in getAdminNotifications:", err instanceof Error ? err.message : "unknown");
    return { success: false, data: [] as NotificationRecord[], count: 0, error: "सूचनाएँ प्राप्त करने में त्रुटि।" };
  }
}

export async function getRecentNotifications(limit = 5): Promise<NotificationRecord[]> {
  try {
    const isAuthorized = await hasAnyRole(["founder", "admin", "editor"]);
    if (!isAuthorized) return [];

    const safeLimit = Math.min(50, Math.max(1, Math.floor(Number(limit) || 5)));
    const { data, error } = await supabaseAdmin
      .from("notifications")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(safeLimit);

    if (error || !data) return [];
    return (data as Record<string, unknown>[]).map(sanitizeNotificationRecord);
  } catch {
    return [];
  }
}

export async function getUnreadNotificationCount(): Promise<number> {
  try {
    const isAuthorized = await hasAnyRole(["founder", "admin", "editor"]);
    if (!isAuthorized) return 0;

    const { count, error } = await supabaseAdmin
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("is_read", false);

    if (error) return 0;
    return count ?? 0;
  } catch {
    return 0;
  }
}

// ─── Mutations (Founder/Admin/Editor ONLY) ────────────────────────────────────

export async function markNotificationAsRead(id: string) {
  try {
    const isAuthorized = await hasAnyRole(["founder", "admin", "editor"]);
    if (!isAuthorized) return { success: false, error: "अनधिकृत पहुँच।" };
    if (!isUuid(id)) return { success: false, error: "अमान्य सूचना ID।" };

    const { error } = await supabaseAdmin
      .from("notifications")
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq("id", id);

    if (error) {
      // Fallback for pre-046 legacy schema missing `read_at`
      if (error.code === "42703") {
        const retry = await supabaseAdmin.from("notifications").update({ is_read: true }).eq("id", id);
        if (retry.error) return { success: false, error: retry.error.message };
      } else {
        return { success: false, error: error.message };
      }
    }

    revalidatePath("/admin/notifications");
    revalidatePath("/admin");
    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "त्रुटि हुई।" };
  }
}

export async function markAllNotificationsAsRead() {
  try {
    const isAuthorized = await hasAnyRole(["founder", "admin", "editor"]);
    if (!isAuthorized) return { success: false, error: "अनधिकृत पहुँच।" };

    const { error } = await supabaseAdmin
      .from("notifications")
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq("is_read", false);

    if (error) {
      if (error.code === "42703") {
        const retry = await supabaseAdmin.from("notifications").update({ is_read: true }).eq("is_read", false);
        if (retry.error) return { success: false, error: retry.error.message };
      } else {
        return { success: false, error: error.message };
      }
    }

    revalidatePath("/admin/notifications");
    revalidatePath("/admin");
    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "त्रुटि हुई।" };
  }
}

export async function deleteNotification(id: string) {
  try {
    const isAuthorized = await hasAnyRole(["founder", "admin"]);
    if (!isAuthorized) return { success: false, error: "अनधिकृत पहुँच।" };
    if (!isUuid(id)) return { success: false, error: "अमान्य सूचना ID।" };

    const { error } = await supabaseAdmin
      .from("notifications")
      .delete()
      .eq("id", id);

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/admin/notifications");
    revalidatePath("/admin");
    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "त्रुटि हुई।" };
  }
}

export async function clearReadNotifications() {
  try {
    const isAuthorized = await hasAnyRole(["founder", "admin"]);
    if (!isAuthorized) return { success: false, error: "अनधिकृत पहुँच।" };

    const { error } = await supabaseAdmin
      .from("notifications")
      .delete()
      .eq("is_read", true);

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/admin/notifications");
    revalidatePath("/admin");
    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "त्रुटि हुई।" };
  }
}
