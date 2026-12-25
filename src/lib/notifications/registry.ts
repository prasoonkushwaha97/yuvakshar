/**
 * Platform-Wide Centralized Notification Event Registry (EXT-01 & D-13)
 * Pure definitions mapping every typed event across News, Magazine, Chaupal,
 * Editorial Workflow, Author, Account, Administration, Security, and Support.
 */

export type UnifiedNotificationCategory =
  | "news"
  | "magazine"
  | "chaupal"
  | "editorial"
  | "account"
  | "administration"
  | "security"
  | "support";

export type NotificationSeverity = "success" | "info" | "warning" | "error";
export type NotificationPriorityLevel = "low" | "medium" | "high" | "critical";

export interface NotificationPreferenceSettings {
  inApp: boolean;
  email?: boolean;
  digest?: "daily" | "weekly" | "never";
  newsUpdates: boolean;
  magazineUpdates: boolean;
  chaupalActivity: boolean;
  bookmarkActivity: boolean;
  repostActivity: boolean;
  mentions: boolean;
  announcements: boolean;
  editorialUpdates: boolean;
  /** Legacy compatibility keys preserved */
  community?: boolean;
  comments?: boolean;
  editorial?: boolean;
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferenceSettings = {
  inApp: true,
  email: false,
  digest: "weekly",
  // Conservative defaults for high-volume optional categories
  newsUpdates: false,
  magazineUpdates: true,
  chaupalActivity: true,
  bookmarkActivity: true,
  repostActivity: true,
  mentions: true,
  announcements: true,
  editorialUpdates: true,
  community: true,
  comments: true,
  editorial: true,
};

export type NotificationEventKey =
  // D-13: All 9 approved Chaupal events
  | "chaupal.comment"
  | "chaupal.reply"
  | "chaupal.mention"
  | "chaupal.poll_final"
  | "chaupal.room_proposal_status"
  | "chaupal.moderation_status"
  | "chaupal.announcement"
  | "chaupal.active_discussion"
  | "chaupal.bookmark_activity"
  // News & Article events
  | "news.important"
  | "news.bookmark_updated"
  | "news.correction"
  | "news.related_discussion"
  | "news.repost_discussion"
  // Magazine events
  | "magazine.issue_published"
  | "magazine.work_published"
  | "magazine.bookmark_updated"
  | "magazine.related_discussion"
  // Editorial workflow events
  | "editorial.article_submitted"
  | "editorial.article_assigned"
  | "editorial.review_completed"
  | "editorial.revision_requested"
  | "editorial.feedback_received"
  | "editorial.article_resubmitted"
  | "editorial.article_approved"
  | "editorial.article_rejected"
  | "editorial.article_published"
  | "editorial.article_archived"
  | "editorial.magazine_submitted"
  | "editorial.magazine_approved"
  | "editorial.magazine_published"
  // Author events
  | "author.submission_confirmed"
  | "author.content_discussion"
  // Account & Profile events
  | "account.verified"
  | "account.role_changed"
  | "account.status_changed"
  | "account.follow"
  // Security events (only trusted real events — never fabricated)
  | "security.account_restricted"
  | "security.account_restored"
  | "security.settings_changed"
  // Administration events
  | "admin.new_report"
  | "admin.new_room_proposal"
  | "admin.new_appeal"
  | "admin.new_support_request"
  | "admin.user_registered"
  | "admin.system_alert"
  | "admin.contact_message"
  // Support & Complaint events
  | "support.request_received"
  | "support.request_under_review"
  | "support.admin_response"
  | "support.appeal_received"
  | "support.appeal_decision"
  | "support.request_resolved"
  | "support.request_closed";

export interface NotificationEventDefinition {
  key: NotificationEventKey;
  category: UnifiedNotificationCategory;
  severity: NotificationSeverity;
  priority: NotificationPriorityLevel;
  /** Essential notifications cannot be silenced by optional category toggles. */
  essential: boolean;
  /** Preference key checked if `essential === false`. */
  preferenceKey?: keyof NotificationPreferenceSettings;
  labelHi: string;
  labelEn: string;
  /** Admin/staff only events never surface to regular member preference filters. */
  staffOnly?: boolean;
}

export const NOTIFICATION_EVENT_REGISTRY: Record<NotificationEventKey, NotificationEventDefinition> = {
  // 9 Chaupal events (D-13)
  "chaupal.comment": {
    key: "chaupal.comment",
    category: "chaupal",
    severity: "info",
    priority: "medium",
    essential: false,
    preferenceKey: "chaupalActivity",
    labelHi: "आपकी चर्चा पर नई टिप्पणी",
    labelEn: "New comment on post",
  },
  "chaupal.reply": {
    key: "chaupal.reply",
    category: "chaupal",
    severity: "info",
    priority: "medium",
    essential: false,
    preferenceKey: "chaupalActivity",
    labelHi: "आपकी टिप्पणी पर नया उत्तर",
    labelEn: "Reply to comment",
  },
  "chaupal.mention": {
    key: "chaupal.mention",
    category: "chaupal",
    severity: "info",
    priority: "medium",
    essential: false,
    preferenceKey: "mentions",
    labelHi: "आपका उल्लेख (@mention)",
    labelEn: "Mention",
  },
  "chaupal.poll_final": {
    key: "chaupal.poll_final",
    category: "chaupal",
    severity: "info",
    priority: "medium",
    essential: false,
    preferenceKey: "chaupalActivity",
    labelHi: "मतदान का अंतिम परिणाम",
    labelEn: "Final poll results",
  },
  "chaupal.room_proposal_status": {
    key: "chaupal.room_proposal_status",
    category: "chaupal",
    severity: "info",
    priority: "medium",
    essential: true,
    labelHi: "चर्चा कक्ष प्रस्ताव की स्थिति",
    labelEn: "Room proposal status",
  },
  "chaupal.moderation_status": {
    key: "chaupal.moderation_status",
    category: "chaupal",
    severity: "warning",
    priority: "high",
    essential: true,
    labelHi: "शिकायत / मॉडरेशन स्थिति",
    labelEn: "Moderation status",
  },
  "chaupal.announcement": {
    key: "chaupal.announcement",
    category: "chaupal",
    severity: "info",
    priority: "high",
    essential: false,
    preferenceKey: "announcements",
    labelHi: "महत्वपूर्ण प्रशासनिक घोषणा",
    labelEn: "Administrative announcement",
  },
  "chaupal.active_discussion": {
    key: "chaupal.active_discussion",
    category: "chaupal",
    severity: "info",
    priority: "low",
    essential: false,
    preferenceKey: "chaupalActivity",
    labelHi: "सक्रिय या महत्वपूर्ण चर्चा",
    labelEn: "Active discussion",
  },
  "chaupal.bookmark_activity": {
    key: "chaupal.bookmark_activity",
    category: "chaupal",
    severity: "info",
    priority: "low",
    essential: false,
    preferenceKey: "bookmarkActivity",
    labelHi: "बुकमार्क की गई चर्चा में गतिविधि",
    labelEn: "Bookmarked post activity",
  },

  // News & Article events
  "news.important": {
    key: "news.important",
    category: "news",
    severity: "info",
    priority: "high",
    essential: false,
    preferenceKey: "newsUpdates",
    labelHi: "महत्वपूर्ण समाचार घोषणा",
    labelEn: "Important news announcement",
  },
  "news.bookmark_updated": {
    key: "news.bookmark_updated",
    category: "news",
    severity: "info",
    priority: "low",
    essential: false,
    preferenceKey: "bookmarkActivity",
    labelHi: "बुकमार्क किए गए लेख में अपडेट",
    labelEn: "Bookmarked article updated",
  },
  "news.correction": {
    key: "news.correction",
    category: "news",
    severity: "warning",
    priority: "medium",
    essential: false,
    preferenceKey: "newsUpdates",
    labelHi: "प्रकाशित सुधार",
    labelEn: "Published correction",
  },
  "news.related_discussion": {
    key: "news.related_discussion",
    category: "news",
    severity: "info",
    priority: "low",
    essential: false,
    preferenceKey: "repostActivity",
    labelHi: "लेख से जुड़ी नई चौपाल चर्चा",
    labelEn: "Related Chaupal discussion",
  },
  "news.repost_discussion": {
    key: "news.repost_discussion",
    category: "news",
    severity: "info",
    priority: "low",
    essential: false,
    preferenceKey: "repostActivity",
    labelHi: "बुकमार्क लेख पर रीपोस्ट चर्चा",
    labelEn: "Repost discussion on article",
  },

  // Magazine events
  "magazine.issue_published": {
    key: "magazine.issue_published",
    category: "magazine",
    severity: "success",
    priority: "medium",
    essential: false,
    preferenceKey: "magazineUpdates",
    labelHi: "पत्रिका का नया अंक प्रकाशित",
    labelEn: "New magazine issue published",
  },
  "magazine.work_published": {
    key: "magazine.work_published",
    category: "magazine",
    severity: "info",
    priority: "low",
    essential: false,
    preferenceKey: "magazineUpdates",
    labelHi: "नई पत्रिका रचना प्रकाशित",
    labelEn: "New magazine work published",
  },
  "magazine.bookmark_updated": {
    key: "magazine.bookmark_updated",
    category: "magazine",
    severity: "info",
    priority: "low",
    essential: false,
    preferenceKey: "bookmarkActivity",
    labelHi: "बुकमार्क पत्रिका सामग्री अपडेट",
    labelEn: "Bookmarked magazine updated",
  },
  "magazine.related_discussion": {
    key: "magazine.related_discussion",
    category: "magazine",
    severity: "info",
    priority: "low",
    essential: false,
    preferenceKey: "repostActivity",
    labelHi: "पत्रिका पर चौपाल चर्चा",
    labelEn: "Magazine Chaupal discussion",
  },

  // Editorial workflow events
  "editorial.article_submitted": {
    key: "editorial.article_submitted",
    category: "editorial",
    severity: "info",
    priority: "medium",
    essential: false,
    preferenceKey: "editorialUpdates",
    staffOnly: true,
    labelHi: "नया लेख समीक्षा हेतु सबमिट",
    labelEn: "Article submitted for review",
  },
  "editorial.article_assigned": {
    key: "editorial.article_assigned",
    category: "editorial",
    severity: "info",
    priority: "medium",
    essential: true,
    staffOnly: true,
    labelHi: "लेख समीक्षा हेतु आवंटित",
    labelEn: "Article assigned to editor",
  },
  "editorial.review_completed": {
    key: "editorial.review_completed",
    category: "editorial",
    severity: "info",
    priority: "medium",
    essential: true,
    labelHi: "समीक्षा पूर्ण",
    labelEn: "Review completed",
  },
  "editorial.revision_requested": {
    key: "editorial.revision_requested",
    category: "editorial",
    severity: "warning",
    priority: "high",
    essential: true,
    labelHi: "संशोधन अनुरोध",
    labelEn: "Revision requested",
  },
  "editorial.feedback_received": {
    key: "editorial.feedback_received",
    category: "editorial",
    severity: "info",
    priority: "medium",
    essential: true,
    labelHi: "संपादकीय प्रतिक्रिया प्राप्त",
    labelEn: "Editorial feedback received",
  },
  "editorial.article_resubmitted": {
    key: "editorial.article_resubmitted",
    category: "editorial",
    severity: "info",
    priority: "medium",
    essential: false,
    preferenceKey: "editorialUpdates",
    staffOnly: true,
    labelHi: "संशोधित लेख पुनः सबमिट",
    labelEn: "Article resubmitted",
  },
  "editorial.article_approved": {
    key: "editorial.article_approved",
    category: "editorial",
    severity: "success",
    priority: "medium",
    essential: true,
    labelHi: "लेख स्वीकृत",
    labelEn: "Article approved",
  },
  "editorial.article_rejected": {
    key: "editorial.article_rejected",
    category: "editorial",
    severity: "error",
    priority: "high",
    essential: true,
    labelHi: "लेख अस्वीकृत",
    labelEn: "Article rejected",
  },
  "editorial.article_published": {
    key: "editorial.article_published",
    category: "editorial",
    severity: "success",
    priority: "high",
    essential: true,
    labelHi: "लेख प्रकाशित",
    labelEn: "Article published",
  },
  "editorial.article_archived": {
    key: "editorial.article_archived",
    category: "editorial",
    severity: "info",
    priority: "low",
    essential: true,
    labelHi: "लेख संग्रहीत",
    labelEn: "Article archived",
  },
  "editorial.magazine_submitted": {
    key: "editorial.magazine_submitted",
    category: "editorial",
    severity: "info",
    priority: "medium",
    essential: false,
    preferenceKey: "editorialUpdates",
    staffOnly: true,
    labelHi: "पत्रिका अंक समीक्षा हेतु सबमिट",
    labelEn: "Magazine issue submitted",
  },
  "editorial.magazine_approved": {
    key: "editorial.magazine_approved",
    category: "editorial",
    severity: "success",
    priority: "medium",
    essential: true,
    staffOnly: true,
    labelHi: "पत्रिका अंक स्वीकृत",
    labelEn: "Magazine issue approved",
  },
  "editorial.magazine_published": {
    key: "editorial.magazine_published",
    category: "editorial",
    severity: "success",
    priority: "high",
    essential: true,
    labelHi: "पत्रिका अंक प्रकाशित",
    labelEn: "Magazine issue published",
  },

  // Author events
  "author.submission_confirmed": {
    key: "author.submission_confirmed",
    category: "editorial",
    severity: "success",
    priority: "medium",
    essential: true,
    labelHi: "प्रविष्टि प्राप्ति की पुष्टि",
    labelEn: "Submission confirmed",
  },
  "author.content_discussion": {
    key: "author.content_discussion",
    category: "news",
    severity: "info",
    priority: "low",
    essential: false,
    preferenceKey: "repostActivity",
    labelHi: "आपके प्रकाशित लेख पर चौपाल चर्चा",
    labelEn: "Discussion on your published article",
  },

  // Account & Profile events
  "account.verified": {
    key: "account.verified",
    category: "account",
    severity: "success",
    priority: "medium",
    essential: true,
    labelHi: "खाता सत्यापित",
    labelEn: "Account verified",
  },
  "account.role_changed": {
    key: "account.role_changed",
    category: "account",
    severity: "info",
    priority: "high",
    essential: true,
    labelHi: "भूमिका अपडेट की गई",
    labelEn: "Role updated",
  },
  "account.status_changed": {
    key: "account.status_changed",
    category: "account",
    severity: "warning",
    priority: "high",
    essential: true,
    labelHi: "खाता स्थिति अपडेट",
    labelEn: "Account status changed",
  },
  "account.follow": {
    key: "account.follow",
    category: "account",
    severity: "info",
    priority: "low",
    essential: false,
    preferenceKey: "chaupalActivity",
    labelHi: "नया अनुयायी (चौपाल से बाहर)",
    labelEn: "New follower (outside Chaupal)",
  },

  // Security events
  "security.account_restricted": {
    key: "security.account_restricted",
    category: "security",
    severity: "warning",
    priority: "critical",
    essential: true,
    labelHi: "खाता प्रतिबंधित",
    labelEn: "Account restricted",
  },
  "security.account_restored": {
    key: "security.account_restored",
    category: "security",
    severity: "success",
    priority: "high",
    essential: true,
    labelHi: "खाता पुनः सक्रिय",
    labelEn: "Account restored",
  },
  "security.settings_changed": {
    key: "security.settings_changed",
    category: "security",
    severity: "info",
    priority: "high",
    essential: true,
    labelHi: "सुरक्षा सेटिंग में बदलाव",
    labelEn: "Security setting changed",
  },

  // Administration events
  "admin.new_report": {
    key: "admin.new_report",
    category: "administration",
    severity: "warning",
    priority: "high",
    essential: true,
    staffOnly: true,
    labelHi: "नई सामग्री रिपोर्ट",
    labelEn: "New content report",
  },
  "admin.new_room_proposal": {
    key: "admin.new_room_proposal",
    category: "administration",
    severity: "info",
    priority: "medium",
    essential: true,
    staffOnly: true,
    labelHi: "नया चर्चा कक्ष प्रस्ताव",
    labelEn: "New room proposal",
  },
  "admin.new_appeal": {
    key: "admin.new_appeal",
    category: "administration",
    severity: "warning",
    priority: "high",
    essential: true,
    staffOnly: true,
    labelHi: "नई मॉडरेशन अपील",
    labelEn: "New moderation appeal",
  },
  "admin.new_support_request": {
    key: "admin.new_support_request",
    category: "administration",
    severity: "info",
    priority: "medium",
    essential: true,
    staffOnly: true,
    labelHi: "नया सहायता अनुरोध",
    labelEn: "New support request",
  },
  "admin.user_registered": {
    key: "admin.user_registered",
    category: "administration",
    severity: "info",
    priority: "low",
    essential: true,
    staffOnly: true,
    labelHi: "नया सदस्य पंजीकृत",
    labelEn: "New member registered",
  },
  "admin.system_alert": {
    key: "admin.system_alert",
    category: "administration",
    severity: "warning",
    priority: "high",
    essential: true,
    staffOnly: true,
    labelHi: "प्रणाली सूचना",
    labelEn: "System alert",
  },
  "admin.contact_message": {
    key: "admin.contact_message",
    category: "administration",
    severity: "info",
    priority: "medium",
    essential: true,
    staffOnly: true,
    labelHi: "नया संपर्क संदेश",
    labelEn: "New contact message",
  },

  // Support & Complaint events
  "support.request_received": {
    key: "support.request_received",
    category: "support",
    severity: "success",
    priority: "medium",
    essential: true,
    labelHi: "सहायता अनुरोध प्राप्त",
    labelEn: "Support request received",
  },
  "support.request_under_review": {
    key: "support.request_under_review",
    category: "support",
    severity: "info",
    priority: "medium",
    essential: true,
    labelHi: "सहायता अनुरोध समीक्षाधीन",
    labelEn: "Support request under review",
  },
  "support.admin_response": {
    key: "support.admin_response",
    category: "support",
    severity: "info",
    priority: "high",
    essential: true,
    labelHi: "प्रशासन का उत्तर प्राप्त",
    labelEn: "Admin response received",
  },
  "support.appeal_received": {
    key: "support.appeal_received",
    category: "support",
    severity: "info",
    priority: "medium",
    essential: true,
    labelHi: "अपील प्राप्त",
    labelEn: "Appeal received",
  },
  "support.appeal_decision": {
    key: "support.appeal_decision",
    category: "support",
    severity: "info",
    priority: "high",
    essential: true,
    labelHi: "अपील पर निर्णय",
    labelEn: "Appeal decision",
  },
  "support.request_resolved": {
    key: "support.request_resolved",
    category: "support",
    severity: "success",
    priority: "medium",
    essential: true,
    labelHi: "सहायता अनुरोध सुलझाया गया",
    labelEn: "Support request resolved",
  },
  "support.request_closed": {
    key: "support.request_closed",
    category: "support",
    severity: "info",
    priority: "low",
    essential: true,
    labelHi: "सहायता अनुरोध बंद किया गया",
    labelEn: "Support request closed",
  },
};

export const UNIFIED_NOTIFICATION_CATEGORIES: {
  id: UnifiedNotificationCategory | "all" | "unread";
  labelHi: string;
  labelEn: string;
  staffOnly?: boolean;
}[] = [
  { id: "all", labelHi: "सभी", labelEn: "All" },
  { id: "unread", labelHi: "अपठित", labelEn: "Unread" },
  { id: "chaupal", labelHi: "चौपाल", labelEn: "Chaupal" },
  { id: "news", labelHi: "समाचार", labelEn: "News" },
  { id: "magazine", labelHi: "पत्रिका", labelEn: "Magazine" },
  { id: "editorial", labelHi: "संपादकीय", labelEn: "Editorial" },
  { id: "account", labelHi: "खाता", labelEn: "Account" },
  { id: "security", labelHi: "सुरक्षा", labelEn: "Security" },
  { id: "support", labelHi: "सहायता", labelEn: "Support" },
  { id: "administration", labelHi: "प्रशासन", labelEn: "Administration", staffOnly: true },
];

/** Map unified category → legacy pre-046 production `notifications.category` CHECK value. */
export function mapToLegacyCategory(cat: UnifiedNotificationCategory | string): "Editorial" | "Community" | "Security" | "System" | "Marketing" | "AI" {
  switch (cat) {
    case "news":
    case "magazine":
    case "editorial":
    case "articles":
      return "Editorial";
    case "chaupal":
    case "community":
      return "Community";
    case "security":
      return "Security";
    default:
      return "System";
  }
}

/** Map unified priority → legacy pre-046 production `notifications.priority` CHECK value. */
export function mapToLegacyPriority(priority: NotificationPriorityLevel | string): "Low" | "Normal" | "Urgent" {
  if (priority === "critical" || priority === "high") return "Urgent";
  if (priority === "low") return "Low";
  return "Normal";
}

/** Map unified category → post-046 `notifications.category` CHECK value. */
export function mapToPost046Category(
  cat: UnifiedNotificationCategory | string
): "articles" | "magazine" | "community" | "contact" | "users" | "system" | "banners" | "settings" {
  switch (cat) {
    case "news":
    case "editorial":
    case "articles":
      return "articles";
    case "magazine":
      return "magazine";
    case "chaupal":
    case "community":
      return "community";
    case "support":
    case "contact":
      return "contact";
    case "account":
    case "users":
      return "users";
    case "banners":
      return "banners";
    case "settings":
      return "settings";
    default:
      return "system";
  }
}

/** Normalize any stored category (legacy/post-046/metadata) into a unified category. */
export function normalizeUnifiedCategory(raw?: string | null, eventKey?: string | null): UnifiedNotificationCategory {
  if (eventKey && eventKey in NOTIFICATION_EVENT_REGISTRY) {
    return NOTIFICATION_EVENT_REGISTRY[eventKey as NotificationEventKey].category;
  }
  const lower = String(raw || "").trim().toLowerCase();
  if (lower === "chaupal" || lower === "community") return "chaupal";
  if (lower === "magazine") return "magazine";
  if (lower === "news" || lower === "articles") return "news";
  if (lower === "editorial") return "editorial";
  if (lower === "security") return "security";
  if (lower === "support" || lower === "contact") return "support";
  if (lower === "account" || lower === "users") return "account";
  if (lower === "administration" || lower === "system" || lower === "banners" || lower === "settings") {
    return "administration";
  }
  return "account";
}

/** Check whether a notification event should be delivered to a recipient given their preferences. */
export function shouldDeliverNotification(
  eventKey: NotificationEventKey,
  prefs?: Partial<NotificationPreferenceSettings> | null
): boolean {
  const def = NOTIFICATION_EVENT_REGISTRY[eventKey];
  if (!def) return false;
  if (def.essential) return true;

  const merged: NotificationPreferenceSettings = {
    ...DEFAULT_NOTIFICATION_PREFERENCES,
    ...(prefs || {}),
  };

  if (merged.inApp === false) return false;
  if (!def.preferenceKey) return true;

  // Backward compatibility with legacy keys (`community`, `comments`, `editorial`)
  if (def.preferenceKey === "chaupalActivity") {
    if (merged.chaupalActivity === false) return false;
    if (prefs && prefs.chaupalActivity === undefined && prefs.community === false) return false;
  }
  if (def.preferenceKey === "editorialUpdates") {
    if (merged.editorialUpdates === false) return false;
    if (prefs && prefs.editorialUpdates === undefined && prefs.editorial === false) return false;
  }

  return merged[def.preferenceKey] !== false;
}

/** Merge untrusted user-submitted preference payload safely against defaults. */
export function sanitizeNotificationPreferences(
  input: unknown
): NotificationPreferenceSettings {
  const obj = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const bool = (key: string, fallback: boolean) =>
    typeof obj[key] === "boolean" ? (obj[key] as boolean) : fallback;
  const digest = obj.digest === "daily" || obj.digest === "weekly" || obj.digest === "never"
    ? obj.digest
    : DEFAULT_NOTIFICATION_PREFERENCES.digest;

  const chaupalActivity = bool("chaupalActivity", bool("community", DEFAULT_NOTIFICATION_PREFERENCES.chaupalActivity));
  const editorialUpdates = bool("editorialUpdates", bool("editorial", DEFAULT_NOTIFICATION_PREFERENCES.editorialUpdates));

  return {
    inApp: bool("inApp", true),
    email: bool("email", false),
    digest,
    newsUpdates: bool("newsUpdates", DEFAULT_NOTIFICATION_PREFERENCES.newsUpdates),
    magazineUpdates: bool("magazineUpdates", DEFAULT_NOTIFICATION_PREFERENCES.magazineUpdates),
    chaupalActivity,
    bookmarkActivity: bool("bookmarkActivity", DEFAULT_NOTIFICATION_PREFERENCES.bookmarkActivity),
    repostActivity: bool("repostActivity", DEFAULT_NOTIFICATION_PREFERENCES.repostActivity),
    mentions: bool("mentions", DEFAULT_NOTIFICATION_PREFERENCES.mentions),
    announcements: bool("announcements", DEFAULT_NOTIFICATION_PREFERENCES.announcements),
    editorialUpdates,
    community: chaupalActivity,
    comments: chaupalActivity,
    editorial: editorialUpdates,
  };
}
