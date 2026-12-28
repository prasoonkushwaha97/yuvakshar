"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { hasPermission } from "@/domains/users/permissions";
import { requireStepUpMfaIfEnrolled } from "@/lib/rbacService";
import { MFA_REQUIRED_CODE } from "@/lib/security/mfaError";
import { BoundedRateLimiter } from "@/lib/security/rateLimitCore";
import { isUuid, normalizeRoleSlug } from "@/lib/security/safe";
import { emitRoleNotification, emitUserNotification } from "@/lib/server/notificationEmitter";
import {
  CONSENT_PURPOSE_KEYS,
  PRIVACY_COMPLAINT_CATEGORIES,
  PRIVACY_POLICY_VERSION,
  PRIVACY_REQUEST_STATUSES,
  PRIVACY_REQUEST_TYPES,
  PRIVACY_STATUS_LABELS,
  canTransitionPrivacyStatus,
  exportPayloadToCsv,
  generatePrivacyReferenceCode,
  getPrivacyRequestMigrationMissingMessage,
  isCancellableByUser,
  isValidPrivacyEmail,
  sanitizePrivacyExportPayload,
  type ConsentPurposeKey,
  type PrivacyComplaintCategory,
  type PrivacyRequestStatus,
  type PrivacyRequestType,
} from "@/lib/privacy/privacyCore";

const privacySubmitLimiter = new BoundedRateLimiter(500);
const privacyExportLimiter = new BoundedRateLimiter(300);
const guestComplaintLimiter = new BoundedRateLimiter(500);

const PRIVACY_EXPORT_BUCKET = "privacy-exports";
const EXPORT_EXPIRY_HOURS = 24;
const SIGNED_URL_TTL_SECONDS = 300; // 5 minutes

export interface PrivacyRequestPublicDTO {
  id: string;
  reference_code: string;
  request_type: PrivacyRequestType;
  category: string | null;
  status: PrivacyRequestStatus;
  requester_name: string;
  requester_email: string;
  subject: string;
  description: string;
  target_reference: string | null;
  supporting_notes: string | null;
  identity_verified: boolean;
  public_response: string | null;
  rejection_reason: string | null;
  resolved_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PrivacyRequestAdminDTO extends PrivacyRequestPublicDTO {
  user_id: string | null;
  internal_notes: string | null;
  identity_verified_at: string | null;
  assigned_to: string | null;
  resolved_by: string | null;
  is_guest_submission: boolean;
}

export interface PrivacyRequestEventDTO {
  id: string;
  request_id: string;
  actor_role: string | null;
  event_type: string;
  from_status: string | null;
  to_status: string | null;
  message: string | null;
  is_internal?: boolean;
  created_at: string;
}

export interface PrivacyExportJobDTO {
  id: string;
  format: "json" | "csv";
  status: string;
  record_summary: Record<string, number>;
  expires_at: string;
  downloaded_at: string | null;
  created_at: string;
}

type ActionResult<T = undefined> = {
  ok: boolean;
  data?: T;
  code?: typeof MFA_REQUIRED_CODE | "MIGRATION_PENDING" | "FORBIDDEN" | "UNAUTHORIZED";
  error?: string;
  errorEn?: string;
};

const MIGRATION_PENDING_HI =
  "गोपनीयता अनुरोध डेटाबेस तालिकाएँ अभी सक्रिय नहीं की गई हैं (Migration 063)। कृपया प्रशासक से संपर्क करें।";
const MIGRATION_PENDING_EN =
  "Privacy request database tables are not yet active (Migration 063). Please contact the administrator.";

async function getAuthenticatedUserAndRole() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!user) return { user: null, role: null, name: null, email: null };

  const { data: profile } = await supabaseAdmin
    .from("profiles")
    .select("id, name, email, role")
    .eq("id", user.id)
    .maybeSingle();

  return {
    user,
    role: normalizeRoleSlug(profile?.role || "member"),
    name: (profile?.name as string | null) || user.email?.split("@")[0] || "User",
    email: (profile?.email as string | null) || user.email || "",
  };
}

function makeRefCode(): string {
  return generatePrivacyReferenceCode(crypto.randomBytes(6).toString("hex"));
}

async function safeLogPrivacyEvent(payload: {
  requestId: string;
  actorId: string | null;
  actorRole: string | null;
  eventType:
    | "submitted"
    | "status_changed"
    | "note_added"
    | "response_updated"
    | "identity_verified"
    | "export_generated"
    | "export_downloaded"
    | "cancelled";
  fromStatus?: string | null;
  toStatus?: string | null;
  message?: string | null;
  isInternal?: boolean;
}) {
  await supabaseAdmin
    .from("privacy_request_events")
    .insert({
      request_id: payload.requestId,
      actor_id: payload.actorId,
      actor_role: payload.actorRole,
      event_type: payload.eventType,
      from_status: payload.fromStatus || null,
      to_status: payload.toStatus || null,
      message: payload.message ? payload.message.slice(0, 1000) : null,
      is_internal: Boolean(payload.isInternal),
    })
    .then(
      () => {},
      () => {}
    );
}

/**
 * Returns the authenticated user's own privacy requests (strictly excluding internal_notes),
 * public timeline events, current consent states, and recent export jobs.
 */
export async function getMyPrivacyOverview(): Promise<
  ActionResult<{
    requests: PrivacyRequestPublicDTO[];
    eventsByRequest: Record<string, PrivacyRequestEventDTO[]>;
    consents: Record<ConsentPurposeKey, { granted: boolean; updatedAt: string | null }>;
    exports: PrivacyExportJobDTO[];
    role: string;
    isFounder: boolean;
    migrationPending: boolean;
  }>
