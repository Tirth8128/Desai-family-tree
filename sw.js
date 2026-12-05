/* Desai Vahi — offline cache
   Bump CACHE when you publish changes so phones pick them up. */
const CACHE = "desai-vahi-v11";

/* The app shell, served from our own domain. */
const FILES = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable.png",
  "./apple-touch-icon.png"
];

/* The page cannot run without these. They come from a CDN, so they are a
   different origin — but every URL is pinned to an exact version and never
   changes, which makes them safe to serve cache-first and essential to cache
   if "works with no signal" is to mean anything. Without this the app opens
   offline to a blank screen: the shell loads and React never arrives. */
const CDN = [
  "cdnjs.cloudflare.com",
  "fonts.googleapis.com",
  "fonts.gstatic.com"
];

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(FILES))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;

  const url = new URL(e.request.url);
  const sameOrigin = url.origin === self.location.origin;
  const isCdn = CDN.includes(url.hostname);
  if (!sameOrigin && !isCdn) return;

  /* Pinned CDN files: cache first. They never change, so there is no reason
     to wait on the network, and this is what makes the app usable offline. */
  if (isCdn) {
    e.respondWith(
      caches.match(e.request).then(hit =>
        hit || fetch(e.request).then(res => {
          if (res && (res.ok || res.type === "opaque")) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
          }
          return res;
        })
      )
    );
    return;
  }

  /* Our own files: network first, so edits show up as soon as there's signal,
     falling back to the cached copy on a plane or with no bars. */
  e.respondWith(
    fetch(e.request)
      .then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() =>
        caches.match(e.request).then(hit => hit || caches.match("./index.html"))
      )
  );
});
