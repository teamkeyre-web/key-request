const CACHE = "key-request-v202";
const FILES = ["./", "index.html", "app.css?v=100", "app.js?v=100", "manifest.webmanifest", "logo.png", "logo-white.png", "kos-title.png", "kos-title2.png", "logo-line.png",
  "va/jen.jpg", "va/stephen.jpg", "va/jordan.jpg", "va/cherry.jpg", "va/janette.jpg", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png", "icons/alert-192.png", "icons/badge2-96.png"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
  self.skipWaiting();
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(fetch(e.request, { cache: "no-cache" }).catch(() => caches.match(e.request))); // always check the server so a new version is never held back by the browser cache
});
/* Phone notifications: always show one (iPhone stops them if we do not), and a tap opens Needs attention. */
self.addEventListener("push", e => {
  let d = {}; try { d = e.data.json(); } catch (x) { }
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.t || "KEY Phone App", { body: d.b || "Something needs your attention.", tag: d.g || "key", icon: "icons/alert-192.png", badge: "icons/badge2-96.png" }),
    d.n && self.navigator.setAppBadge ? self.navigator.setAppBadge(d.n).catch(() => { }) : 0]));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => { const c = cs[0]; if (!c) return self.clients.openWindow("./#/attention"); c.postMessage({ open: 1 }); return c.focus(); }));
});