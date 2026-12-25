import "server-only";
import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { isUuid, safeUrl } from "@/lib/security/safe";
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  NOTIFICATION_EVENT_REGISTRY,
  mapToLegacyCategory,
  mapToLegacyPriority,
  mapToPost046Category,
  normalizeUnifiedCategory,
  shouldDeliverNotification,
  type NotificationEventKey,
  type NotificationPreferenceSettings,
  type NotificationPriorityLevel,
  type NotificationSeverity,
  type UnifiedNotificationCategory,
} from "@/lib/notifications/registry";

export type NotificationType = NotificationSeverity;
export type NotificationCategory =
  | "articles"
  | "magazine"
  | "community"
  | "contact"
  | "users"
  | "system"
  | "banners"
  | "settings";
export type NotificationPriority = NotificationPriorityLevel;

export interface UnifiedNotificationDTO {
  id: string;
  eventKey: string | null;
  category: UnifiedNotificationCategory;
  severity: NotificationSeverity;
  priority: NotificationPriorityLevel;
  title: string;
  message: string;
  actionUrl: string | null;
  entityType: string | null;
  entityId: string | null;
  actorId: string | null;
  recipientId: string | null;
  targetRole: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
  metadata?: Record<string, unknown>;
}

const VALID_TYPES = new Set<NotificationType>(["success", "info", "warning", "error"]);
const VALID_PRIORITIES = new Set<NotificationPriority>(["low", "medium", "high", "critical"]);

/**
 * Schema mode detection cache (auto-adapts between legacy pre-046 production schema
 * and post-046/052 staging schema without crashing primary user workflows).
 */
let detectedSchemaMode: "post046" | "legacy" | null = null;
let detectedHas052Cols: boolean | null = null;

export async function detectNotificationsSchemaMode(): Promise<"post046" | "legacy"> {
  if (detectedSchemaMode) return detectedSchemaMode;
  try {
    const { error } = await supabaseAdmin
      .from("notifications")
      .select("id, description, target_user, action_url")
      .limit(1);
    if (!error) {
      detectedSchemaMode = "post046";
      return "post046";
    }
    if (error.code === "42703" || String(error.message || "").includes("column")) {
      detectedSchemaMode = "legacy";
      return "legacy";
    }
  } catch {
    // Fallback conservatively
  }
  return "legacy";
}

async function has052NotificationColumns(): Promise<boolean> {
  if (detectedHas052Cols !== null) return detectedHas052Cols;
  try {
    const { error } = await supabaseAdmin
      .from("notifications")
      .select("id, event_key, dedup_key")
      .limit(1);
    detectedHas052Cols = !error;
    return detectedHas052Cols;
  } catch {
    detectedHas052Cols = false;
    return false;
  }
}

function normalizeType(raw?: string): NotificationType {
  if (!raw) return "info";
  const lower = raw.trim().toLowerCase();
  if (VALID_TYPES.has(lower as NotificationType)) return lower as NotificationType;
  if (lower.includes("approved") || lower.includes("published") || lower.includes("accepted") || lower.includes("restored")) {
    return "success";
  }
  if (lower.includes("revision") || lower.includes("warning") || lower.includes("suspend") || lower.includes("removed") || lower.includes("report")) {
    return "warning";
  }
  if (lower.includes("error") || lower.includes("reject") || lower.includes("fail")) {
    return "error";
  }
  return "info";
}

