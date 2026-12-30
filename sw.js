const CACHE_NAME = 'whatskr-pwa-v1.19.0';
const ASSETS = ['./', './index.html', './manifest.json', './icon-180.png', './icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'CLEAR_CACHE') {
    event.waitUntil(
      caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
    );
  }
});

self.addEventListener('fetch', (event) => {
  const url = event.request.url;
  if (
    event.request.method !== 'GET' ||
    url.includes('version.json') ||
    url.includes('api.anthropic.com') ||
    url.includes('api.openai.com') ||
    url.includes('firebaseio.com') ||
    url.includes('firebasedatabase.app') ||
    url.endsWith('.apk')
  ) {
    return;
  }
  // Cache-first: 평소에는 수시로 다시 받지 않고 로컬 캐시에서 즉시 실행
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, clone)).catch(() => {});
        }
        return res;
      });
    })
  );
});

/* Alerts sent by the other phone; iOS takes the permission away if a push shows nothing. */
self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data.json(); } catch (e) {}
  event.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: 'window' });
    await self.registration.showNotification(d.title || '일정이나 메모가 바뀌었습니다', {
      body: d.body || '', tag: d.tag || 'family', renotify: true, icon: './icon-180.png', data: { open: d.open || '' },
      silent: open.some((c) => c.visibilityState === 'visible')
    });
    if (navigator.setAppBadge) await navigator.setAppBadge().catch(() => {});
  })());
});

self.addEventListener('notificationclick', (event) => {
  const target = (event.notification.data && event.notification.data.open) || '';
  event.notification.close();
  event.waitUntil((async () => {
    const app = (await self.clients.matchAll({ type: 'window' })).find((c) => c.url.startsWith(self.registration.scope));
    if (!app) return self.clients.openWindow(`./index.html?open=${encodeURIComponent(target)}#app`);
    await app.focus();
    app.postMessage({ type: 'OPEN', open: target });
  })());
});
