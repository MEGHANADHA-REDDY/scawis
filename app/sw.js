// Keeps the app shell on the device so Bolkar Fit opens and records fittings without internet.
// Bump VERSION when the file list changes; content changes are picked up by the network-first fetch.
const VERSION = "bolkar-fit-v8";
const SHELL = [
  "./",
  "./index.html",
  "./style.css",
  "./fonts.css",
  "./app.mjs",
  "./flow.mjs",
  "./card-link.mjs",
  "./fitting.mjs",
  "./history.mjs",
  "./jobs.mjs",
  "./orders.mjs",
  "./demo.mjs",
  "./language.mjs",
  "./playback.mjs",
  "./steps-te.wav",
  "./steps-hi.wav",
  "./manifest.webmanifest",
  "./icons/icon-180.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./fonts/Fraunces-400-latin.woff2",
  "./fonts/Hind-400-devanagari.woff2",
  "./fonts/Hind-400-latin.woff2",
  "./fonts/Hind-500-devanagari.woff2",
  "./fonts/Hind-500-latin.woff2",
  "./fonts/Hind-600-devanagari.woff2",
  "./fonts/Hind-600-latin.woff2",
  "./fonts/HindGuntur-400-latin.woff2",
  "./fonts/HindGuntur-400-telugu.woff2",
  "./fonts/HindGuntur-500-latin.woff2",
  "./fonts/HindGuntur-500-telugu.woff2",
  "./fonts/HindGuntur-600-latin.woff2",
  "./fonts/HindGuntur-600-telugu.woff2",
  "./fonts/IBMPlexMono-500-latin.woff2",
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== VERSION).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

// Network first, so a rebuilt app shows up straight away; the cached copy is the offline fallback.
// Speech (POST /api/speech) is never cached and fails quietly offline, as before.
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
  if (/\/steps-(te|hi)\.wav$/.test(new URL(request.url).pathname)) {
    event.respondWith(caches.match(request).then(hit => hit || fetch(request)));
    return;
  }
  // Give up on a hanging connection (weak signal) after 4 seconds and use the saved copy.
  const network = Promise.race([
    fetch(request),
    new Promise((_, reject) => setTimeout(() => reject(new Error("slow network")), 4000))
  ]);
  event.respondWith(
    network
      .then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(VERSION).then(cache => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request, { ignoreSearch: true })
        .then(hit => hit ?? (request.mode === "navigate" ? caches.match("./index.html") : Response.error())))
  );
});
