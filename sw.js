/* MYFEED service worker: 항상 네트워크 우선, 실패 시 캐시. 버전이 바뀌면 옛 캐시는 모두 지웁니다. */
var V = "myfeed-v16";
self.addEventListener("install", function (e) { self.skipWaiting(); });
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== V; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var u = new URL(req.url);
  if (u.origin !== location.origin) return;
  e.respondWith(fetch(req, { cache: "no-store" }).then(function (r) {
    if (r && r.ok) { var c = r.clone(); caches.open(V).then(function (ch) { ch.put(req, c); }); }
    return r;
  }).catch(function () { return caches.match(req, { ignoreSearch: true }); }));
});
