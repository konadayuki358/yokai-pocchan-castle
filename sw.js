const cachePrefix = "yokai-pocchan-castle:";
const cacheName = cachePrefix + "1.0.0";
const files = ["./","./index.html","./style.css?v=1.0.0","./game.js?v=1.0.0","./install.js?v=1.0.0","./manifest.webmanifest","./icon-192.png","./icon-512.png","./art/aka-oni.svg","./art/amikiri.svg","./art/ao-oni.svg","./art/bat.svg","./art/castle.webp","./art/cloud.svg","./art/fox.svg","./art/frog.svg","./art/green-bear.png","./art/hitodama.png","./art/hitotsume.svg","./art/ittan.svg","./art/kappa.svg","./art/karakasa.png","./art/kedama.svg","./art/lantern.svg","./art/matchlock.svg","./art/mimic.svg","./art/mummy.svg","./art/nurarihyon.svg","./art/nurikabe.svg","./art/octopus.svg","./art/roots.svg","./art/shojo.svg","./art/skull.svg","./art/spider.svg","./art/sune.svg","./art/tanuki.png","./art/tengu.svg","./art/wolf.svg","./art/yuki-onna.svg","./art/zori.svg"];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files)));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith(cachePrefix) && key !== cacheName) await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const scope = new URL(self.registration.scope);
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  if (request.mode === 'navigate') {
    if (url.pathname !== scope.pathname && url.pathname !== scope.pathname + 'index.html') return;
    event.respondWith(fetch(request).catch(async () => (await caches.open(cacheName)).match('./index.html')));
    return;
  }
  event.respondWith((async () => (await (await caches.open(cacheName)).match(request)) ?? fetch(request))());
});
