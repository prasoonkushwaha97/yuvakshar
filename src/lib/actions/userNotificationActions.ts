"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { hasAnyRole } from "@/lib/rbacService";
import { isUuid, safeUrl } from "@/lib/security/safe";
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  sanitizeNotificationPreferences,
  type NotificationPreferenceSettings,
  type UnifiedNotificationCategory,
} from "@/lib/notifications/registry";
import {
  detectNotificationsSchemaMode,
  emitRoleNotification,
  normalizeNotificationRow,
  type UnifiedNotificationDTO,
} from "@/lib/server/notificationEmitter";

/**
 * Fetch authenticated member's own notifications (strictly recipient-scoped!).
 * Never leaks another member's notifications or staff-only alerts.
 */
export async function getMyNotifications(options?: {
  filter?: "all" | "unread" | UnifiedNotificationCategory;
  limit?: number;
  offset?: number;
}): Promise<{
  success: boolean;
  data: UnifiedNotificationDTO[];
  unreadCount: number;
  hasMore: boolean;
  isStaff: boolean;
  error?: string;
}> {
  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
    const userId = authData?.user?.id;
    if (!userId) {
      return { success: false, data: [], unreadCount: 0, hasMore: false, isStaff: false, error: "Unauthorized" };
    }

    const isStaff = await hasAnyRole(["founder", "admin", "editor"]);
    const mode = await detectNotificationsSchemaMode();
    const safeLimit = Math.min(50, Math.max(1, Math.floor(Number(options?.limit) || 20)));
    const safeOffset = Math.max(0, Math.floor(Number(options?.offset) || 0));

    // Fetch with slightly larger window if filtering by normalized unified category
    const needsCategoryFilter =
      options?.filter && options.filter !== "all" && options.filter !== "unread";
    const fetchLimit = needsCategoryFilter ? Math.min(150, safeLimit * 4) : safeLimit + 1;

    const ownerCol = mode === "legacy" ? "recipient_id" : "target_user";

    let query = supabaseAdmin
      .from("notifications")
      .select("*")
      .eq(ownerCol, userId)
      .order("created_at", { ascending: false });

    if (options?.filter === "unread") {
      query = query.eq("is_read", false);
    }

    if (!needsCategoryFilter) {
      query = query.range(safeOffset, safeOffset + fetchLimit - 1);
    } else {
      query = query.limit(fetchLimit);
    }

    const [rowsRes, unreadRes] = await Promise.all([
      query,
      supabaseAdmin
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq(ownerCol, userId)
        .eq("is_read", false),
    ]);

    if (rowsRes.error) {
      console.error("getMyNotifications error:", rowsRes.error.code || rowsRes.error.message);
      return { success: false, data: [], unreadCount: 0, hasMore: false, isStaff, error: "सूचनाएँ लोड नहीं हो सकीं।" };
    }

    let items = ((rowsRes.data || []) as Record<string, unknown>[]).map(normalizeNotificationRow);

    // Strip administration-category alerts from non-staff accounts (defense in depth)
    if (!isStaff) {
      items = items.filter((n) => n.category !== "administration");
    }

    let hasMore = false;
    if (needsCategoryFilter) {
      items = items.filter((n) => n.category === options.filter);
      hasMore = items.length > safeOffset + safeLimit;
      items = items.slice(safeOffset, safeOffset + safeLimit);
    } else {
      hasMore = items.length > safeLimit;
      items = items.slice(0, safeLimit);
    }

    return {
      success: true,
      data: items,
      unreadCount: unreadRes.count ?? items.filter((n) => !n.isRead).length,
      hasMore,
      isStaff,
    };
  } catch (err: unknown) {
    console.error("Exception in getMyNotifications:", err instanceof Error ? err.message : "unknown");
    return { success: false, data: [], unreadCount: 0, hasMore: false, isStaff: false, error: "त्रुटि हुई।" };
  }
}

export async function getMyUnreadNotificationCount(): Promise<number> {
  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
    const userId = authData?.user?.id;
    if (!userId) return 0;

    const mode = await detectNotificationsSchemaMode();
    const ownerCol = mode === "legacy" ? "recipient_id" : "target_user";

    const { count, error } = await supabaseAdmin
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq(ownerCol, userId)
      .eq("is_read", false);

    if (error) return 0;
    return count ?? 0;
  } catch {
    return 0;
  }
}

