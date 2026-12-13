const CACHE_NAME = "tracki-rask-v5";
const APP_CACHE_PREFIX = "tracki-rask-";

const STATIC_FILES = [
  "./",
  "./index.html",
  "./blue.css",
  "./js/app.js",
  "./js/finance-tracker.js",
  "./js/vendor/supabase-js-2.119.0.js",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./service-worker.js",
];
const STATIC_PATHS = new Set(
  STATIC_FILES.map((file) => new URL(file, self.location.href).pathname),
);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_FILES))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames
            .filter(
              (cacheName) =>
                cacheName === "habitflow-v2" ||
                (cacheName.startsWith(APP_CACHE_PREFIX) &&
                  cacheName !== CACHE_NAME),
            )
            .map((cacheName) => caches.delete(cacheName)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  const requestUrl = new URL(event.request.url);
  if (requestUrl.origin !== self.location.origin) return;

  if (event.request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          return await fetch(event.request);
        } catch (error) {
          const cache = await caches.open(CACHE_NAME);
          const appShell = await cache.match(
            new URL("./index.html", self.location.href).href,
          );
          if (appShell) return appShell;
          throw error;
        }
      })(),
    );
    return;
  }

  const staticUrl = new URL(event.request.url);
  staticUrl.search = "";
  staticUrl.hash = "";
  if (!STATIC_PATHS.has(staticUrl.pathname)) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cachedResponse = await cache.match(staticUrl.href);
      if (cachedResponse) return cachedResponse;

      const response = await fetch(event.request);
      if (response.ok) {
        await cache.put(staticUrl.href, response.clone());
      }
      return response;
    })(),
  );
});
