const CACHE = "key-request-v114";
const FILES = ["./", "index.html", "app.css?v=100", "app.js?v=100", "manifest.webmanifest", "logo.png", "logo-white.png", "kos-title.png", "kos-title2.png", "logo-line.png",
  "va/jen.jpg", "va/stephen.jpg", "va/jordan.jpg", "va/cherry.jpg", "va/janette.jpg", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png"];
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
