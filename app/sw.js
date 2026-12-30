/* Keeps a full copy of every tool on the device. VERSION and FILES are written by "npm run build". */
const VERSION = 'dev', FILES = [];
const CACHE = 'personal-tools-' + VERSION;
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('personal-tools-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    return (r.mode === 'navigate' ? await c.match(new URL(r.url).pathname.replace(/[^/]*$/, 'index.html')) : await c.match(r, { ignoreSearch: true })) || fetch(r);
  })());
});
