/* Keeps a full copy of the app on the device so it opens without internet.
   build/offlineCopy.ts fills in the version and the file list. */

const CACHE_PREFIX = 'personal-tools-';
const CACHE = CACHE_PREFIX + '__VERSION__';
const FILES = ['__FILES__'];

self.addEventListener('install', (event) => {
  // "reload" skips the browser's own cache, so a new version never mixes with old files.
  const requests = FILES.map((file) => new Request(file, { cache: 'reload' }));
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(requests)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(removeOldCopies().then(() => self.clients.claim()));
});

async function removeOldCopies() {
  const names = await caches.keys();
  const old = names.filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE);
  await Promise.all(old.map((name) => caches.delete(name)));
}

// The app sends "go" when the person taps Update.
self.addEventListener('message', (event) => {
  if (event.data === 'go') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const isOwnFile = new URL(request.url).origin === location.origin;
  if (request.method === 'GET' && isOwnFile) event.respondWith(answer(request));
});

async function answer(request) {
  const cache = await caches.open(CACHE);
  const address = new URL(request.url).pathname;
  const file = address.endsWith('/') ? address + 'index.html' : address;
  return (await cache.match(file)) || fetch(request);
}
