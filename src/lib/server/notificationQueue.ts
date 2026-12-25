import { supabaseAdmin } from "@/lib/supabaseAdmin";
import {
  computeBackoffMinutes,
  isWebPushConfigured,
  sanitizeNotificationText,
  sanitizeNotificationUrl,
  sendWebPushNotification,
} from "@/lib/notifications/webPush";
import { emitNotificationEvent } from "@/lib/server/notificationEmitter";

export interface QueueProcessResult {
  campaignsTriggered: number;
  jobsProcessed: number;
  pushAccepted: number;
  pushFailed: number;
  pushExpired: number;
  inAppSent: number;
  pushConfigured: boolean;
}

/**
 * Checks whether a given automatic rule is enabled and respects its minimum interval.
 */
export async function checkNotificationRule(ruleKey: string): Promise<{
  enabled: boolean;
  pushEnabled: boolean;
  inAppEnabled: boolean;
  category: string;
}> {
  const { data } = await supabaseAdmin
    .from("notification_rules")
    .select("enabled, push_enabled, in_app_enabled, category")
    .eq("rule_key", ruleKey)
    .maybeSingle();

  if (!data) {
    return { enabled: true, pushEnabled: false, inAppEnabled: true, category: "announcements" };
  }
  return {
    enabled: Boolean(data.enabled),
    pushEnabled: Boolean(data.push_enabled),
    inAppEnabled: Boolean(data.in_app_enabled),
    category: String(data.category || "announcements"),
  };
}

/**
 * Enqueues a durable notification delivery job (idempotent via dedupKey).
 */
export async function enqueueNotificationJob(input: {
  campaignId?: string | null;
  eventKey: string;
  dedupKey: string;
  category: string;
  payload: {
    title: string;
    body: string;
    url: string;
    icon?: string;
    image?: string;
    priority?: "low" | "normal" | "high" | "urgent";
  };
  targetFilter: {
    audience: "all_eligible" | "registered" | "anonymous" | "category" | "editorial" | "specific_users";
    userIds?: string[];
    inApp?: boolean;
    push?: boolean;
  };
}): Promise<{ ok: boolean; jobId?: string; duplicate?: boolean }> {
  const { data, error } = await supabaseAdmin
    .from("notification_delivery_jobs")
    .insert({
      campaign_id: input.campaignId || null,
      event_key: input.eventKey,
      dedup_key: input.dedupKey,
      category: input.category,
      payload: {
        title: sanitizeNotificationText(input.payload.title, 100),
        body: sanitizeNotificationText(input.payload.body, 220),
        url: sanitizeNotificationUrl(input.payload.url),
        icon: input.payload.icon || "/favicon-192x192.png",
        image: input.payload.image || undefined,
        priority: input.payload.priority || "normal",
      },
      target_filter: input.targetFilter,
      status: "queued",
      attempts: 0,
      max_attempts: 3,
    })
    .select("id")
    .maybeSingle();

  if (error) {
    if (error.code === "23505") {
      return { ok: true, duplicate: true };
    }
    return { ok: false };
  }
  return { ok: true, jobId: data?.id };
}

/**
 * Processes due scheduled campaigns and queued notification delivery jobs.
 * Runs safely within serverless execution budgets with batching and exponential backoff.
 */
