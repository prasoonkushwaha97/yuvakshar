import * as webpush from "web-push";

export interface PushPayload {
  title: string;
  body: string;
  url: string;
  icon?: string;
  image?: string;
  tag?: string;
  priority?: "low" | "normal" | "high" | "urgent";
  campaignId?: string | null;
  jobId?: string | null;
  subscriptionId?: string | null;
  eventKey?: string | null;
}

export interface StoredPushSubscription {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

let vapidConfigured = false;

export function getVapidPublicKey(): string | null {
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  return key && key.length > 20 ? key : null;
}

export function isWebPushConfigured(): boolean {
  const pub = getVapidPublicKey();
  const priv = process.env.VAPID_PRIVATE_KEY?.trim();
  return Boolean(pub && priv && priv.length > 20);
}

function ensureVapidConfigured(): boolean {
  if (vapidConfigured) return true;
  const pub = getVapidPublicKey();
  const priv = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject = process.env.VAPID_SUBJECT?.trim() || "mailto:contact@yuvakshar.tech";
  if (!pub || !priv) return false;
  webpush.setVapidDetails(subject, pub, priv);
  vapidConfigured = true;
  return true;
}

export function sanitizeNotificationText(raw: string, maxLen = 200): string {
  return String(raw || "")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

export function sanitizeNotificationUrl(rawUrl: string | null | undefined): string {
  if (!rawUrl || typeof rawUrl !== "string") return "/";
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed.slice(0, 300);
  try {
    const parsed = new URL(trimmed);
    if (
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      (parsed.hostname === "www.yuvakshar.tech" || parsed.hostname === "yuvakshar.tech")
    ) {
      return `${parsed.pathname}${parsed.search}${parsed.hash}`.slice(0, 300);
    }
  } catch {
    // fallback to root
  }
  return "/";
}

export function renderNotificationTemplate(
  template: string,
  variables: Record<string, string | number | null | undefined>
): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key: string) => {
    const val = variables[key];
    return val !== undefined && val !== null ? sanitizeNotificationText(String(val), 180) : "";
  });
}

export async function sendWebPushNotification(
  sub: StoredPushSubscription,
  payload: PushPayload
): Promise<{
  status: "accepted" | "expired" | "failed" | "skipped";
  httpStatus?: number;
  error?: string;
}> {
  if (!ensureVapidConfigured()) {
    return { status: "skipped", error: "VAPID keys are not configured" };
  }

  const safePayload = JSON.stringify({
    title: sanitizeNotificationText(payload.title, 100) || "युवाक्षर",
    body: sanitizeNotificationText(payload.body, 220),
    url: sanitizeNotificationUrl(payload.url),
    icon: payload.icon && payload.icon.startsWith("/") ? payload.icon : "/favicon-192x192.png",
    image: payload.image && /^https:\/\//i.test(payload.image) ? payload.image : undefined,
    tag: payload.tag ? sanitizeNotificationText(payload.tag, 80) : undefined,
    priority: payload.priority || "normal",
    campaignId: payload.campaignId || null,
    jobId: payload.jobId || null,
    subscriptionId: sub.id,
    eventKey: payload.eventKey || null,
  });

  try {
    const res = await webpush.sendNotification(
      {
        endpoint: sub.endpoint,
        keys: {
          p256dh: sub.p256dh,
          auth: sub.auth,
        },
      },
      safePayload,
      {
        TTL: payload.priority === "urgent" ? 3600 : 86400,
        urgency: payload.priority === "urgent" || payload.priority === "high" ? "high" : "normal",
      }
    );
    return { status: "accepted", httpStatus: res.statusCode };
  } catch (err: unknown) {
    const statusCode =
      typeof err === "object" && err !== null && "statusCode" in err
        ? Number((err as { statusCode?: number }).statusCode)
        : undefined;
    const message = err instanceof Error ? err.message : "Push delivery error";
    if (statusCode === 404 || statusCode === 410) {
      return { status: "expired", httpStatus: statusCode, error: message };
    }
    return { status: "failed", httpStatus: statusCode, error: message.slice(0, 300) };
  }
}

export function computeBackoffMinutes(attempts: number): number {
  return Math.min(60, Math.pow(2, Math.max(0, attempts - 1)) * 5);
}
