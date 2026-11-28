import { registerSW } from 'virtual:pwa-register';
import { getRequiredOfflineAssetPaths } from '../assets/AssetCatalog';
import { WORLD_CONFIG } from '../config/world/worldConfig';
import type { OfflineCacheProgress } from '../core/types';

export const OFFLINE_CACHE_PREFIX = 'wild-island-offline-';
export const CURRENT_OFFLINE_CACHE_NAME = `${OFFLINE_CACHE_PREFIX}v${WORLD_CONFIG.version}`;

export function buildRequiredAssetList(): string[] {
  const required = new Set<string>([
    '/',
    '/index.html',
    '/icons/icon.svg',
    '/icons/pwa-192x192.png',
    '/icons/pwa-512x512.png',
    '/icons/apple-touch-icon.png',
    ...getRequiredOfflineAssetPaths(),
  ]);

  if (typeof document !== 'undefined') {
    const scripts = document.querySelectorAll<HTMLScriptElement>('script[src]');
    scripts.forEach((s) => {
      const src = s.getAttribute('src');
      if (src && src.startsWith('/') && !src.includes('?')) {
        required.add(src);
      }
    });
    const links = document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][href]');
    links.forEach((l) => {
      const href = l.getAttribute('href');
      if (href && href.startsWith('/')) {
        required.add(href);
      }
    });
  }

  return Array.from(required);
}

export class OfflineManager {
  private updateSwFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
  private updateAvailable = false;

  registerServiceWorker(onUpdateAvailable: () => void): void {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    try {
      this.updateSwFn = registerSW({
        immediate: true,
        onNeedRefresh: () => {
          this.updateAvailable = true;
          onUpdateAvailable();
        },
        onRegisterError: (error) => {
          console.warn('Service Worker registration error:', error);
        },
      });
    } catch (err) {
      console.warn('Service Worker registration skipped:', err);
    }
  }

  async applyPendingUpdate(): Promise<void> {
    if (this.updateSwFn) {
      await this.updateSwFn(true);
    }
  }

  async verifyAndPrepareOffline(
    onProgress: (progress: OfflineCacheProgress) => void
  ): Promise<OfflineCacheProgress> {
    const requiredUrls = buildRequiredAssetList();
    const totalFiles = requiredUrls.length;

    const report = (patch: Partial<OfflineCacheProgress>): OfflineCacheProgress => {
      const state: OfflineCacheProgress = {
        phase: 'checking',
        totalFiles,
        cachedFiles: 0,
        percent: 0,
        currentAsset: '',
        isOfflineReady: false,
        updateAvailable: this.updateAvailable,
        errorMessage: null,
        ...patch,
      };
      onProgress(state);
      return state;
    };

    if (typeof caches === 'undefined') {
      return report({
        phase: 'error',
        errorMessage: 'Cache Storage API is unavailable in this browser context.',
      });
    }

    report({ phase: 'checking', currentAsset: 'Checking offline cache...' });

    try {
      const cache = await caches.open(CURRENT_OFFLINE_CACHE_NAME);

      // 1. Check which required files are already verified in the versioned cache
      const missing: string[] = [];
      let cachedCount = 0;

      for (const url of requiredUrls) {
        const hit = (await cache.match(url)) || (await caches.match(url));
        if (hit && hit.ok) {
          // Ensure it lives inside CURRENT_OFFLINE_CACHE_NAME
          if (!(await cache.match(url))) {
            await cache.put(url, hit.clone());
          }
          cachedCount += 1;
        } else {
          missing.push(url);
        }
      }

      report({
        phase: missing.length > 0 ? 'downloading' : 'verifying',
        cachedFiles: cachedCount,
        percent: Math.round((cachedCount / totalFiles) * 100),
        currentAsset: missing[0] ?? 'Verifying cached files...',
      });

      // 2. Download missing assets sequentially so progress is accurate and never stalls mobile connections
      for (const url of missing) {
        report({
          phase: 'downloading',
          cachedFiles: cachedCount,
          percent: Math.round((cachedCount / totalFiles) * 100),
          currentAsset: url,
        });

        const response = await fetch(url, { cache: 'no-cache' });
        if (!response.ok) {
          throw new Error(`HTTP ${response.status} while downloading ${url}`);
        }
        await cache.put(url, response.clone());
        cachedCount += 1;

        report({
          phase: 'downloading',
          cachedFiles: cachedCount,
          percent: Math.round((cachedCount / totalFiles) * 100),
          currentAsset: url,
        });
      }

      // 3. Strict integrity verification: confirm 100% of required files are cached
      report({
        phase: 'verifying',
        cachedFiles: cachedCount,
        percent: 100,
        currentAsset: 'Verifying offline package integrity...',
      });

      for (const url of requiredUrls) {
        const verified = await cache.match(url);
        if (!verified || !verified.ok) {
          throw new Error(`Cache verification failed for ${url}`);
        }
      }

      // 4. Safe cache cleanup: ONLY after the new version cache is 100% verified, remove older cache versions.
      // IndexedDB user save data is untouched.
      const allKeys = await caches.keys();
      await Promise.all(
        allKeys
          .filter(
            (key) => key.startsWith(OFFLINE_CACHE_PREFIX) && key !== CURRENT_OFFLINE_CACHE_NAME
          )
          .map((oldKey) => caches.delete(oldKey))
      );

      return report({
        phase: 'ready',
        cachedFiles: totalFiles,
        percent: 100,
        currentAsset: 'All island assets verified offline',
        isOfflineReady: true,
      });
    } catch (err) {
      return report({
        phase: 'error',
        isOfflineReady: false,
        errorMessage: err instanceof Error ? err.message : String(err),
      });
    }
  }
}
