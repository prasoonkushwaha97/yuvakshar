const CACHE_NAME = "yuvakshar-static-v2";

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
// Only cache-bust old `yuvakshar-v1` offline root snapshots safely.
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
