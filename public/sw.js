const CACHE_NAME = "yuvakshar-static-v3";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) =>
      Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      )
    )
  );
  self.clients.claim();
});

// Pass through navigation requests to network so private/auth/fresh news HTML is never served stale.
self.addEventListener("fetch", (event) => {
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(() =>
        new Response(
          '<!doctype html><html lang="hi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>युवाक्षर — ऑफ़लाइन</title></head><body style="font-family:sans-serif;text-align:center;padding:3rem 1rem"><h1>इंटरनेट कनेक्शन उपलब्ध नहीं है</h1><p>कृपया अपना कनेक्शन जाँचकर पुनः प्रयास करें।</p></body></html>',
          { headers: { "Content-Type": "text/html; charset=utf-8" } }
        )
      )
    );
  }
});

// Validate destination URLs so push clicks never navigate to unsafe schemes or external phishing hosts
function resolveSafeUrl(rawUrl) {
  try {
    if (!rawUrl || typeof rawUrl !== "string") return "/";
    if (rawUrl.startsWith("/") && !rawUrl.startsWith("//")) return rawUrl;
    const parsed = new URL(rawUrl, self.location.origin);
    if (parsed.origin === self.location.origin && (parsed.protocol === "https:" || parsed.protocol === "http:")) {
      return parsed.pathname + parsed.search + parsed.hash;
    }
  } catch {
    // ignore invalid URL
  }
  return "/";
}

// Standards-based Web Push handler
self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { title: "युवाक्षर", body: event.data ? event.data.text() : "" };
  }

  const title = typeof payload.title === "string" && payload.title.trim() ? payload.title.slice(0, 100) : "युवाक्षर";
  const body = typeof payload.body === "string" ? payload.body.slice(0, 240) : "";
  const url = resolveSafeUrl(payload.url || payload.actionUrl || "/");
  const icon = typeof payload.icon === "string" && payload.icon.startsWith("/") ? payload.icon : "/favicon-192x192.png";
  const badge = "/favicon-72x72.png";
  const image = typeof payload.image === "string" && /^https:\/\//i.test(payload.image) ? payload.image : undefined;
  const tag = typeof payload.tag === "string" ? payload.tag.slice(0, 80) : `yuvakshar-${payload.campaignId || payload.eventKey || "general"}`;

  const options = {
    body,
    icon,
    badge,
    image,
    tag,
    renotify: Boolean(payload.renotify),
    requireInteraction: payload.priority === "urgent",
    lang: "hi-IN",
    data: {
      url,
      campaignId: payload.campaignId || null,
      jobId: payload.jobId || null,
      subscriptionId: payload.subscriptionId || null,
      eventKey: payload.eventKey || null,
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// Notification click -> record click analytics + focus or open deep link
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const targetUrl = resolveSafeUrl(data.url || "/");

  const trackClick = fetch("/api/notifications/click", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      campaignId: data.campaignId || null,
      jobId: data.jobId || null,
      subscriptionId: data.subscriptionId || null,
      eventKey: data.eventKey || null,
    }),
  }).catch(() => {});

  const openWindow = self.clients
    .matchAll({ type: "window", includeUncontrolled: true })
    .then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client && client.url.startsWith(self.location.origin)) {
          if ("navigate" in client) client.navigate(targetUrl).catch(() => {});
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    });

  event.waitUntil(Promise.all([trackClick, openWindow]));
});

// Automatic reconciliation when browser rotates push subscription endpoint
self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    self.registration.pushManager
      .subscribe(event.oldSubscription?.options || { userVisibleOnly: true })
      .then((newSub) =>
        fetch("/api/notifications/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            subscription: newSub.toJSON(),
            oldEndpoint: event.oldSubscription?.endpoint || null,
          }),
        })
      )
      .catch(() => {})
  );
});
