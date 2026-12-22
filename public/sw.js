/*
 * Offline support. Only public, static pages (reference, offline page) are stored: pages with personal
 * data and API answers always go to the network.
 * PAGES is also written by src/modules/grammar/ui/SaveOffline.tsx: keep the names equal.
 */
const PAGES = "wordovik-pages-v1";
const ASSETS = "wordovik-assets-v1";
const MAX_ASSETS = 400;
const LOCALES = ["ru", "uk"];
const REFERENCE = /^\/(ru|uk)\/reference(\/[a-z0-9_]+)?\/?$/;

const assetsOf = (html) => [...new Set(html.match(/\/_next\/static\/[^"'\\\s)<>]+\.(?:js|css|woff2)/g) ?? [])];

async function precache() {
  const pages = await caches.open(PAGES);
  const assets = await caches.open(ASSETS);
  await assets.add("/mascot/states/offline.webp");
  for (const locale of LOCALES) {
    const res = await fetch(`/${locale}/offline`, { cache: "reload" });
    if (!res.ok) throw new Error(`offline page: ${res.status}`);
    await pages.put(`/${locale}/offline`, res.clone());
    await assets.addAll(assetsOf(await res.text()));
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("wordovik-") && k !== PAGES && k !== ASSETS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function openPage(request, url) {
  try {
    const res = await fetch(request);
    if (res.ok && !res.redirected && REFERENCE.test(url.pathname)) {
      const copy = res.clone();
      void caches.open(PAGES).then((c) => c.put(url.pathname, copy));
    }
    return res;
  } catch {
    const locale = LOCALES.find((l) => url.pathname.startsWith(`/${l}/`)) ?? LOCALES[0];
    const pages = await caches.open(PAGES);
    return (await pages.match(url.pathname)) ?? (await pages.match(`/${locale}/offline`)) ?? Response.error();
  }
}

// File names contain a content hash, so a stored copy is never stale.
async function openAsset(request) {
  const cache = await caches.open(ASSETS);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) {
    await cache.put(request, res.clone());
    const keys = await cache.keys();
    if (keys.length > MAX_ASSETS) await Promise.all(keys.slice(0, keys.length - MAX_ASSETS).map((k) => cache.delete(k)));
  }
  return res;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate") event.respondWith(openPage(request, url));
  else if (url.pathname.startsWith("/_next/static/") || url.pathname === "/mascot/states/offline.webp") event.respondWith(openAsset(request));
});
