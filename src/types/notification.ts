export type NotificationType     = "success" | "info" | "warning" | "error";
export type NotificationCategory = "articles" | "magazine" | "community" | "contact" | "users" | "system" | "banners" | "settings";
export type NotificationPriority = "low" | "medium" | "high" | "critical";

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