/** Normalize any DB notification row (legacy OR post-046 OR post-052) into UnifiedNotificationDTO. */
export function normalizeNotificationRow(row: Record<string, unknown>): UnifiedNotificationDTO {
  const deliveryMeta =
    row.delivery_channels && typeof row.delivery_channels === "object" && !Array.isArray(row.delivery_channels)
      ? (row.delivery_channels as Record<string, unknown>)
      : {};
  const rowMeta =
    row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata)
      ? (row.metadata as Record<string, unknown>)
      : {};
  const mergedMeta = { ...deliveryMeta, ...rowMeta };

  const eventKey =
    typeof row.event_key === "string"
      ? row.event_key
      : typeof mergedMeta.event_key === "string"
        ? mergedMeta.event_key
        : typeof row.trigger_event_id === "string" && row.trigger_event_id.includes(".")
          ? row.trigger_event_id.split(":")[0]
          : null;

  const rawActionUrl =
    typeof row.action_url === "string"
      ? row.action_url
      : typeof mergedMeta.action_url === "string"
        ? mergedMeta.action_url
        : null;

  const safeActionUrl = rawActionUrl ? safeUrl(rawActionUrl, "") || null : null;
  const rawPriority = String(row.priority || mergedMeta.priority || "medium").toLowerCase();
  const priority: NotificationPriorityLevel =
    rawPriority === "urgent"
      ? "high"
      : rawPriority === "normal"
        ? "medium"
        : VALID_PRIORITIES.has(rawPriority as NotificationPriority)
          ? (rawPriority as NotificationPriorityLevel)
          : "medium";

  return {
    id: String(row.id || ""),
    eventKey,
    category: normalizeUnifiedCategory(
      String(mergedMeta.unified_category ?? row.category ?? ""),
      eventKey
    ),
    severity: normalizeType(String(mergedMeta.severity ?? row.type ?? "info")),
    priority,
    title: String(row.title || ""),
    message: String(row.description ?? row.message ?? ""),
    actionUrl: safeActionUrl,
    entityType:
      typeof row.entity_type === "string"
        ? row.entity_type
        : typeof mergedMeta.entity_type === "string"
          ? mergedMeta.entity_type
          : null,
    entityId:
      typeof row.entity_id === "string"
        ? row.entity_id
        : typeof mergedMeta.entity_id === "string"
          ? mergedMeta.entity_id
          : null,
    actorId:
      typeof row.actor_id === "string"
        ? row.actor_id
        : typeof mergedMeta.actor_id === "string"
          ? mergedMeta.actor_id
          : null,
    recipientId:
      typeof row.target_user === "string"
        ? row.target_user
        : typeof row.recipient_id === "string"
          ? row.recipient_id
          : null,
    targetRole:
      typeof row.target_role === "string"
        ? row.target_role
        : typeof mergedMeta.target_role === "string"
          ? mergedMeta.target_role
          : null,
    isRead: Boolean(row.is_read),
    readAt:
      typeof row.read_at === "string"
        ? row.read_at
        : typeof row.delivered_at === "string" && Boolean(row.is_read)
          ? row.delivered_at
          : null,
    createdAt: String(row.created_at || new Date().toISOString()),
    metadata: mergedMeta,
  };
}

/** Fetch user's notification preferences safely (merges with defaults). */
export async function getUserNotificationPreferencesServer(
  userId: string
): Promise<NotificationPreferenceSettings> {
  if (!isUuid(userId)) return DEFAULT_NOTIFICATION_PREFERENCES;
  try {
    const { data } = await supabaseAdmin
      .from("user_settings")
      .select("notifications")
      .eq("id", userId)
      .maybeSingle();
    if (data?.notifications && typeof data.notifications === "object") {
      return {
        ...DEFAULT_NOTIFICATION_PREFERENCES,
        ...(data.notifications as Partial<NotificationPreferenceSettings>),
      };
    }
  } catch {
    // Default safely
  }
  return DEFAULT_NOTIFICATION_PREFERENCES;
}

/** Check if a notification with the same dedupKey already exists (pre-052 safe). */
async function isDuplicateNotification(
  mode: "post046" | "legacy",
  has052: boolean,
  recipientId: string | null,
  dedupKey: string
): Promise<boolean> {
  try {
    if (has052) {
      const { data } = await supabaseAdmin
        .from("notifications")
        .select("id")
        .eq("dedup_key", dedupKey)
        .limit(1);
      return Boolean(data && data.length > 0);
    }
    if (mode === "legacy" && recipientId) {
      const { data } = await supabaseAdmin
        .from("notifications")
        .select("id")
        .eq("recipient_id", recipientId)
        .eq("trigger_event_id", dedupKey)
        .limit(1);
      return Boolean(data && data.length > 0);
    }
  } catch {
    // Non-blocking
  }
  return false;
}

export interface EmitEventInput {
  eventKey: NotificationEventKey;
  recipientId: string;
  actorId?: string | null;
  title: string;
  message: string;
  actionUrl?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  dedupKey?: string | null;
  metadata?: Record<string, unknown>;
  /** Override severity/priority only when justified */
  severity?: NotificationSeverity;
  priority?: NotificationPriorityLevel;
}

/**
 * Primary centralized event emitter (EXT-01).
 * Validates registry membership, checks user preferences, deduplicates,
 * and persists safely across BOTH legacy production and post-046/052 schemas.
 * Never throws to break primary publishing workflows.
 */