> {
  const { user, role } = await getAuthenticatedUserAndRole();
  if (!user) {
    return { ok: false, code: "UNAUTHORIZED", error: "कृपया पहले लॉगिन करें।", errorEn: "Please sign in first." };
  }

  const defaultConsents = Object.fromEntries(
    CONSENT_PURPOSE_KEYS.map((k) => [k, { granted: k === "optional_email", updatedAt: null }])
  ) as Record<ConsentPurposeKey, { granted: boolean; updatedAt: string | null }>;

  try {
    const [reqRes, consentRes, exportRes] = await Promise.all([
      supabaseAdmin
        .from("privacy_requests")
        .select(
          "id, reference_code, request_type, category, status, requester_name, requester_email, subject, description, target_reference, supporting_notes, identity_verified, public_response, rejection_reason, resolved_at, cancelled_at, created_at, updated_at"
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(50),
      supabaseAdmin
        .from("user_consent_records")
        .select("purpose_key, granted, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(200),
      supabaseAdmin
        .from("privacy_export_jobs")
        .select("id, format, status, record_summary, expires_at, downloaded_at, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

    if (reqRes.error && getPrivacyRequestMigrationMissingMessage(reqRes.error)) {
      return {
        ok: true,
        data: {
          requests: [],
          eventsByRequest: {},
          consents: defaultConsents,
          exports: [],
          role: role || "member",
          isFounder: role === "founder",
          migrationPending: true,
        },
      };
    }

    if (reqRes.error) {
      return { ok: false, error: "डेटा लोड नहीं हो सका।", errorEn: "Failed to load privacy records." };
    }

    const requests = (reqRes.data || []) as PrivacyRequestPublicDTO[];
    const eventsByRequest: Record<string, PrivacyRequestEventDTO[]> = {};

    if (requests.length > 0) {
      const reqIds = requests.map((r) => r.id);
      const { data: evRows } = await supabaseAdmin
        .from("privacy_request_events")
        .select("id, request_id, actor_role, event_type, from_status, to_status, message, created_at")
        .in("request_id", reqIds)
        .eq("is_internal", false)
        .order("created_at", { ascending: false });

      for (const ev of (evRows || []) as PrivacyRequestEventDTO[]) {
        if (!eventsByRequest[ev.request_id]) eventsByRequest[ev.request_id] = [];
        eventsByRequest[ev.request_id].push(ev);
      }
    }

    const consents = { ...defaultConsents };
    const seenPurpose = new Set<string>();
    for (const row of consentRes.data || []) {
      const key = String(row.purpose_key) as ConsentPurposeKey;
      if (CONSENT_PURPOSE_KEYS.includes(key) && !seenPurpose.has(key)) {
        seenPurpose.add(key);
        consents[key] = { granted: Boolean(row.granted), updatedAt: String(row.created_at) };
      }
    }

    return {
      ok: true,
      data: {
        requests,
        eventsByRequest,
        consents,
        exports: (exportRes.data || []) as PrivacyExportJobDTO[],
        role: role || "member",
        isFounder: role === "founder",
        migrationPending: false,
      },
    };
  } catch (err) {
    if (getPrivacyRequestMigrationMissingMessage(err)) {
      return {
        ok: true,
        data: {
          requests: [],
          eventsByRequest: {},
          consents: defaultConsents,
          exports: [],
          role: role || "member",
          isFounder: role === "founder",
          migrationPending: true,
        },
      };
    }
    return { ok: false, error: "डेटा लोड करने में त्रुटि।", errorEn: "Error loading privacy overview." };
  }
}

/**
 * Submits a privacy request for the authenticated user.
 * Account deletion NEVER triggers an immediate destructive cascade; it creates a reviewable request.
 */
export async function submitPrivacyRequest(input: {
  requestType: PrivacyRequestType;
  category?: string;
  subject: string;
  description: string;
  targetReference?: string;
  supportingNotes?: string;
  confirmAccountDeletion?: boolean;
}): Promise<ActionResult<{ referenceCode: string; id: string }>> {
  const { user, role, name, email } = await getAuthenticatedUserAndRole();
  if (!user) {
    return { ok: false, code: "UNAUTHORIZED", error: "कृपया पहले लॉगिन करें।", errorEn: "Please sign in first." };
  }

  if (!PRIVACY_REQUEST_TYPES.includes(input.requestType)) {
    return { ok: false, error: "अमान्य अनुरोध प्रकार।", errorEn: "Invalid request type." };
  }

  const rl = privacySubmitLimiter.check(`priv:${user.id}`, 10, 60 * 60 * 1000);
  if (!rl.allowed) {
    return {
      ok: false,
      error: "बहुत अधिक अनुरोध भेजे गए। कृपया कुछ समय बाद पुनः प्रयास करें।",
      errorEn: "Too many privacy requests submitted. Please try again later.",
    };
  }

  const subject = (input.subject || "").trim().slice(0, 200);
  const description = (input.description || "").trim().slice(0, 3000);
  if (subject.length < 3 || description.length < 10) {
    return {
      ok: false,
      error: "कृपया स्पष्ट विषय और कम से कम 10 वर्णों का विवरण दर्ज करें।",
      errorEn: "Please provide a clear subject and a description of at least 10 characters.",
    };
  }

  // Account deletion safety guards
  if (input.requestType === "account_deletion") {
    if (role === "founder") {
      return {
        ok: false,
        error: "संस्थापक (Founder) खाता इस स्वयं-सेवा माध्यम से समाप्त नहीं किया जा सकता। कृपया औपचारिक शासन प्रक्रिया अपनाएँ।",
        errorEn: "Founder accounts cannot be terminated via self-service. Please follow formal governance handover.",
      };
    }
    if (!input.confirmAccountDeletion) {
      return {
        ok: false,
        error: "कृपया खाता समाप्ति के परिणामों की पुष्टि करें।",
        errorEn: "Please confirm you understand the account deletion procedure.",
      };
    }
    const { data: existing } = await supabaseAdmin
      .from("privacy_requests")
      .select("id, reference_code")
      .eq("user_id", user.id)
      .eq("request_type", "account_deletion")
      .in("status", ["submitted", "identity_verification_required", "under_review", "additional_info_required", "approved", "in_progress"])
      .limit(1)
      .maybeSingle();

    if (existing) {
      return {
        ok: false,
        error: `आपका खाता समाप्ति अनुरोध (${existing.reference_code}) पहले से सक्रिय है।`,
        errorEn: `You already have an active account deletion request (${existing.reference_code}).`,
      };
    }
  }

  const referenceCode = makeRefCode();
  const { data, error } = await supabaseAdmin
    .from("privacy_requests")
    .insert({
      reference_code: referenceCode,
      user_id: user.id,
      request_type: input.requestType,
      category: input.category ? input.category.trim().slice(0, 80) : null,
      status: "submitted",
      requester_name: name || "Member",
      requester_email: email || "",
      subject,
      description,
      target_reference: input.targetReference ? input.targetReference.trim().slice(0, 500) : null,
      supporting_notes: input.supportingNotes ? input.supportingNotes.trim().slice(0, 1000) : null,
      identity_verified: true, // Authenticated session user
      identity_verified_at: new Date().toISOString(),
      is_guest_submission: false,
    })
    .select("id, reference_code")
    .single();

  if (error) {
    if (getPrivacyRequestMigrationMissingMessage(error)) {
      return { ok: false, code: "MIGRATION_PENDING", error: MIGRATION_PENDING_HI, errorEn: MIGRATION_PENDING_EN };
    }
    return { ok: false, error: "अनुरोध दर्ज नहीं हो सका।", errorEn: "Could not submit privacy request." };
  }

  await safeLogPrivacyEvent({
    requestId: data.id,
    actorId: user.id,
    actorRole: role,
    eventType: "submitted",
    toStatus: "submitted",
    message: "अनुरोध सफलतापूर्वक प्राप्त हुआ।",
    isInternal: false,
  });

  // Safe notifications (ZERO sensitive personal details or export contents)
  await emitUserNotification(
    user.id,
    "info",
    "गोपनीयता अनुरोध प्राप्त हुआ",
    `आपका अनुरोध सफलतापूर्वक दर्ज किया गया है। संदर्भ संख्या: ${referenceCode}`,
    "medium",
    "system",
    "/settings/privacy"
  ).catch(() => {});

  await emitRoleNotification(["founder", "admin"], {
    eventKey: "admin.system_alert",
    title: "नया गोपनीयता अनुरोध",
    message: `संदर्भ संख्या ${referenceCode} समीक्षा हेतु प्रतीक्षित है।`,
    actionUrl: "/admin/users/privacy-requests",
  }).catch(() => {});

  revalidatePath("/settings/privacy");
  revalidatePath("/admin/users/privacy-requests");

  return { ok: true, data: { referenceCode: data.reference_code, id: data.id } };
}

/**
 * Allows the requester to cancel their own pending request.
 */
export async function cancelMyPrivacyRequest(requestId: string): Promise<ActionResult> {
  const { user, role } = await getAuthenticatedUserAndRole();
  if (!user) {
    return { ok: false, code: "UNAUTHORIZED", error: "कृपया पहले लॉगिन करें।", errorEn: "Please sign in first." };
  }
  if (!isUuid(requestId)) {
    return { ok: false, error: "अमान्य अनुरोध ID।", errorEn: "Invalid request ID." };
  }

  const { data: req, error } = await supabaseAdmin
    .from("privacy_requests")
    .select("id, user_id, status, reference_code")
    .eq("id", requestId)
    .maybeSingle();

  if (error || !req || req.user_id !== user.id) {
    return { ok: false, error: "अनुरोध नहीं मिला।", errorEn: "Request not found." };
  }

  if (!isCancellableByUser(req.status as PrivacyRequestStatus)) {
    return {
      ok: false,
      error: "इस स्थिति में अनुरोध निरस्त नहीं किया जा सकता।",
      errorEn: "This request cannot be cancelled in its current status.",
    };
  }

  const { error: updErr } = await supabaseAdmin
    .from("privacy_requests")
    .update({ status: "cancelled", cancelled_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("id", requestId)
    .eq("user_id", user.id);

  if (updErr) {
    return { ok: false, error: "अनुरोध निरस्त नहीं हो सका।", errorEn: "Failed to cancel request." };
  }

  await safeLogPrivacyEvent({
    requestId,
    actorId: user.id,
    actorRole: role,
    eventType: "cancelled",
    fromStatus: req.status,
    toStatus: "cancelled",
    message: "उपयोगकर्ता द्वारा अनुरोध निरस्त किया गया।",
    isInternal: false,
  });

  revalidatePath("/settings/privacy");
  revalidatePath("/admin/users/privacy-requests");
  return { ok: true };
}

/**
 * Records an explicit consent grant or withdrawal in the append-only ledger
 * and keeps user_settings notification preferences aligned where applicable.
 */
export async function updateMyConsentPreference(
  purposeKey: ConsentPurposeKey,
  granted: boolean
): Promise<ActionResult> {
  const { user } = await getAuthenticatedUserAndRole();
  if (!user) {
    return { ok: false, code: "UNAUTHORIZED", error: "कृपया पहले लॉगिन करें।", errorEn: "Please sign in first." };
  }
  if (!CONSENT_PURPOSE_KEYS.includes(purposeKey)) {
    return { ok: false, error: "अमान्य सहमति विकल्प।", errorEn: "Invalid consent option." };
  }

  const { error } = await supabaseAdmin.from("user_consent_records").insert({
    user_id: user.id,
    purpose_key: purposeKey,
    granted: Boolean(granted),
    source: granted ? "privacy_center" : "withdrawal_action",
    policy_version: PRIVACY_POLICY_VERSION,
  });

  if (error) {
    if (getPrivacyRequestMigrationMissingMessage(error)) {
      return { ok: false, code: "MIGRATION_PENDING", error: MIGRATION_PENDING_HI, errorEn: MIGRATION_PENDING_EN };
    }
    return { ok: false, error: "सहमति अद्यतन नहीं हो सकी।", errorEn: "Failed to update consent preference." };
  }

  // Sync consent state into user_settings so live services respect withdrawals immediately
  const { data: existingSettings } = await supabaseAdmin
    .from("user_settings")
    .select("notifications, privacy")
    .eq("id", user.id)
    .maybeSingle();

  const existingNotifs =
    existingSettings?.notifications && typeof existingSettings.notifications === "object"
      ? (existingSettings.notifications as Record<string, unknown>)
      : {};
  const existingPrivacy =
    existingSettings?.privacy && typeof existingSettings.privacy === "object"
      ? (existingSettings.privacy as Record<string, unknown>)
      : {};
  const existingConsents =
    existingPrivacy.consents && typeof existingPrivacy.consents === "object"
      ? (existingPrivacy.consents as Record<string, unknown>)
      : {};

  const patch: Record<string, unknown> = {
    privacy: {
      ...existingPrivacy,
      consents: {
        ...existingConsents,
        [purposeKey]: Boolean(granted),
      },
    },
    updated_at: new Date().toISOString(),
  };

  if (purposeKey === "optional_email") {
    patch.notifications = { ...existingNotifs, email: Boolean(granted) };
  } else if (purposeKey === "browser_push") {
    patch.notifications = { ...existingNotifs, push: Boolean(granted) };
    if (!granted) {
      // Deactivate stored browser push subscriptions on withdrawal (best-effort if table exists)
      await supabaseAdmin
        .from("push_subscriptions")
        .update({ is_active: false, updated_at: new Date().toISOString() })
        .eq("user_id", user.id)
        .then(
          () => {},
          () => {}
        );
    }
  }

  await supabaseAdmin
    .from("user_settings")
    .update(patch)
    .eq("id", user.id)
    .then(
      () => {},
      () => {}
    );

  revalidatePath("/settings/privacy");
  revalidatePath("/settings/notifications");
  return { ok: true };
}

/**
 * Generates an authorized, redacted personal data export in JSON or CSV,
 * stores it inside the private `privacy-exports` bucket, and returns a
 * short-lived signed download URL (5 minutes).
 * Protected by MFA step-up if enrolled.
 */
export async function generateMyPersonalDataExport(
  format: "json" | "csv" = "json"
): Promise<ActionResult<{ exportId: string; signedUrl: string; expiresAt: string; summary: Record<string, number> }>> {
  const { user } = await getAuthenticatedUserAndRole();
  if (!user) {
    return { ok: false, code: "UNAUTHORIZED", error: "कृपया पहले लॉगिन करें।", errorEn: "Please sign in first." };
  }

  const mfa = await requireStepUpMfaIfEnrolled();
  if (!mfa.ok) {
    return {
      ok: false,
      code: MFA_REQUIRED_CODE,
      error: mfa.errorHi || "डेटा निर्यात से पहले कृपया MFA सत्यापित करें।",
      errorEn: mfa.errorEn || "Please verify MFA before exporting personal data.",
    };
  }

  const rl = privacyExportLimiter.check(`exp:${user.id}`, 5, 60 * 60 * 1000);
  if (!rl.allowed) {
    return {
      ok: false,
      error: "प्रति घंटे अधिकतम 5 डेटा निर्यात किए जा सकते हैं। कृपया बाद में प्रयास करें।",
      errorEn: "Maximum 5 data exports per hour. Please try again later.",
    };
  }

  const safeFormat: "json" | "csv" = format === "csv" ? "csv" : "json";

  // Gather strictly eligible user-owned records (NEVER secrets, hashes, tokens, review_notes, or internal_notes)
  const [
    profileRes,
    settingsRes,
    articlesRes,
    postsRes,
    commentsRes,
    bookmarksRes,
    consentsRes,
    privacyReqsRes,
    loginHistRes,
    notifPrefsRes,
  ] = await Promise.all([
    supabaseAdmin
      .from("profiles")
      .select("id, name, username, email, bio, avatar_url, cover_url, location, website, role, created_at, updated_at")
      .eq("id", user.id)
      .maybeSingle(),
    supabaseAdmin
      .from("user_settings")
      .select("appearance, notifications, privacy, language, updated_at")
      .eq("id", user.id)
      .maybeSingle(),
    supabaseAdmin
      .from("articles")
      .select("id, title, slug, status, excerpt, created_at, updated_at")
      .eq("author_id", user.id)
      .order("created_at", { ascending: false })
      .limit(200),
    supabaseAdmin
      .from("community_posts")
      .select("id, title, content, status, created_at")
      .eq("author_id", user.id)
      .order("created_at", { ascending: false })
      .limit(200),
    supabaseAdmin
      .from("community_comments")
      .select("id, post_id, content, created_at")
      .eq("author_id", user.id)
      .order("created_at", { ascending: false })
      .limit(200),
    supabaseAdmin
      .from("bookmarks")
      .select("id, article_id, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(200),
    supabaseAdmin
      .from("user_consent_records")
      .select("purpose_key, granted, source, policy_version, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(200),
    supabaseAdmin
      .from("privacy_requests")
      .select("reference_code, request_type, category, status, subject, description, public_response, rejection_reason, created_at, resolved_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100),
    supabaseAdmin
      .from("user_login_history")
      .select("device_type, browser, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50),
    supabaseAdmin
      .from("notification_preferences")
      .select("preferences, updated_at")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  const rawPayload: Record<string, unknown> = {
    export_metadata: {
      generated_at: new Date().toISOString(),
      policy_version: PRIVACY_POLICY_VERSION,
      format: safeFormat,
      note: "Excludes password hashes, tokens, MFA secrets, recovery codes, confidential sources, and internal administrative notes.",
    },
    account: {
      id: user.id,
      email: user.email,
      email_confirmed_at: user.email_confirmed_at || null,
      created_at: user.created_at,
    },
    profile: profileRes.data || null,
    settings: settingsRes.data || null,
    notification_preferences: notifPrefsRes.error ? null : notifPrefsRes.data || null,
    articles: articlesRes.error ? [] : articlesRes.data || [],
    community_posts: postsRes.error ? [] : postsRes.data || [],
    comments: commentsRes.error ? [] : commentsRes.data || [],
    bookmarks: bookmarksRes.error ? [] : bookmarksRes.data || [],
    consent_history: consentsRes.error ? [] : consentsRes.data || [],
    privacy_requests: privacyReqsRes.error ? [] : privacyReqsRes.data || [],
    login_activity: loginHistRes.error ? [] : loginHistRes.data || [],
  };

  const sanitized = sanitizePrivacyExportPayload(rawPayload);
  const summary: Record<string, number> = {
    articles: Array.isArray(sanitized.articles) ? sanitized.articles.length : 0,
    community_posts: Array.isArray(sanitized.community_posts) ? sanitized.community_posts.length : 0,
    comments: Array.isArray(sanitized.comments) ? sanitized.comments.length : 0,
    bookmarks: Array.isArray(sanitized.bookmarks) ? sanitized.bookmarks.length : 0,
    consent_records: Array.isArray(sanitized.consent_history) ? sanitized.consent_history.length : 0,
    privacy_requests: Array.isArray(sanitized.privacy_requests) ? sanitized.privacy_requests.length : 0,
    login_activity: Array.isArray(sanitized.login_activity) ? sanitized.login_activity.length : 0,
  };

  const fileBody =
    safeFormat === "csv" ? exportPayloadToCsv(sanitized) : JSON.stringify(sanitized, null, 2);
  const contentType = safeFormat === "csv" ? "text/csv; charset=utf-8" : "application/json; charset=utf-8";
  const objectPath = `${user.id}/${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${safeFormat}`;
  const expiresAt = new Date(Date.now() + EXPORT_EXPIRY_HOURS * 60 * 60 * 1000).toISOString();

  const { error: uploadErr } = await supabaseAdmin.storage
    .from(PRIVACY_EXPORT_BUCKET)
    .upload(objectPath, Buffer.from(fileBody, "utf8"), { contentType, upsert: false });

  if (uploadErr) {
    if (getPrivacyRequestMigrationMissingMessage(uploadErr) || String(uploadErr.message || "").toLowerCase().includes("bucket")) {
      return { ok: false, code: "MIGRATION_PENDING", error: MIGRATION_PENDING_HI, errorEn: MIGRATION_PENDING_EN };
    }
    return {
      ok: false,
      error: "निजी संग्रहण में डेटा निर्यात फ़ाइल सहेजी नहीं जा सकी।",
      errorEn: "Failed to store data export in private storage.",
    };
  }

  const { data: job, error: jobErr } = await supabaseAdmin
    .from("privacy_export_jobs")
    .insert({
      user_id: user.id,
      format: safeFormat,
      storage_bucket: PRIVACY_EXPORT_BUCKET,
      storage_path: objectPath,
      status: "ready",
      record_summary: summary,
      expires_at: expiresAt,
    })
    .select("id")
    .single();

  if (jobErr || !job) {
    await supabaseAdmin.storage.from(PRIVACY_EXPORT_BUCKET).remove([objectPath]).catch(() => {});
    return { ok: false, error: "निर्यात अभिलेख सहेजा नहीं जा सका।", errorEn: "Could not record export job." };
  }

  const { data: signed, error: signErr } = await supabaseAdmin.storage
    .from(PRIVACY_EXPORT_BUCKET)
    .createSignedUrl(objectPath, SIGNED_URL_TTL_SECONDS, {
      download: `yuvakshar-personal-data-${new Date().toISOString().slice(0, 10)}.${safeFormat}`,
    });

  if (signErr || !signed?.signedUrl) {
    return { ok: false, error: "सुरक्षित डाउनलोड लिंक तैयार नहीं हो सका।", errorEn: "Could not create signed download link." };
  }

  revalidatePath("/settings/privacy");
  return { ok: true, data: { exportId: job.id, signedUrl: signed.signedUrl, expiresAt, summary } };
}

/**
 * Generates a fresh 5-minute signed download URL for an existing unexpired export owned by the caller.
 */
export async function getMyExportDownloadUrl(
  exportJobId: string
): Promise<ActionResult<{ signedUrl: string }>> {
  const { user } = await getAuthenticatedUserAndRole();
  if (!user) {
    return { ok: false, code: "UNAUTHORIZED", error: "कृपया पहले लॉगिन करें।", errorEn: "Please sign in first." };
  }
  if (!isUuid(exportJobId)) {
    return { ok: false, error: "अमान्य निर्यात ID।", errorEn: "Invalid export ID." };
  }

  const mfa = await requireStepUpMfaIfEnrolled();
  if (!mfa.ok) {
    return {
      ok: false,
      code: MFA_REQUIRED_CODE,
      error: mfa.errorHi || "डाउनलोड से पहले कृपया MFA सत्यापित करें।",
      errorEn: mfa.errorEn || "Please verify MFA before downloading.",
    };
  }

  const { data: job } = await supabaseAdmin
    .from("privacy_export_jobs")
    .select("id, user_id, storage_bucket, storage_path, format, expires_at, status")
    .eq("id", exportJobId)
    .maybeSingle();

  if (!job || job.user_id !== user.id || !job.storage_path) {
    return { ok: false, error: "निर्यात फ़ाइल नहीं मिली।", errorEn: "Export file not found." };
  }
  if (new Date(job.expires_at).getTime() < Date.now() || job.status === "expired") {
    return {
      ok: false,
      error: "इस निर्यात लिंक की समय-सीमा समाप्त हो गई है। कृपया नया निर्यात बनाएँ।",
      errorEn: "This export has expired. Please generate a new export.",
    };
  }

  const { data: signed, error } = await supabaseAdmin.storage
    .from(job.storage_bucket || PRIVACY_EXPORT_BUCKET)
    .createSignedUrl(job.storage_path, SIGNED_URL_TTL_SECONDS, {
      download: `yuvakshar-personal-data.${job.format || "json"}`,
    });

  if (error || !signed?.signedUrl) {
    return { ok: false, error: "डाउनलोड लिंक नहीं बन सका।", errorEn: "Could not generate download link." };
  }

  await supabaseAdmin
    .from("privacy_export_jobs")
    .update({ status: "downloaded", downloaded_at: new Date().toISOString() })
    .eq("id", exportJobId)
    .eq("user_id", user.id);

  return { ok: true, data: { signedUrl: signed.signedUrl } };
}

/**
 * Allows non-registered or registered individuals to file a privacy complaint or data rights request
 * without requiring account creation.
 */
export async function submitGuestPrivacyComplaint(input: {
  name: string;
  email: string;
  category: PrivacyComplaintCategory;
  subject: string;
  description: string;
}): Promise<ActionResult<{ referenceCode: string }>> {
  const name = (input.name || "").trim().slice(0, 120);
  const email = (input.email || "").trim().toLowerCase().slice(0, 254);
  const subject = (input.subject || "").trim().slice(0, 200);
  const description = (input.description || "").trim().slice(0, 3000);

  if (name.length < 2 || !isValidPrivacyEmail(email)) {
    return { ok: false, error: "कृपया मान्य नाम और ईमेल पता दर्ज करें।", errorEn: "Please enter a valid name and email." };
  }
  if (!PRIVACY_COMPLAINT_CATEGORIES.includes(input.category)) {
    return { ok: false, error: "अमान्य शिकायत श्रेणी।", errorEn: "Invalid complaint category." };
  }
  if (subject.length < 3 || description.length < 10) {
    return { ok: false, error: "कृपया विषय और विवरण दर्ज करें।", errorEn: "Please enter subject and description." };
  }

  const rl = guestComplaintLimiter.check(`guest:${email}`, 5, 60 * 60 * 1000);
  if (!rl.allowed) {
    return { ok: false, error: "बहुत अधिक अनुरोध भेजे गए। कृपया कुछ समय बाद प्रयास करें।", errorEn: "Too many submissions." };
  }

  const referenceCode = makeRefCode();
  const { data, error } = await supabaseAdmin
    .from("privacy_requests")
    .insert({
      reference_code: referenceCode,
      user_id: null,
      request_type: "privacy_complaint",
      category: input.category,
      status: "identity_verification_required",
      requester_name: name,
      requester_email: email,
      subject,
      description,
      identity_verified: false,
      is_guest_submission: true,
    })
    .select("id, reference_code")
    .single();

  if (error) {
    if (getPrivacyRequestMigrationMissingMessage(error)) {
      return { ok: false, code: "MIGRATION_PENDING", error: MIGRATION_PENDING_HI, errorEn: MIGRATION_PENDING_EN };
    }
    return { ok: false, error: "शिकायत दर्ज नहीं हो सकी।", errorEn: "Could not submit privacy complaint." };
  }

  await safeLogPrivacyEvent({
    requestId: data.id,
    actorId: null,
    actorRole: "guest",
    eventType: "submitted",
    toStatus: "identity_verification_required",
    message: "अतिथि गोपनीयता शिकायत प्राप्त हुई।",
    isInternal: false,
  });

  await emitRoleNotification(["founder", "admin"], {
    eventKey: "admin.system_alert",
    title: "नई गोपनीयता शिकायत",
    message: `संदर्भ संख्या ${referenceCode} समीक्षा हेतु प्रतीक्षित है।`,
    actionUrl: "/admin/users/privacy-requests",
  }).catch(() => {});

  revalidatePath("/admin/users/privacy-requests");
  return { ok: true, data: { referenceCode: data.reference_code } };
}

/**
 * ADMIN/FOUNDER ONLY — Lists privacy requests with filters and accurate status counts.
 * Editors and Members are strictly denied.
 */
export async function getAdminPrivacyRequests(filters?: {
  status?: string;
  requestType?: string;
  search?: string;
}): Promise<
  ActionResult<{
    requests: PrivacyRequestAdminDTO[];
    counts: Record<string, number>;
    migrationPending: boolean;
  }>
> {
  const { user, role } = await getAuthenticatedUserAndRole();
  if (!user) {
    return { ok: false, code: "UNAUTHORIZED", error: "लॉगिन आवश्यक है।", errorEn: "Sign in required." };
  }
  if (!hasPermission(role, "manage_privacy_requests")) {
    return {
      ok: false,
      code: "FORBIDDEN",
      error: "गोपनीयता अनुरोध देखने की अनुमति नहीं है।",
      errorEn: "You do not have permission to view privacy requests.",
    };
  }

  try {
    let query = supabaseAdmin
      .from("privacy_requests")
      .select(
        "id, reference_code, user_id, request_type, category, status, requester_name, requester_email, subject, description, target_reference, supporting_notes, identity_verified, identity_verified_at, public_response, rejection_reason, assigned_to, resolved_by, resolved_at, cancelled_at, is_guest_submission, created_at, updated_at"
      )
      .order("created_at", { ascending: false })
      .limit(200);

    if (filters?.status && filters.status !== "all" && PRIVACY_REQUEST_STATUSES.includes(filters.status as PrivacyRequestStatus)) {
      query = query.eq("status", filters.status);
    }
    if (filters?.requestType && filters.requestType !== "all" && PRIVACY_REQUEST_TYPES.includes(filters.requestType as PrivacyRequestType)) {
      query = query.eq("request_type", filters.requestType);
    }

    const [listRes, countRes] = await Promise.all([
      query,
      supabaseAdmin.from("privacy_requests").select("status").limit(1000),
    ]);

    if (listRes.error && getPrivacyRequestMigrationMissingMessage(listRes.error)) {
      return { ok: true, data: { requests: [], counts: { total: 0, pending: 0 }, migrationPending: true } };
    }
    if (listRes.error) {
      return { ok: false, error: "अनुरोध सूची लोड नहीं हुई।", errorEn: "Failed to load privacy requests." };
    }

    const rawRequests = listRes.data || [];
    const reqIds = rawRequests.map((r) => String(r.id));
    const notesByReqId = new Map<string, string | null>();
    if (reqIds.length > 0) {
      const { data: noteRows } = await supabaseAdmin
        .from("privacy_request_internal_notes")
        .select("request_id, internal_notes")
        .in("request_id", reqIds);
      for (const n of noteRows || []) {
        notesByReqId.set(String(n.request_id), (n.internal_notes as string | null) || null);
      }
    }

    let requests: PrivacyRequestAdminDTO[] = rawRequests.map((r) => ({
      ...(r as Omit<PrivacyRequestAdminDTO, "internal_notes">),
      internal_notes: notesByReqId.get(String(r.id)) ?? null,
    }));
    const q = (filters?.search || "").trim().toLowerCase();
    if (q) {
      requests = requests.filter(
        (r) =>
          r.reference_code.toLowerCase().includes(q) ||
          r.requester_name.toLowerCase().includes(q) ||
          r.requester_email.toLowerCase().includes(q) ||
          r.subject.toLowerCase().includes(q)
      );
    }

    const counts: Record<string, number> = { total: 0, pending: 0 };
    for (const row of countRes.data || []) {
      const s = String(row.status);
      counts.total += 1;
      counts[s] = (counts[s] || 0) + 1;
      if (["submitted", "identity_verification_required", "under_review", "additional_info_required", "approved", "in_progress"].includes(s)) {
        counts.pending += 1;
      }
    }

    return { ok: true, data: { requests, counts, migrationPending: false } };
  } catch (err) {
    if (getPrivacyRequestMigrationMissingMessage(err)) {
      return { ok: true, data: { requests: [], counts: { total: 0, pending: 0 }, migrationPending: true } };
    }
    return { ok: false, error: "त्रुटि हुई।", errorEn: "Unexpected error." };
  }
}

export async function getAdminPrivacyRequestEvents(
  requestId: string
): Promise<ActionResult<PrivacyRequestEventDTO[]>> {
  const { user, role } = await getAuthenticatedUserAndRole();
  if (!user || !hasPermission(role, "manage_privacy_requests")) {
    return { ok: false, code: "FORBIDDEN", error: "अनुमति नहीं है।", errorEn: "Forbidden." };
  }
  if (!isUuid(requestId)) return { ok: false, error: "अमान्य ID।", errorEn: "Invalid ID." };

  const { data, error } = await supabaseAdmin
    .from("privacy_request_events")
    .select("id, request_id, actor_role, event_type, from_status, to_status, message, is_internal, created_at")
    .eq("request_id", requestId)
    .order("created_at", { ascending: false });

  if (error) return { ok: false, error: "इतिहास लोड नहीं हुआ।", errorEn: "Could not load history." };
  return { ok: true, data: (data || []) as PrivacyRequestEventDTO[] };
}

/**
 * ADMIN/FOUNDER ONLY — Updates status, identity verification, public_response, and internal_notes.
 * Final resolutions require MFA step-up if enrolled.
 */
export async function updateAdminPrivacyRequest(input: {
  requestId: string;
  nextStatus: PrivacyRequestStatus;
  identityVerified?: boolean;
  publicResponse?: string;
  internalNotes?: string;
  rejectionReason?: string;
}): Promise<ActionResult> {
  const { user, role } = await getAuthenticatedUserAndRole();
  if (!user) {
    return { ok: false, code: "UNAUTHORIZED", error: "लॉगिन आवश्यक है।", errorEn: "Sign in required." };
  }
  if (!hasPermission(role, "manage_privacy_requests")) {
    return { ok: false, code: "FORBIDDEN", error: "अनुमति नहीं है।", errorEn: "Forbidden." };
  }
  if (!isUuid(input.requestId)) {
    return { ok: false, error: "अमान्य अनुरोध ID।", errorEn: "Invalid request ID." };
  }
  if (!PRIVACY_REQUEST_STATUSES.includes(input.nextStatus)) {
    return { ok: false, error: "अमान्य स्थिति।", errorEn: "Invalid status." };
  }

  const isSensitiveResolution =
    input.nextStatus === "completed" ||
    input.nextStatus === "partially_completed" ||
    input.nextStatus === "rejected" ||
    input.identityVerified === true;

  if (isSensitiveResolution) {
    const mfa = await requireStepUpMfaIfEnrolled();
    if (!mfa.ok) {
      return {
        ok: false,
        code: MFA_REQUIRED_CODE,
        error: mfa.errorHi || "इस कार्रवाई के लिए MFA सत्यापन आवश्यक है।",
        errorEn: mfa.errorEn || "MFA verification is required for this action.",
      };
    }
  }

  const { data: existing, error: fetchErr } = await supabaseAdmin
    .from("privacy_requests")
    .select("id, user_id, status, reference_code, identity_verified")
    .eq("id", input.requestId)
    .maybeSingle();

  if (fetchErr || !existing) {
    return { ok: false, error: "अनुरोध नहीं मिला।", errorEn: "Privacy request not found." };
  }

  if (!canTransitionPrivacyStatus(existing.status as PrivacyRequestStatus, input.nextStatus)) {
    return {
      ok: false,
      error: "यह स्थिति परिवर्तन मान्य नहीं है।",
      errorEn: `Invalid status transition from ${existing.status} to ${input.nextStatus}.`,
    };
  }

  const updatePayload: Record<string, unknown> = {
    status: input.nextStatus,
    updated_at: new Date().toISOString(),
  };

  if (typeof input.identityVerified === "boolean") {
    updatePayload.identity_verified = input.identityVerified;
    if (input.identityVerified && !existing.identity_verified) {
      updatePayload.identity_verified_at = new Date().toISOString();
    }
  }
  if (typeof input.publicResponse === "string") {
    updatePayload.public_response = input.publicResponse.trim().slice(0, 3000) || null;
  }
  if (typeof input.rejectionReason === "string") {
    updatePayload.rejection_reason = input.rejectionReason.trim().slice(0, 1500) || null;
  }
  if (["completed", "partially_completed", "rejected"].includes(input.nextStatus)) {
    updatePayload.resolved_by = user.id;
    updatePayload.resolved_at = new Date().toISOString();
  }

  const { error: updErr } = await supabaseAdmin
    .from("privacy_requests")
    .update(updatePayload)
    .eq("id", input.requestId);

  if (updErr) {
    return { ok: false, error: "अनुरोध अद्यतन नहीं हो सका।", errorEn: "Failed to update request." };
  }

  if (typeof input.internalNotes === "string") {
    const cleanNote = input.internalNotes.trim().slice(0, 3000) || null;
    await supabaseAdmin
      .from("privacy_request_internal_notes")
      .upsert(
        {
          request_id: input.requestId,
          internal_notes: cleanNote,
          updated_by: user.id,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "request_id" }
      );
  }

  if (existing.status !== input.nextStatus) {
    await safeLogPrivacyEvent({
      requestId: input.requestId,
      actorId: user.id,
      actorRole: role,
      eventType: "status_changed",
      fromStatus: existing.status,
      toStatus: input.nextStatus,
      message: `स्थिति बदलकर '${PRIVACY_STATUS_LABELS[input.nextStatus].hi}' की गई।`,
      isInternal: false,
    });
  }

  if (input.internalNotes && input.internalNotes.trim()) {
    await safeLogPrivacyEvent({
      requestId: input.requestId,
      actorId: user.id,
      actorRole: role,
      eventType: "note_added",
      message: "आंतरिक प्रशासनिक टिप्पणी अद्यतन की गई।",
      isInternal: true,
    });
  }

  if (existing.user_id && existing.status !== input.nextStatus) {
    const label = PRIVACY_STATUS_LABELS[input.nextStatus].hi;
    await emitUserNotification(
      existing.user_id,
      "info",
      "गोपनीयता अनुरोध अद्यतन",
      `आपके अनुरोध (${existing.reference_code}) की वर्तमान स्थिति: ${label}। विवरण के लिए गोपनीयता केंद्र देखें।`,
      "medium",
      "system",
      "/settings/privacy"
    ).catch(() => {});
  }

  revalidatePath("/admin/users/privacy-requests");
  revalidatePath("/settings/privacy");
  return { ok: true };
}
