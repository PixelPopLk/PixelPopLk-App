// PixelPopLK PWA Service Worker
const CACHE_NAME = 'pixelpoplk-v3';
const PAGE_CACHE_MAX_AGE_MS = 5 * 60 * 1000;
const STATIC_ASSETS = [
  '/logo.png',
  '/manifest.json',
  '/robots.txt'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) return caches.delete(key);
        })
      )
    )
  );
  self.clients.claim();
});

function isPrivateOrDynamicPath(pathname) {
  return (
    pathname.startsWith('/api/') ||
    pathname.startsWith('/search') ||
    pathname.startsWith('/manage-admin') ||
    pathname.startsWith('/auth/') ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/logout') ||
    pathname === '/sitemap.xml'
  );
}

function isFreshPage(response) {
  const cachedAt = Number(response.headers.get('x-pixelpop-cache-time'));
  return Number.isFinite(cachedAt) && Date.now() - cachedAt < PAGE_CACHE_MAX_AGE_MS;
}

async function cachePublicPage(cache, request, response) {
  if (!response || response.status !== 200) return response;

  const contentType = response.headers.get('content-type') || '';
  const cacheControl = (response.headers.get('cache-control') || '').toLowerCase();
  if (!contentType.includes('text/html')) return response;
  if (cacheControl.includes('no-store') || cacheControl.includes('private')) return response;
  if (response.headers.has('set-cookie')) return response;
  if ((response.headers.get('vary') || '').trim() === '*') return response;

  const headers = new Headers(response.headers);
  // These transport headers describe the network response and must not be copied
  // onto a newly constructed response body.
  headers.delete('content-length');
  headers.delete('content-encoding');
  headers.delete('transfer-encoding');
  headers.set('x-pixelpop-cache-time', String(Date.now()));
  const cachedResponse = new Response(response.clone().body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
  await cache.put(request, cachedResponse);
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/assets/')) return;

  // Never cache API, search, admin, authentication, sitemap, or query-string pages.
  // Query-string pages can contain search/filter state and are intentionally network-only.
  if (isPrivateOrDynamicPath(url.pathname) || url.search) return;

  // Static public files: stale-while-revalidate.
  if (
    url.pathname === '/logo.png' ||
    url.pathname === '/manifest.json' ||
    url.pathname === '/robots.txt'
  ) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request);
        const update = fetch(request)
          .then((response) => {
            if (response.status === 200) void cache.put(request, response.clone());
            return response;
          })
          .catch(() => cached);
        return cached || update;
      })
    );
    return;
  }

  // Public HTML: serve a fresh cached copy for up to five minutes. Once stale,
  // refresh from the origin; retain the stale copy only as an offline fallback.
  if (request.mode === 'navigate') {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached && isFreshPage(cached)) return cached;

        try {
          const response = await fetch(request);
          return await cachePublicPage(cache, request, response);
        } catch {
          return cached || Response.error();
        }
      })
    );
  }
});
