const CACHE_VERSION = "v3";
const CACHE_NAME = "aureva-fashion-" + CACHE_VERSION;

const CORE = [
  "/",
  "/shop",
  "/manifest.webmanifest",
  "/icons/aureva-192.svg",
  "/icons/aureva-512.svg"
];

const OFFLINE = () => new Response("Offline", {
  status: 503,
  statusText: "Offline",
  headers: { "Content-Type": "text/plain; charset=utf-8" }
});

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => Promise.allSettled(CORE.map(url => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key =>
          key.startsWith("aureva-fashion-") && key !== CACHE_NAME
        ).map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  if (
    event.request.method !== "GET" ||
    new URL(event.request.url).origin !== self.location.origin
  ) return;

  const network = fetch(event.request).then(response => {
    if (response && response.ok) {
      const copy = response.clone();
      return caches.open(CACHE_NAME)
        .then(cache => cache.put(event.request, copy))
        .then(() => response)
        .catch(() => response);
    }
    return response;
  });

  event.waitUntil(network.catch(() => {}));

  if (event.request.mode === "navigate") {
    event.respondWith(
      network.catch(() =>
        caches.match(event.request)
          .then(cached => cached || caches.match("/"))
          .then(cached => cached || OFFLINE())
      )
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return network.catch(() => OFFLINE());
    }).catch(() => OFFLINE())
  );
});