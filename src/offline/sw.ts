/// <reference lib="webworker" />

import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching';

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<{ url: string; revision: string | null }>;
};

const APP_VERSION = '0.1.0';
export const ASSET_CACHE_PREFIX = 'wild-island-offline-';
export const CURRENT_ASSET_CACHE = `${ASSET_CACHE_PREFIX}v${APP_VERSION}`;

// Precache Vite build manifest (injected by vite-plugin-pwa)
precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CURRENT_ASSET_CACHE).then(async (cache) => {
      // Cache core app shell entry points without failing if dev server returns dynamic chunks
      const shellUrls = ['/', '/index.html', '/icons/icon.svg'];
      await Promise.allSettled(
        shellUrls.map(async (url) => {
          const res = await fetch(url, { cache: 'no-cache' });
          if (res.ok) {
            await cache.put(url, res.clone());
          }
        })
      );
    })
  );
  void self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      // Only remove previous wild-island-offline-* caches once the new SW is active
      await Promise.all(
        keys
          .filter((key) => key.startsWith(ASSET_CACHE_PREFIX) && key !== CURRENT_ASSET_CACHE)
          .map((oldKey) => caches.delete(oldKey))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Navigation requests: cache-first fallback to network, then cached index.html for offline startup
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const cache = await caches.open(CURRENT_ASSET_CACHE);
          const cached = await cache.match('/index.html') || (await caches.match(request));
          if (navigator.onLine) {
            try {
              const net = await fetch(request);
              if (net.ok) {
                await cache.put('/index.html', net.clone());
                return net;
              }
            } catch {
              // Offline: fall through to cached response
            }
          }
          if (cached) return cached;
          return fetch(request);
        } catch {
          return fetch(request);
        }
      })()
    );
    return;
  }

  // Local assets, scripts, styles, icons: Cache-First so zero network requests happen during offline play
  event.respondWith(
    (async () => {
      const assetCache = await caches.open(CURRENT_ASSET_CACHE);
      const cachedAsset =
        (await assetCache.match(request, { ignoreSearch: false })) ||
        (await caches.match(request, { ignoreSearch: false }));

      if (cachedAsset) {
        return cachedAsset;
      }

      const networkResponse = await fetch(request);
      if (networkResponse.ok) {
        await assetCache.put(request, networkResponse.clone());
      }
      return networkResponse;
    })()
  );
});
