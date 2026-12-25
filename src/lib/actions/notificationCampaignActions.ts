"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { isUuid } from "@/lib/security/safe";
import { isWebPushConfigured, sanitizeNotificationText, sanitizeNotificationUrl } from "@/lib/notifications/webPush";
import { enqueueNotificationJob, processNotificationQueue } from "@/lib/server/notificationQueue";

async function requireNotificationManager() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!user) throw new Error("कृपया पहले लॉगिन करें।");

  const { data: profile } = await supabaseAdmin
    .from("profiles")
    .select("id, role, status")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || (profile.status || "active").toLowerCase() !== "active") {
    throw new Error("खाता सक्रिय नहीं है।");
  }
  const slug = (profile.role || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (!["founder", "co_founder", "admin", "super_admin", "editor_in_chief", "managing_editor"].includes(slug)) {
    throw new Error("आपको सूचना प्रबंधन की अनुमति नहीं है।");
  }
  return { user, roleSlug: slug };
}

export interface NotificationAdminOverview {
  pushConfigured: boolean;
  stats: {
    activeSubscriptions: number;
    registeredSubscribers: number;
    anonymousSubscribers: number;
    campaignsCreated: number;
    queuedJobs: number;
    acceptedCount: number;
    failedCount: number;
    expiredCount: number;
    clickCount: number;
  };
  campaigns: Array<{
    id: string;
    title: string;
    body: string;
    category: string;
    action_url: string;
    target_audience: string;
    priority: string;
    status: string;
    scheduled_at: string | null;
    sent_at: string | null;
    accepted_count: number;
    failed_count: number;
    expired_count: number;
    click_count: number;
    created_at: string;
  }>;
  rules: Array<{
    rule_key: string;
    label_hi: string;
    category: string;
    enabled: boolean;
    push_enabled: boolean;
    in_app_enabled: boolean;
    min_interval_minutes: number;
  }>;
  auditLogs: Array<{
    id: string;
    action: string;
    entity_type: string;
    entity_id: string | null;
    created_at: string;
  }>;
}

