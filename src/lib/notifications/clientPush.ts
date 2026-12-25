"use client";

/**
 * Browser-side Web Push capability detection, subscription management,
 * iOS Home Screen guidance detection, and privacy-safe GA4 event hooks.
 */

export interface PushCapability {
  supported: boolean;
  permission: NotificationPermission | "unsupported";
  isIos: boolean;
  isStandalone: boolean;
  needsIosHomeScreenInstall: boolean;
}

export function trackNotificationEvent(eventName: string, params?: Record<string, string | number>) {
  if (typeof window === "undefined") return;
  try {
    const w = window as unknown as { gtag?: (...args: unknown[]) => void };
    if (typeof w.gtag === "function") {
      w.gtag("event", eventName, params || {});
    }
  } catch {
    // Analytics must never break notifications
  }
}

export function detectPushCapability(): PushCapability {
  if (typeof window === "undefined") {
    return {
      supported: false,
      permission: "unsupported",
      isIos: false,
      isStandalone: false,
      needsIosHomeScreenInstall: false,
    };
  }

  const ua = navigator.userAgent || "";
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const isStandalone =
    window.matchMedia?.("(display-mode: standalone)").matches ||
    Boolean((navigator as unknown as { standalone?: boolean }).standalone);
  const hasApi =
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window;

  return {
    supported: hasApi,
    permission: hasApi ? Notification.permission : "unsupported",
    isIos,
    isStandalone,
    needsIosHomeScreenInstall: isIos && !isStandalone,
  };
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const buffer = new ArrayBuffer(raw.length);
  const output = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i += 1) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

export async function getActiveBrowserSubscription(): Promise<PushSubscription | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) {
    return null;
  }
  try {
    const reg = await navigator.serviceWorker.ready;
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function subscribeBrowserToPush(options?: {
  categories?: Record<string, boolean>;
  deviceLabel?: string;
}): Promise<{ ok: boolean; error?: string; needsPermission?: boolean }> {
  const cap = detectPushCapability();
  if (!cap.supported) {
    return {
      ok: false,
      error: cap.needsIosHomeScreenInstall
        ? "iPhone/iPad पर सूचनाएँ पाने के लिए पहले युवाक्षर को 'Home Screen' पर जोड़ें।"
        : "आपका ब्राउज़र Web Push सूचनाओं का समर्थन नहीं करता।",
    };
  }

  const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  if (!vapidKey) {
    return {
      ok: false,
      error: "पुश सूचना सेवा अभी सर्वर कॉन्फ़िगरेशन की प्रतीक्षा में है।",
    };
  }

  let permission = Notification.permission;
  if (permission === "default") {
    permission = await Notification.requestPermission();
  }

  if (permission === "granted") {
    trackNotificationEvent("notification_permission_granted");
  } else {
    trackNotificationEvent("notification_permission_denied");
    return {
      ok: false,
      needsPermission: true,
      error: "ब्राउज़र में सूचना अनुमति अवरुद्ध है। कृपया ब्राउज़र सेटिंग्स से इसे चालू करें।",
    };
  }

  try {
    const reg = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey),
      });
    }

    const res = await fetch("/api/notifications/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subscription: sub.toJSON(),
        categories: options?.categories,
        deviceLabel: options?.deviceLabel || inferDeviceLabel(),
      }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      return { ok: false, error: data.error || "सब्सक्रिप्शन सुरक्षित नहीं हो सका।" };
    }

    trackNotificationEvent("notification_subscription_created");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "पुश सूचनाएँ चालू करने में त्रुटि हुई।",
    };
  }
}

export async function unsubscribeBrowserFromPush(): Promise<{ ok: boolean }> {
  try {
    const sub = await getActiveBrowserSubscription();
    if (sub) {
      const endpoint = sub.endpoint;
      await sub.unsubscribe().catch(() => {});
      await fetch("/api/notifications/push/subscribe", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint }),
      }).catch(() => {});
    }
    trackNotificationEvent("notification_subscription_removed");
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

function inferDeviceLabel(): string {
  if (typeof navigator === "undefined") return "वेब ब्राउज़र";
  const ua = navigator.userAgent || "";
  if (/Android/i.test(ua)) return "Android ब्राउज़र";
  if (/iPhone|iPad/i.test(ua)) return "iOS Home Screen ऐप";
  if (/Mac/i.test(ua)) return "macOS ब्राउज़र";
  if (/Windows/i.test(ua)) return "Windows ब्राउज़र";
  if (/Linux/i.test(ua)) return "Linux ब्राउज़र";
  return "वेब ब्राउज़र";
}
