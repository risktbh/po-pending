self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(version)
      .then((cache) =>
        cache.addAll(
          files.filter((f) =>
            !f.startsWith("/assets/")
              ? !["/city.png", "/office.png"].includes(f)
              : !f.endsWith(".js") ||
                /^\/assets\/(index|runtime|Portfolio|network|motion)-/.test(f),
          ),
        ),
      ),
  ),
);
self.addEventListener("message", (e) => {
  if (e.data === "demo")
    e.waitUntil(
      caches
        .open(version)
        .then((cache) =>
          cache.addAll(
            files.filter((f) => f.startsWith("/assets/") && f.endsWith(".js")),
          ),
        ),
    );
  if (e.data === "activate") e.waitUntil(self.skipWaiting());
});
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("po-static-") && k !== version)
            .map((k) => caches.delete(k)),
        ),
      ),
  ),
);
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (
    e.request.method !== "GET" ||
    u.origin !== location.origin ||
    u.pathname.startsWith("/api") ||
    e.request.headers.has("Authorization")
  )
    return;
  const nav = e.request.mode === "navigate";
  if (!nav && !files.includes(u.pathname)) return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(version);
      if (nav && u.pathname === "/play" && !self.navigator.onLine)
        return await cache.match("/offline.html");
      if (
        nav &&
        [
          "/",
          "/play",
          "/demo",
          "/technology",
          "/how-to-play",
          "/credits",
          "/privacy",
          "/changelog",
        ].includes(u.pathname)
      )
        return await cache.match("/index.html");
      return (
        (await cache.match(u.pathname)) ||
        fetch(e.request).catch(() =>
          nav ? cache.match("/offline.html") : Response.error(),
        )
      );
    })(),
  );
});