export async function getNotificationAdminOverview(): Promise<NotificationAdminOverview> {
  await requireNotificationManager();

  const [
    { count: activeSubscriptions },
    { count: registeredSubscribers },
    { count: anonymousSubscribers },
    { count: queuedJobs },
    { data: campaigns },
    { data: rules },
    { data: auditLogs },
  ] = await Promise.all([
    supabaseAdmin.from("push_subscriptions").select("id", { count: "exact", head: true }).eq("is_active", true),
    supabaseAdmin.from("push_subscriptions").select("id", { count: "exact", head: true }).eq("is_active", true).not("user_id", "is", null),
    supabaseAdmin.from("push_subscriptions").select("id", { count: "exact", head: true }).eq("is_active", true).is("user_id", null),
    supabaseAdmin.from("notification_delivery_jobs").select("id", { count: "exact", head: true }).eq("status", "queued"),
    supabaseAdmin
      .from("notification_campaigns")
      .select("id, title, body, category, action_url, target_audience, priority, status, scheduled_at, sent_at, accepted_count, failed_count, expired_count, click_count, created_at")
      .order("created_at", { ascending: false })
      .limit(40),
    supabaseAdmin
      .from("notification_rules")
      .select("rule_key, label_hi, category, enabled, push_enabled, in_app_enabled, min_interval_minutes")
      .order("rule_key", { ascending: true }),
    supabaseAdmin
      .from("notification_audit_logs")
      .select("id, action, entity_type, entity_id, created_at")
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  const campRows = campaigns || [];
  let acceptedCount = 0;
  let failedCount = 0;
  let expiredCount = 0;
  let clickCount = 0;
  for (const c of campRows) {
    acceptedCount += c.accepted_count || 0;
    failedCount += c.failed_count || 0;
    expiredCount += c.expired_count || 0;
    clickCount += c.click_count || 0;
  }

  return {
    pushConfigured: isWebPushConfigured(),
    stats: {
      activeSubscriptions: activeSubscriptions || 0,
      registeredSubscribers: registeredSubscribers || 0,
      anonymousSubscribers: anonymousSubscribers || 0,
      campaignsCreated: campRows.length,
      queuedJobs: queuedJobs || 0,
      acceptedCount,
      failedCount,
      expiredCount,
      clickCount,
    },
    campaigns: campRows,
    rules: rules || [],
    auditLogs: auditLogs || [],
  };
}

export async function createNotificationCampaign(input: {
  title: string;
  body: string;
  category: string;
  actionUrl: string;
  imageUrl?: string;
  targetAudience: "all_eligible" | "registered" | "anonymous" | "category" | "editorial" | "specific_users";
  channels: { in_app: boolean; push: boolean };
  priority: "low" | "normal" | "high" | "urgent";
  scheduledAt?: string | null;
  expiresAt?: string | null;
  sendImmediately?: boolean;
}): Promise<{ ok: boolean; campaignId?: string; message?: string }> {
  const { user } = await requireNotificationManager();

  const title = sanitizeNotificationText(input.title, 100);
  const body = sanitizeNotificationText(input.body, 220);
  const actionUrl = sanitizeNotificationUrl(input.actionUrl);
  if (!title || !body) {
    throw new Error("शीर्षक और विवरण आवश्यक हैं।");
  }

  const scheduledAt = input.scheduledAt ? new Date(input.scheduledAt).toISOString() : null;
  const expiresAt = input.expiresAt ? new Date(input.expiresAt).toISOString() : null;
  const isScheduled = Boolean(scheduledAt && new Date(scheduledAt).getTime() > Date.now());
  const status = isScheduled ? "scheduled" : input.sendImmediately ? "processing" : "draft";

  const { data: camp, error } = await supabaseAdmin
    .from("notification_campaigns")
    .insert({
      title,
      body,
      category: input.category || "announcements",
      action_url: actionUrl,
      image_url: input.imageUrl && /^https:\/\//i.test(input.imageUrl) ? input.imageUrl : null,
      target_audience: input.targetAudience || "all_eligible",
      channels: {
        in_app: Boolean(input.channels?.in_app),
        push: Boolean(input.channels?.push),
      },
      priority: input.priority || "normal",
      status,
      scheduled_at: isScheduled ? scheduledAt : null,
      expires_at: expiresAt,
      created_by: user.id,
      idempotency_key: `camp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    })
    .select("id")
    .single();

  if (error || !camp) {
    throw new Error(error?.message || "सूचना अभियान नहीं बनाया जा सका।");
  }

  await supabaseAdmin.from("notification_audit_logs").insert({
    actor_id: user.id,
    action: isScheduled ? "SCHEDULE_CAMPAIGN" : input.sendImmediately ? "SEND_CAMPAIGN" : "CREATE_DRAFT_CAMPAIGN",
    entity_type: "notification_campaign",
    entity_id: camp.id,
    details: { category: input.category, targetAudience: input.targetAudience },
  });

  if (input.sendImmediately && !isScheduled) {
    await enqueueNotificationJob({
      campaignId: camp.id,
      eventKey: "campaign.broadcast",
      dedupKey: `campaign_job_${camp.id}`,
      category: input.category || "announcements",
      payload: {
        title,
        body,
        url: actionUrl,
        image: input.imageUrl,
        priority: input.priority || "normal",
      },
      targetFilter: {
        audience: input.targetAudience || "all_eligible",
        inApp: Boolean(input.channels?.in_app),
        push: Boolean(input.channels?.push),
      },
    });
    const proc = await processNotificationQueue(5);
    revalidatePath("/admin/notifications");
    return {
      ok: true,
      campaignId: camp.id,
      message: `सूचना संसाधित हुई (इन-ऐप: ${proc.inAppSent}, पुश स्वीकृत: ${proc.pushAccepted})।`,
    };
  }

  revalidatePath("/admin/notifications");
  return {
    ok: true,
    campaignId: camp.id,
    message: isScheduled ? "सूचना निर्धारित कर दी गई है।" : "ड्राफ्ट सहेजा गया।",
  };
}

export async function cancelNotificationCampaign(campaignId: string): Promise<{ ok: boolean }> {
  const { user } = await requireNotificationManager();
  if (!isUuid(campaignId)) throw new Error("अमान्य ID।");

  await supabaseAdmin
    .from("notification_campaigns")
    .update({ status: "cancelled", updated_at: new Date().toISOString() })
    .eq("id", campaignId)
    .in("status", ["draft", "scheduled"]);

  await supabaseAdmin
    .from("notification_delivery_jobs")
    .update({ status: "cancelled" })
    .eq("campaign_id", campaignId)
    .eq("status", "queued");

  await supabaseAdmin.from("notification_audit_logs").insert({
    actor_id: user.id,
    action: "CANCEL_CAMPAIGN",
    entity_type: "notification_campaign",
    entity_id: campaignId,
  });

  revalidatePath("/admin/notifications");
  return { ok: true };
}

export async function updateNotificationRule(input: {
  ruleKey: string;
  enabled: boolean;
  pushEnabled: boolean;
  inAppEnabled: boolean;
  minIntervalMinutes: number;
}): Promise<{ ok: boolean }> {
  const { user } = await requireNotificationManager();

  await supabaseAdmin
    .from("notification_rules")
    .update({
      enabled: Boolean(input.enabled),
      push_enabled: Boolean(input.pushEnabled),
      in_app_enabled: Boolean(input.inAppEnabled),
      min_interval_minutes: Math.max(0, Math.min(1440, Math.floor(Number(input.minIntervalMinutes || 0)))),
      updated_by: user.id,
      updated_at: new Date().toISOString(),
    })
    .eq("rule_key", input.ruleKey);

  await supabaseAdmin.from("notification_audit_logs").insert({
    actor_id: user.id,
    action: "UPDATE_RULE",
    entity_type: "notification_rule",
    entity_id: input.ruleKey,
    details: { enabled: input.enabled, pushEnabled: input.pushEnabled, inAppEnabled: input.inAppEnabled },
  });

  revalidatePath("/admin/notifications");
  return { ok: true };
}

export async function runNotificationQueueNow() {
  await requireNotificationManager();
  const res = await processNotificationQueue(15);
  revalidatePath("/admin/notifications");
  return res;
}
