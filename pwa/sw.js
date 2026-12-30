// The template of the service worker; pwa/plugin.ts fills in VERSION, FILES and INDEX_HASH at build time.
// The whole app is stored on the device, so it opens without a connection. A new version is stored beside
// the old one and takes over only when the page asks for it (src/pwa.ts), never in the middle of cooking.
const PREFIX = 'secret-recipe-files-';
const CACHE = PREFIX + '__VERSION__';
const FILES = __FILES__;
const INDEX_HASH = '__INDEX_HASH__';

const sha256 = async response => {
  const digest = await crypto.subtle.digest('SHA-256', await response.arrayBuffer());
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
};

async function store() {
  const cache = await caches.open(CACHE);
  try {
    // Just after publishing, the server may still send the previous page. Such a mix is refused, and tried again later.
    const index = await fetch('./', { cache: 'reload' });
    if (!index.ok || (await sha256(index.clone())) !== INDEX_HASH) throw new Error('The page and the service worker are from different versions');
    await cache.put('./', index);
    await cache.addAll(FILES.map(f => new Request(f, { cache: 'reload' })));
  } catch (error) {
    await caches.delete(CACHE);
    throw error;
  }
}

// Only the caches made here are ever removed.
async function clean() {
  for (const key of await caches.keys()) if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
  await self.clients.claim();
}

self.addEventListener('install', event => event.waitUntil(store()));
self.addEventListener('activate', event => event.waitUntil(clean()));
self.addEventListener('message', event => { if (event.data === 'take-over') self.skipWaiting(); });

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  const key = request.mode === 'navigate' ? './' : request;
  event.respondWith(caches.open(CACHE).then(cache => cache.match(key, { ignoreSearch: true, ignoreVary: true })).then(stored => stored ?? fetch(request)));
});