export async function processNotificationQueue(maxJobs = 10): Promise<QueueProcessResult> {
  const result: QueueProcessResult = {
    campaignsTriggered: 0,
    jobsProcessed: 0,
    pushAccepted: 0,
    pushFailed: 0,
    pushExpired: 0,
    inAppSent: 0,
    pushConfigured: isWebPushConfigured(),
  };

  const nowIso = new Date().toISOString();

  // 1. Move due scheduled campaigns into the delivery queue
  const { data: dueCampaigns } = await supabaseAdmin
    .from("notification_campaigns")
    .select("*")
    .eq("status", "scheduled")
    .lte("scheduled_at", nowIso)
    .limit(10);

  for (const camp of dueCampaigns || []) {
    if (camp.expires_at && new Date(camp.expires_at).getTime() < Date.now()) {
      await supabaseAdmin
        .from("notification_campaigns")
        .update({ status: "cancelled", last_error: "Expired before delivery" })
        .eq("id", camp.id);
      continue;
    }

    await supabaseAdmin
      .from("notification_campaigns")
      .update({ status: "processing", updated_at: nowIso })
      .eq("id", camp.id);

    await enqueueNotificationJob({
      campaignId: camp.id,
      eventKey: "campaign.broadcast",
      dedupKey: `campaign_job_${camp.id}`,
      category: camp.category || "announcements",
      payload: {
        title: camp.title,
        body: camp.body,
        url: camp.action_url || "/",
        icon: camp.icon_url || "/favicon-192x192.png",
        image: camp.image_url || undefined,
        priority: camp.priority || "normal",
      },
      targetFilter: {
        audience: camp.target_audience || "all_eligible",
        userIds: camp.target_user_ids || [],
        inApp: Boolean(camp.channels?.in_app),
        push: Boolean(camp.channels?.push),
      },
    });
    result.campaignsTriggered += 1;
  }

  // 2. Process queued delivery jobs ready for execution
  const { data: jobs } = await supabaseAdmin
    .from("notification_delivery_jobs")
    .select("*")
    .eq("status", "queued")
    .lte("next_retry_at", nowIso)
    .order("created_at", { ascending: true })
    .limit(maxJobs);

  for (const job of jobs || []) {
    const nextAttempt = (job.attempts || 0) + 1;
    await supabaseAdmin
      .from("notification_delivery_jobs")
      .update({ status: "processing", attempts: nextAttempt })
      .eq("id", job.id);

    try {
      const targetFilter = (job.target_filter || {}) as {
        audience?: string;
        userIds?: string[];
        inApp?: boolean;
        push?: boolean;
      };
      const payload = (job.payload || {}) as {
        title?: string;
        body?: string;
        url?: string;
        icon?: string;
        image?: string;
        priority?: "low" | "normal" | "high" | "urgent";
      };

      const audience = targetFilter.audience || "all_eligible";
      let totalTargets = 0;
      let jobAccepted = 0;
      let jobFailed = 0;
      let jobExpired = 0;

      // Resolve eligible registered users for in-app delivery
      if (targetFilter.inApp !== false && audience !== "anonymous") {
        let userQuery = supabaseAdmin
          .from("profiles")
          .select("id, role")
          .eq("status", "active")
          .limit(1000);

        if (audience === "editorial") {
          userQuery = userQuery.in("role", ["Founder", "Admin", "Editor", "Managing Editor", "Editor-in-Chief"]);
        } else if (audience === "specific_users" && Array.isArray(targetFilter.userIds) && targetFilter.userIds.length > 0) {
          userQuery = userQuery.in("id", targetFilter.userIds);
        }

        const { data: users } = await userQuery;
        if (users && users.length > 0) {
          totalTargets += users.length;
          for (const u of users) {
            const emitRes = await emitNotificationEvent({
              eventKey: "chaupal.announcement",
              recipientId: u.id,
              title: payload.title || "युवाक्षर सूचना",
              message: payload.body || "",
              actionUrl: payload.url || "/",
              dedupKey: `${job.dedup_key || job.id}_inapp_${u.id}`,
            }).catch(() => ({ success: false }));
            if (emitRes?.success) result.inAppSent += 1;
          }
        }
      }

      // Resolve active Web Push subscriptions
      if (targetFilter.push !== false && result.pushConfigured) {
        let subQuery = supabaseAdmin
          .from("push_subscriptions")
          .select("id, user_id, endpoint, p256dh, auth, categories")
          .eq("is_active", true)
          .limit(500);

        if (audience === "registered") {
          subQuery = subQuery.not("user_id", "is", null);
        } else if (audience === "anonymous") {
          subQuery = subQuery.is("user_id", null);
        } else if (audience === "specific_users" && Array.isArray(targetFilter.userIds) && targetFilter.userIds.length > 0) {
          subQuery = subQuery.in("user_id", targetFilter.userIds);
        }

        const { data: subs } = await subQuery;
        for (const sub of subs || []) {
          // Enforce category preference at server delivery stage
          const cats = (sub.categories || {}) as Record<string, boolean>;
          if (job.category && cats[job.category] === false) {
            continue;
          }
          totalTargets += 1;

          const sendRes = await sendWebPushNotification(
            { id: sub.id, endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
            {
              title: payload.title || "युवाक्षर",
              body: payload.body || "",
              url: payload.url || "/",
              icon: payload.icon,
              image: payload.image,
              priority: payload.priority,
              campaignId: job.campaign_id,
              jobId: job.id,
              eventKey: job.event_key,
            }
          );

          await supabaseAdmin.from("notification_delivery_logs").insert({
            job_id: job.id,
            campaign_id: job.campaign_id,
            subscription_id: sub.id,
            channel: "push",
            status: sendRes.status === "skipped" ? "skipped" : sendRes.status,
            http_status: sendRes.httpStatus || null,
            error_message: sendRes.error || null,
          });

          if (sendRes.status === "accepted") {
            jobAccepted += 1;
            result.pushAccepted += 1;
            await supabaseAdmin
              .from("push_subscriptions")
              .update({ last_used_at: new Date().toISOString(), failure_count: 0 })
              .eq("id", sub.id);
          } else if (sendRes.status === "expired") {
            jobExpired += 1;
            result.pushExpired += 1;
            await supabaseAdmin
              .from("push_subscriptions")
              .update({ is_active: false, last_error: sendRes.error || "Subscription expired" })
              .eq("id", sub.id);
          } else if (sendRes.status === "failed") {
            jobFailed += 1;
            result.pushFailed += 1;
          }
        }
      }

      await supabaseAdmin
        .from("notification_delivery_jobs")
        .update({
          status: "completed",
          processed_at: new Date().toISOString(),
          last_error: null,
        })
        .eq("id", job.id);

      if (job.campaign_id) {
        await supabaseAdmin
          .from("notification_campaigns")
          .update({
            status: "sent",
            sent_at: new Date().toISOString(),
            total_targets: totalTargets,
            accepted_count: jobAccepted,
            failed_count: jobFailed,
            expired_count: jobExpired,
            updated_at: new Date().toISOString(),
          })
          .eq("id", job.campaign_id);
      }

      result.jobsProcessed += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Queue processing error";
      const exhausted = nextAttempt >= (job.max_attempts || 3);
      const retryAt = new Date(Date.now() + computeBackoffMinutes(nextAttempt) * 60_000).toISOString();

      await supabaseAdmin
        .from("notification_delivery_jobs")
        .update({
          status: exhausted ? "failed" : "queued",
          next_retry_at: retryAt,
          last_error: msg.slice(0, 400),
        })
        .eq("id", job.id);

      if (exhausted && job.campaign_id) {
        await supabaseAdmin
          .from("notification_campaigns")
          .update({ status: "failed", last_error: msg.slice(0, 400) })
          .eq("id", job.campaign_id);
      }
    }
  }

  return result;
}
