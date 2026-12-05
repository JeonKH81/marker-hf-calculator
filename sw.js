// MARKER-HF calculator service worker: caches the app shell for offline use.
// The calculation is embedded in index.html, so no network is needed after the first visit.
// Cache names carry the "markerhf-" prefix; on activation only older "markerhf-" app caches are removed,
// so other calculators served from the same github.io address keep their offline copies.
var PREFIX = "markerhf-";
var CACHE = PREFIX + "v1.1.0";
var FONTS = PREFIX + "fonts-v1";
var FONT_HOST = "https://cdn.jsdelivr.net";
var FONT_PATH = "/gh/orioncactus/pretendard@";
var FILES = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "assets/echo.jpg",
  "icons/icon.svg",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/maskable-192.png",
  "icons/maskable-512.png"
];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf(PREFIX) === 0 && k !== CACHE && k !== FONTS; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

// The page sends the font URLs it fetched before this worker was in control.
self.addEventListener("message", function (e) {
  var urls = (e.data && e.data.fonts) || [];
  urls = urls.filter(function (u) { return typeof u === "string" && u.indexOf(FONT_HOST + FONT_PATH) === 0; });
  e.waitUntil(caches.open(FONTS).then(function (c) {
    return Promise.all(urls.map(function (u) {
      return c.match(u).then(function (hit) {
        return hit || fetch(u, { mode: "cors" }).then(function (res) { if (res.ok) return c.put(u, res); }).catch(function () {});
      });
    }));
  }));
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);

  // Font: cache first; if the network fails the page simply falls back to system fonts.
  if (url.origin === FONT_HOST && url.pathname.indexOf(FONT_PATH) === 0) {
    e.respondWith(caches.open(FONTS).then(function (c) {
      return c.match(req).then(function (hit) {
        return hit || fetch(req).then(function (res) {
          if (res.ok || res.type === "opaque") c.put(req, res.clone());
          return res;
        }).catch(function () { return Response.error(); });
      });
    }));
    return;
  }

  // App files: from this calculator's own cache first, then network; only same-origin requests.
  if (url.origin !== location.origin) return;
  // On each online page visit, put back any app file that is missing (for example if another site on the
  // same address cleared this cache), so the offline copy heals itself.
  if (req.mode === "navigate") {
    e.waitUntil(caches.open(CACHE).then(function (c) {
      return c.keys().then(function (k) { if (k.length < FILES.length) return c.addAll(FILES); });
    }).catch(function () {}));
  }
  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(req, { ignoreSearch: true }).then(function (hit) {
      return hit || fetch(req).then(function (res) {
        if (res.ok) c.put(req, res.clone());
        return res;
      }).catch(function () {
        return req.mode === "navigate" ? c.match("index.html") : Response.error();
      });
    });
  }));
});
