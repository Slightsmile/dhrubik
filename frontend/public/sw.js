/* Dhrubik service worker.
 *
 * 1. Push: shows notifications sent by the backend.
 * 2. Offline: pages are always tried on the network first; if that fails the
 *    last cached copy is shown, then a static fallback page.
 *
 * Registered from app/layout.tsx. Must stay at the origin root.
 */

const PAGES = "pages-v1";
const STATIC = "static-v1";
const SHELL = [
  "/offline",
  "/logo.svg",
  "/logo-mark.svg",
  "/icon-192.png",
  "/icon-maskable-192.png",
  "/manifest.webmanifest",
];

/** Hashed build assets and icons never change under the same URL: cache-first. */
function isStaticAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    /\.(?:svg|png|ico|woff2?)$/.test(url.pathname)
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL);
      // One failing asset must not block installation.
      await Promise.allSettled(SHELL.map((url) => cache.add(url).catch(() => undefined)));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((n) => (n.startsWith("pages-") && n !== PAGES) || (n.startsWith("static-") && n !== STATIC))
          .map((n) => caches.delete(n)),
      );
      // New workers activate immediately and take over open tabs (updates apply
      // on the next navigation — an in-progress exam is never reloaded mid-way).
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  // Only handle our own origin; API calls are never cached.
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  // Static assets: cache-first so the exam shell (JS/CSS chunks, icons) opens
  // fast and still renders when the network drops mid-exam.
  if (isStaticAsset(url)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(STATIC);
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const response = await fetch(request);
          if (response.ok) cache.put(request, response.clone());
          return response;
        } catch {
          return cached || Response.error();
        }
      })(),
    );
    return;
  }

  // Navigations: network first, falling back to the cached copy, then /offline.
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(PAGES);
        try {
          const response = await fetch(request);
          // Keep only successful, non-redirected pages.
          if (response.ok) cache.put(request, response.clone());
          return response;
        } catch {
          const cached = await cache.match(request);
          return cached || (await cache.match("/offline")) || Response.error();
        }
      })(),
    );
    return;
  }
});

/** Payload shape sent by backend/src/services/notifications.ts. */
self.addEventListener("push", (event) => {
  /** @type {{ title?: string, body?: string, url?: string, tag?: string }} */
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    // Not JSON — show a generic notification below.
  }

  event.waitUntil(
    self.registration.showNotification(data.title || "Dhrubik", {
      body: data.body || "You have a new update.",
      icon: "/icon-maskable-192.png",
      badge: "/icon-monochrome-192.png",
      tag: data.tag || "dhrubik",
      data: { url: data.url || "/dashboard" },
    }),
  );
});

/** Open the app on the notification's page, reusing an existing window. */
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || "/dashboard", self.location.origin).href;

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const existing = windows.find((w) => "focus" in w);
      if (existing) {
        await existing.navigate(target);
        return existing.focus();
      }
      return self.clients.openWindow(target);
    })(),
  );
});
