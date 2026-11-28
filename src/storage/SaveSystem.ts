import { CAMERA_CONFIG } from '../config/camera/cameraConfig';
import { PLAYER_CONFIG } from '../config/player/playerConfig';
import { WORLD_CONFIG, type RegionId } from '../config/world/worldConfig';
import { DEFAULT_GAME_SETTINGS, type GameSettings, type SaveDataV1 } from '../core/types';

const DB_NAME = 'wild-island-save-db';
const DB_VERSION = 1;
const STORE_NAME = 'saves';
const PRIMARY_SAVE_KEY = 'primary_slot';
const SETTINGS_KEY = 'user_settings';
export const CURRENT_SAVE_SCHEMA_VERSION = 1;

export function createDefaultSaveData(settings: GameSettings = DEFAULT_GAME_SETTINGS): SaveDataV1 {
  return {
    schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    appVersion: WORLD_CONFIG.version,
    savedAt: new Date().toISOString(),
    player: {
      position: { ...PLAYER_CONFIG.spawnPosition },
      rotationY: PLAYER_CONFIG.spawnYawRad,
      cameraYaw: (CAMERA_CONFIG.defaultYawDeg * Math.PI) / 180,
      cameraPitch: (CAMERA_CONFIG.defaultPitchDeg * Math.PI) / 180,
    },
    discoveredRegions: ['coastal'],
    settings: { ...settings },
  };
}

export function validateAndSanitizeSave(raw: unknown): SaveDataV1 | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<SaveDataV1>;
  if (candidate.schemaVersion !== CURRENT_SAVE_SCHEMA_VERSION) return null;
  if (!candidate.player || !candidate.player.position) return null;

  const { x, y, z } = candidate.player.position;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;
  if (Math.abs(x) > WORLD_CONFIG.worldSize || Math.abs(z) > WORLD_CONFIG.worldSize || y < -20 || y > 120) {
    return null;
  }

  const validRegions: RegionId[] = ['coastal', 'forest', 'highland', 'mountain'];
  const discovered = Array.isArray(candidate.discoveredRegions)
    ? candidate.discoveredRegions.filter((r): r is RegionId => validRegions.includes(r as RegionId))
    : ['coastal' as RegionId];

  return {
    schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    appVersion: typeof candidate.appVersion === 'string' ? candidate.appVersion : WORLD_CONFIG.version,
    savedAt: typeof candidate.savedAt === 'string' ? candidate.savedAt : new Date().toISOString(),
    player: {
      position: { x, y, z },
      rotationY: Number.isFinite(candidate.player.rotationY)
        ? candidate.player.rotationY
        : PLAYER_CONFIG.spawnYawRad,
      cameraYaw: Number.isFinite(candidate.player.cameraYaw)
        ? candidate.player.cameraYaw
        : (CAMERA_CONFIG.defaultYawDeg * Math.PI) / 180,
      cameraPitch: Number.isFinite(candidate.player.cameraPitch)
        ? candidate.player.cameraPitch
        : (CAMERA_CONFIG.defaultPitchDeg * Math.PI) / 180,
    },
    discoveredRegions: discovered.length > 0 ? discovered : ['coastal'],
    settings: sanitizeSettings(candidate.settings),
  };
}

export function sanitizeSettings(raw: unknown): GameSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_GAME_SETTINGS };
  const s = raw as Partial<GameSettings>;
  const quality =
    s.graphicsQuality === 'low' || s.graphicsQuality === 'medium' || s.graphicsQuality === 'high'
      ? s.graphicsQuality
      : DEFAULT_GAME_SETTINGS.graphicsQuality;
  return {
    cameraSensitivity:
      typeof s.cameraSensitivity === 'number' && Number.isFinite(s.cameraSensitivity)
        ? Math.max(0.4, Math.min(2.0, s.cameraSensitivity))
        : DEFAULT_GAME_SETTINGS.cameraSensitivity,
    graphicsQuality: quality,
    audioVolume:
      typeof s.audioVolume === 'number' && Number.isFinite(s.audioVolume)
        ? Math.max(0, Math.min(1, s.audioVolume))
        : DEFAULT_GAME_SETTINGS.audioVolume,
  };
}

export class SaveSystem {
  private dbPromise: Promise<IDBDatabase> | null = null;

  private openDb(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;
    if (typeof indexedDB === 'undefined') {
      return Promise.reject(new Error('IndexedDB is unavailable in this environment'));
    }

    this.dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
    });

    return this.dbPromise;
  }

  async loadSave(): Promise<SaveDataV1 | null> {
    try {
      const db = await this.openDb();
      const raw = await new Promise<unknown>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(PRIMARY_SAVE_KEY);
        req.onsuccess = () => resolve(req.result ?? null);
        req.onerror = () => reject(req.error);
      });
      if (!raw) return null;
      const sanitized = validateAndSanitizeSave(raw);
      if (!sanitized) {
        console.warn('SaveSystem: Corrupted or incompatible save detected; ignoring.');
        return null;
      }
      return sanitized;
    } catch (err) {
      console.warn('SaveSystem.loadSave fallback:', err);
      return null;
    }
  }

  async saveGame(data: SaveDataV1): Promise<boolean> {
    const sanitized = validateAndSanitizeSave(data);
    if (!sanitized) return false;
    try {
      const db = await this.openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.put({ ...sanitized, savedAt: new Date().toISOString() }, PRIMARY_SAVE_KEY);
        store.put(sanitized.settings, SETTINGS_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      return true;
    } catch (err) {
      console.warn('SaveSystem.saveGame failed:', err);
      return false;
    }
  }

  async loadSettings(): Promise<GameSettings> {
    try {
      const db = await this.openDb();
      const raw = await new Promise<unknown>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(SETTINGS_KEY);
        req.onsuccess = () => resolve(req.result ?? null);
        req.onerror = () => reject(req.error);
      });
      return sanitizeSettings(raw);
    } catch {
      return { ...DEFAULT_GAME_SETTINGS };
    }
  }

  async saveSettings(settings: GameSettings): Promise<void> {
    const clean = sanitizeSettings(settings);
    try {
      const db = await this.openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.put(clean, SETTINGS_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (err) {
      console.warn('SaveSystem.saveSettings failed:', err);
    }
  }

  async clearSave(): Promise<void> {
    try {
      const db = await this.openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.delete(PRIMARY_SAVE_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (err) {
      console.warn('SaveSystem.clearSave failed:', err);
    }
  }
}
