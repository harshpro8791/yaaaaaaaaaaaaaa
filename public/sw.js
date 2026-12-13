/* Habits service worker: offline app shell, background push, notifications. */
const SHELL = "habits-shell-v3";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("habits-shell-") && k !== SHELL).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function isStatic(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/images/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.webmanifest"
  );
}

// Offline app shell: page = network first (cache fallback), static files = cache first.
// API data is never cached here — the app keeps its own on-device copy.
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(SHELL).then((cache) => cache.put("/", copy));
          }
          return res;
        })
        .catch(() => caches.match("/").then((hit) => hit || Response.error())),
    );
    return;
  }

  if (isStatic(url)) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(SHELL).then((cache) => cache.put(req, copy));
            }
            return res;
          }),
      ),
    );
  }
});

function show(data) {
  const isAlarm = data.tag === "alarm";
  return self.registration.showNotification(data.title || "habits.", {
    body: data.body || "",
    icon: data.icon || "/icons/icon-192.png",
    badge: "/icons/badge-72.png",
    tag: data.tag || "habits",
    renotify: true,
    requireInteraction: Boolean(data.requireInteraction),
    vibrate: isAlarm ? [600, 250, 600, 250, 900] : [80, 40, 80],
    data: { url: data.url || "/" },
  });
}

// Server push (works while the app is closed on Chrome / installed PWA / TWA).
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { title: "habits.", body: event.data ? event.data.text() : "" };
  }
  event.waitUntil(show(data));
});

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "show-notification") event.waitUntil(show(data));
  // The page hands over every asset it loaded so the app can open offline.
  if (data.type === "precache" && Array.isArray(data.urls)) {
    event.waitUntil(
      caches.open(SHELL).then((cache) =>
        Promise.all(
          data.urls.map((u) =>
            cache.match(u).then((hit) =>
              hit ? null : fetch(u, { credentials: "same-origin" }).then((res) => (res.ok ? cache.put(u, res) : null)).catch(() => null),
            ),
          ),
        ),
      ),
    );
  }
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ("focus" in client) {
          if (url !== "/" && "navigate" in client) client.navigate(url);
          return client.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
