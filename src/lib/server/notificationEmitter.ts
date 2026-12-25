import "server-only";
import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { isUuid, safeUrl } from "@/lib/security/safe";

export type NotificationType = "success" | "info" | "warning" | "error";
export type NotificationCategory =
  | "articles"
  | "magazine"
  | "community"
  | "contact"
  | "users"
  | "system"
  | "banners"
  | "settings";
export type NotificationPriority = "low" | "medium" | "high" | "critical";

const VALID_TYPES = new Set<NotificationType>(["success", "info", "warning", "error"]);
const VALID_CATEGORIES = new Set<NotificationCategory>([
  "articles",
  "magazine",
  "community",
  "contact",
  "users",
  "system",
  "banners",
  "settings",
]);
const VALID_PRIORITIES = new Set<NotificationPriority>(["low", "medium", "high", "critical"]);

function normalizeType(raw?: string): NotificationType {
  if (!raw) return "info";
  const lower = raw.trim().toLowerCase();
  if (VALID_TYPES.has(lower as NotificationType)) return lower as NotificationType;
  if (lower.includes("approved") || lower.includes("published") || lower.includes("accepted") || lower.includes("restored")) {
    return "success";
  }
  if (lower.includes("revision") || lower.includes("warning") || lower.includes("suspend") || lower.includes("removed")) {
    return "warning";
  }
  if (lower.includes("error") || lower.includes("reject") || lower.includes("fail")) {
    return "error";
  }
  return "info";
}

/**
 * Internal server-only notification creator (not exposed as a public Server Action).
 * Normalizes `type`/`category`/`priority` to match migration 046 CHECK constraints
 * and validates `action_url` to block `javascript:`/`data:` URLs.
 */
export async function emitSystemNotification(payload: {
  title: string;
  description: string;
  type?: NotificationType | string;
  category?: NotificationCategory | string;
  priority?: NotificationPriority | string;
  target_role?: string;
  target_user?: string | null;
  entity_type?: string | null;
  entity_id?: string | null;
  action_url?: string | null;
  created_by?: string | null;
}) {
  try {
    const cleanTitle = String(payload.title || "").trim().slice(0, 200);
    const cleanDescription = String(payload.description || "").trim().slice(0, 1000);
    if (!cleanTitle) return { success: false, error: "Title required" };

    const safeType = normalizeType(payload.type);
    const safeCategory: NotificationCategory =
      payload.category && VALID_CATEGORIES.has(payload.category as NotificationCategory)
        ? (payload.category as NotificationCategory)
        : "system";
    const safePriority: NotificationPriority =
      payload.priority && VALID_PRIORITIES.has(payload.priority as NotificationPriority)
        ? (payload.priority as NotificationPriority)
        : "medium";
    const safeActionUrl = payload.action_url ? safeUrl(payload.action_url, "") || null : null;
    const targetUser = payload.target_user && isUuid(payload.target_user) ? payload.target_user : null;
    const createdBy = payload.created_by && isUuid(payload.created_by) ? payload.created_by : null;

    const notificationData = {
      title: cleanTitle,
      description: cleanDescription,
      type: safeType,
      category: safeCategory,
      priority: safePriority,
      target_role: String(payload.target_role || "all").trim().toLowerCase().slice(0, 30),
      target_user: targetUser,
      entity_type: payload.entity_type ? String(payload.entity_type).slice(0, 50) : null,
      entity_id: payload.entity_id ? String(payload.entity_id).slice(0, 100) : null,
      action_url: safeActionUrl,
      created_by: createdBy,
      is_read: false,
    };

    const { error } = await supabaseAdmin.from("notifications").insert(notificationData);

    if (error) {
      // Migration 046 may not be applied yet in production (legacy schema uses recipient_id/message/status).
      // Log quietly without crashing the caller's primary workflow.
      console.error("emitSystemNotification error:", error.code || error.message);
      return { success: false, error: error.message };
    }

    try {
      revalidatePath("/admin/notifications");
      revalidatePath("/admin");
    } catch {
      // Ignore outside request context
    }
    return { success: true };
  } catch (err: unknown) {
    console.error("Exception in emitSystemNotification:", err instanceof Error ? err.message : "unknown");
    return { success: false, error: "Failed to emit notification" };
  }
}

export async function emitUserNotification(
  recipientId: string,
  eventType: string,
  title: string,
  message: string,
  priority: NotificationPriority = "medium",
  category: NotificationCategory = "system",
  linkUrl?: string
) {
  return emitSystemNotification({
    title,
    description: message,
    type: eventType,
    category,
    priority,
    target_user: recipientId,
    action_url: linkUrl,
  });
}