export async function emitNotificationEvent(input: EmitEventInput): Promise<{ success: boolean; skipped?: string; error?: string }> {
  try {
    const def = NOTIFICATION_EVENT_REGISTRY[input.eventKey];
    if (!def) return { success: false, error: "Unknown event key" };
    if (!isUuid(input.recipientId)) return { success: false, error: "Invalid recipient ID" };

    // Do not notify an actor about their own action (except explicit security/account/support notices)
    if (input.actorId && input.actorId === input.recipientId && !def.essential) {
      return { success: true, skipped: "self_action" };
    }

    // Respect recipient notification preferences during generation (not merely UI hiding)
    if (!def.essential) {
      const prefs = await getUserNotificationPreferencesServer(input.recipientId);
      if (!shouldDeliverNotification(input.eventKey, prefs)) {
        return { success: true, skipped: "preference_disabled" };
      }
    }

    const cleanTitle = String(input.title || "").trim().slice(0, 200);
    const cleanMessage = String(input.message || "").trim().slice(0, 1000);
    if (!cleanTitle) return { success: false, error: "Title required" };

    const safeActionUrl = input.actionUrl ? safeUrl(input.actionUrl, "") || null : null;
    const actorId = input.actorId && isUuid(input.actorId) ? input.actorId : null;
    const severity = input.severity ?? def.severity;
    const priority = input.priority ?? def.priority;
    const dedupKey = input.dedupKey ? String(input.dedupKey).trim().slice(0, 200) : null;

    const mode = await detectNotificationsSchemaMode();
    const has052 = mode === "post046" ? await has052NotificationColumns() : false;

    if (dedupKey) {
      const dup = await isDuplicateNotification(mode, has052, input.recipientId, dedupKey);
      if (dup) return { success: true, skipped: "duplicate" };
    }

    const safeMeta: Record<string, unknown> = {
      ...(input.metadata || {}),
      event_key: def.key,
      unified_category: def.category,
      severity,
      priority,
      ...(safeActionUrl ? { action_url: safeActionUrl } : {}),
      ...(input.entityType ? { entity_type: String(input.entityType).slice(0, 50) } : {}),
      ...(input.entityId ? { entity_id: String(input.entityId).slice(0, 100) } : {}),
      ...(actorId ? { actor_id: actorId } : {}),
      ...(dedupKey ? { dedup_key: dedupKey } : {}),
    };

    const insertRow =
      mode === "legacy"
        ? {
            recipient_id: input.recipientId,
            type: def.key,
            priority: mapToLegacyPriority(priority),
            category: mapToLegacyCategory(def.category),
            title: cleanTitle,
            message: cleanMessage,
            trigger_event_id: dedupKey || `${def.key}:${input.entityId || Date.now()}`,
            delivery_channels: { in_app: true, ...safeMeta },
            status: "Delivered",
            is_read: false,
            delivered_at: new Date().toISOString(),
          }
        : {
            title: cleanTitle,
            description: cleanMessage,
            type: severity,
            category: mapToPost046Category(def.category),
            priority,
            target_role: def.staffOnly ? "staff" : "user",
            target_user: input.recipientId,
            entity_type: input.entityType ? String(input.entityType).slice(0, 50) : null,
            entity_id: input.entityId ? String(input.entityId).slice(0, 100) : null,
            action_url: safeActionUrl,
            created_by: actorId,
            is_read: false,
            ...(has052
              ? {
                  event_key: def.key,
                  actor_id: actorId,
                  dedup_key: dedupKey,
                  metadata: safeMeta,
                }
              : {}),
          };

    const { error } = await supabaseAdmin.from("notifications").insert(insertRow as Record<string, unknown>);
    if (error) {
      if (error.code === "23505") return { success: true, skipped: "duplicate" };
      if (error.code === "42703") {
        // Reset schema detection once if column mismatch occurred
        detectedSchemaMode = null;
        detectedHas052Cols = null;
      }
      console.error("emitNotificationEvent error:", error.code || error.message);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (err: unknown) {
    console.error("Exception in emitNotificationEvent:", err instanceof Error ? err.message : "unknown");
    return { success: false, error: "Notification delivery failed" };
  }
}

/** Fan out a validated event to authorized role recipients in controlled batches. */
export async function emitRoleNotification(
  roles: string[],
  input: Omit<EmitEventInput, "recipientId" | "dedupKey"> & { dedupPrefix?: string }
): Promise<{ sent: number }> {
  try {
    const normalizedRoles = new Set(roles.map((r) => r.trim().toLowerCase()));
    const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select("id, role, status")
      .limit(200);

    if (!profiles || profiles.length === 0) return { sent: 0 };

    const targets = profiles.filter((p) => {
      const role = String(p.role || "").trim().toLowerCase();
      const status = String(p.status || "active").trim().toLowerCase();
      if (status === "suspended" || status === "banned" || status === "deleted") return false;
      if (normalizedRoles.has("all")) return true;
      return normalizedRoles.has(role);
    });

    const BATCH_SIZE = 15;
    let sent = 0;
    for (let i = 0; i < targets.length; i += BATCH_SIZE) {
      const batch = targets.slice(i, i + BATCH_SIZE);
      const results = await Promise.all(
        batch.map((t) =>
          emitNotificationEvent({
            ...input,
            recipientId: t.id,
            dedupKey: input.dedupPrefix ? `${input.dedupPrefix}:${t.id}` : null,
          })
        )
      );
      sent += results.filter((r) => r.success && !r.skipped).length;
    }
    return { sent };
  } catch {
    return { sent: 0 };
  }
}

/**
 * Legacy-compatible internal system notification creator (used by existing CMS services).
 * Auto-adapts to both pre-046 production and post-046/052 staging schemas!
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
    const safePriority: NotificationPriority =
      payload.priority && VALID_PRIORITIES.has(payload.priority as NotificationPriority)
        ? (payload.priority as NotificationPriority)
        : "medium";
    const safeActionUrl = payload.action_url ? safeUrl(payload.action_url, "") || null : null;
    const targetUser = payload.target_user && isUuid(payload.target_user) ? payload.target_user : null;
    const createdBy = payload.created_by && isUuid(payload.created_by) ? payload.created_by : null;
    const mode = await detectNotificationsSchemaMode();

    if (mode === "legacy") {
      // On legacy pre-046 production, notifications require a non-null recipient_id
      const unifiedCat = normalizeUnifiedCategory(payload.category || "system", null);
      if (targetUser) {
        const { error } = await supabaseAdmin.from("notifications").insert({
          recipient_id: targetUser,
          type: safeType,
          priority: mapToLegacyPriority(safePriority),
          category: mapToLegacyCategory(unifiedCat),
          title: cleanTitle,
          message: cleanDescription,
          trigger_event_id: `sys:${payload.entity_type || "general"}:${payload.entity_id || Date.now()}`,
          delivery_channels: {
            in_app: true,
            unified_category: unifiedCat,
            severity: safeType,
            priority: safePriority,
            action_url: safeActionUrl,
            entity_type: payload.entity_type || null,
            entity_id: payload.entity_id || null,
            actor_id: createdBy,
            target_role: payload.target_role || "all",
          },
          status: "Delivered",
          is_read: false,
          delivered_at: new Date().toISOString(),
        });
        if (error) {
          console.error("emitSystemNotification legacy error:", error.code || error.message);
          return { success: false, error: error.message };
        }
        return { success: true };
      }

      // Broadcast staff notification to Founder/Admin/Editor recipients
      const roles =
        payload.target_role === "founder"
          ? ["founder"]
          : payload.target_role === "admin"
            ? ["founder", "admin"]
            : ["founder", "admin", "editor"];
      const { data: staff } = await supabaseAdmin.from("profiles").select("id, role").limit(50);
      const recipients = (staff || []).filter((p) => roles.includes(String(p.role || "").trim().toLowerCase()));
      if (recipients.length === 0) return { success: true };

      const rows = recipients.map((r) => ({
        recipient_id: r.id,
        type: safeType,
        priority: mapToLegacyPriority(safePriority),
        category: mapToLegacyCategory(unifiedCat),
        title: cleanTitle,
        message: cleanDescription,
        trigger_event_id: `sys:${payload.entity_type || "general"}:${payload.entity_id || Date.now()}:${r.id}`,
        delivery_channels: {
          in_app: true,
          unified_category: unifiedCat,
          severity: safeType,
          priority: safePriority,
          action_url: safeActionUrl,
          entity_type: payload.entity_type || null,
          entity_id: payload.entity_id || null,
          actor_id: createdBy,
          target_role: payload.target_role || "all",
        },
        status: "Delivered",
        is_read: false,
        delivered_at: new Date().toISOString(),
      }));
      const { error } = await supabaseAdmin.from("notifications").insert(rows);
      if (error) {
        console.error("emitSystemNotification legacy fanout error:", error.code || error.message);
        return { success: false, error: error.message };
      }
      return { success: true };
    }

    const notificationData = {
      title: cleanTitle,
      description: cleanDescription,
      type: safeType,
      category: mapToPost046Category(payload.category || "system"),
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
