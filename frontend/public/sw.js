/* Dhrubik service worker.
 *
 * 1. Push: shows notifications sent by the backend.
 * 2. Offline: pages are always tried on the network first; if that fails the
 *    last cached copy is shown, then a static fallback page.
 *
 * Registered from app/layout.tsx. Must stay at the origin root.
 */

const PAGES = "pages-v1";
const SHELL = ["/offline", "/logo.svg", "/logo-mark.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL);
      // One failing asset must not block installation.
      await Promise.allSettled(SHELL.map((url) => cache.add(url)));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((n) => n.startsWith("pages-") && n !== PAGES).map((n) => caches.delete(n)));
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
