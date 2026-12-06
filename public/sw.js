const CACHE_NAME = "offline-content-v1";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

function isCacheableStudyRequest(url) {
  return (
    /^\/api\/study\/topic\/[^/]+$/.test(url.pathname) ||
    /^\/api\/study\/chapter\/[^/]+$/.test(url.pathname) ||
    /^\/study\/[^/]+(\/[^/]+)?$/.test(url.pathname)
  );
}

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);
  if (!isCacheableStudyRequest(url)) return;

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const clone = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type !== "CACHE_URLS") return;
  const urls = event.data.urls;
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      for (const url of urls) {
        try {
          const response = await fetch(url);
          if (response.ok) await cache.put(url, response);
        } catch {
          // best-effort: skip URLs that fail while offline caching is in progress
        }
      }
      const client = await self.clients.get(event.source.id);
      client?.postMessage({ type: "CACHE_URLS_DONE" });
    })
  );
});
