// Shows the newest version when online and the saved copy when offline or on a very slow connection.
const PREFIX = "utility-calculators-";
const CACHE = PREFIX + "5e7619a644b8";
const FILES = [
  "./annualized-returns/app.js",
  "./annualized-returns/",
  "./bet-calculator/app.js",
  "./bet-calculator/",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./",
  "./manifest.webmanifest"
];
const SLOW_MS = 4000;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((url) => new Request(url, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    (async () => {
      const cached = await caches.match(request, { ignoreSearch: true });
      const fresh = fetch(request.url, { cache: "no-cache" });
      if (!cached) return fresh;

      const slow = new Promise((resolve) => setTimeout(resolve, SLOW_MS, cached));
      const latest = fresh.then((response) => (response.ok ? response : cached)).catch(() => cached);
      return Promise.race([latest, slow]);
    })()
  );
});