export async function markMyNotificationRead(notificationId: string): Promise<{ success: boolean; error?: string }> {
  try {
    if (!isUuid(notificationId)) return { success: false, error: "अमान्य सूचना ID।" };
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
    const userId = authData?.user?.id;
    if (!userId) return { success: false, error: "Unauthorized" };

    const mode = await detectNotificationsSchemaMode();
    const ownerCol = mode === "legacy" ? "recipient_id" : "target_user";
    const updatePayload =
      mode === "legacy"
        ? { is_read: true }
        : { is_read: true, read_at: new Date().toISOString() };

    const { error } = await supabaseAdmin
      .from("notifications")
      .update(updatePayload)
      .eq("id", notificationId)
      .eq(ownerCol, userId); // Ownership enforced!

    if (error) return { success: false, error: "अपडेट विफल रहा।" };
    revalidatePath("/notifications");
    revalidatePath("/community/notifications");
    return { success: true };
  } catch {
    return { success: false, error: "त्रुटि हुई।" };
  }
}

export async function markAllMyNotificationsRead(): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
    const userId = authData?.user?.id;
    if (!userId) return { success: false, error: "Unauthorized" };

    const mode = await detectNotificationsSchemaMode();
    const ownerCol = mode === "legacy" ? "recipient_id" : "target_user";
    const updatePayload =
      mode === "legacy"
        ? { is_read: true }
        : { is_read: true, read_at: new Date().toISOString() };

    const { error } = await supabaseAdmin
      .from("notifications")
      .update(updatePayload)
      .eq(ownerCol, userId)
      .eq("is_read", false);

    if (error) return { success: false, error: "अपडेट विफल रहा।" };
    revalidatePath("/notifications");
    revalidatePath("/community/notifications");
    return { success: true };
  } catch {
    return { success: false, error: "त्रुटि हुई।" };
  }
}

export async function getMyNotificationPreferences(): Promise<NotificationPreferenceSettings> {
  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
    const userId = authData?.user?.id;
    if (!userId) return DEFAULT_NOTIFICATION_PREFERENCES;

    const { data } = await supabase
      .from("user_settings")
      .select("notifications")
      .eq("id", userId)
      .maybeSingle();

    return sanitizeNotificationPreferences(data?.notifications);
  } catch {
    return DEFAULT_NOTIFICATION_PREFERENCES;
  }
}

export async function updateMyNotificationPreferences(
  prefs: Partial<NotificationPreferenceSettings>
): Promise<{ success: boolean; data?: NotificationPreferenceSettings; error?: string }> {
  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
    const userId = authData?.user?.id;
    if (!userId) return { success: false, error: "कृपया लॉगिन करें।" };

    const clean = sanitizeNotificationPreferences(prefs);
    const { error } = await supabase
      .from("user_settings")
      .upsert(
        { id: userId, notifications: clean, updated_at: new Date().toISOString() },
        { onConflict: "id" }
      );

    if (error) {
      return { success: false, error: "प्राथमिकताएँ सहेजी नहीं जा सकीं।" };
    }
    revalidatePath("/settings/notifications");
    return { success: true, data: clean };
  } catch {
    return { success: false, error: "त्रुटि हुई।" };
  }
}

/** Authorized Founder/Admin broadcast platform announcement with controlled role targeting. */
export async function broadcastPlatformAnnouncement(input: {
  title: string;
  message: string;
  audience: "all" | "editorial" | "admins";
  actionUrl?: string;
}): Promise<{ success: boolean; sent?: number; error?: string }> {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) {
    return { success: false, error: "केवल संस्थापक या व्यवस्थापक ही घोषणा प्रसारित कर सकते हैं।" };
  }

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  const actorId = authData?.user?.id;
  if (!actorId) return { success: false, error: "Unauthorized" };

  const cleanTitle = typeof input.title === "string" ? input.title.trim().slice(0, 180) : "";
  const cleanMessage = typeof input.message === "string" ? input.message.trim().slice(0, 800) : "";
  if (cleanTitle.length < 3 || cleanMessage.length < 10) {
    return { success: false, error: "शीर्षक और संदेश दोनों आवश्यक हैं।" };
  }

  const targetRoles =
    input.audience === "admins"
      ? ["founder", "admin"]
      : input.audience === "editorial"
        ? ["founder", "admin", "editor"]
        : ["all"];

  const actionUrl = input.actionUrl ? safeUrl(input.actionUrl, "") || null : "/community";
  const dedupPrefix = `announcement:${Date.now()}`;

  const { sent } = await emitRoleNotification(targetRoles, {
    eventKey: "chaupal.announcement",
    actorId,
    title: cleanTitle,
    message: cleanMessage,
    actionUrl,
    entityType: "announcement",
    dedupPrefix,
    priority: "high",
  });

  revalidatePath("/admin/notifications");
  revalidatePath("/admin/community");
  return { success: true, sent };
}
