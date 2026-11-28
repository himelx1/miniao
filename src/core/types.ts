import type { GraphicsQuality } from '../config/graphics/graphicsConfig';
import type { RegionId } from '../config/world/worldConfig';

export type PlayerMovementState = 'idle' | 'walk' | 'run' | 'jump' | 'fall' | 'land';

export interface GameSettings {
  cameraSensitivity: number; // 0.4 - 2.0
  graphicsQuality: GraphicsQuality;
  audioVolume: number; // 0.0 - 1.0
}

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  cameraSensitivity: 1.0,
  graphicsQuality: 'medium',
  audioVolume: 0.7,
};

export interface PlayerSaveState {
  position: { x: number; y: number; z: number };
  rotationY: number;
  cameraYaw: number;
  cameraPitch: number;
}

export interface SaveDataV1 {
  schemaVersion: 1;
  appVersion: string;
  savedAt: string;
  player: PlayerSaveState;
  discoveredRegions: RegionId[];
  settings: GameSettings;
}

export interface OfflineCacheProgress {
  phase: 'idle' | 'checking' | 'downloading' | 'verifying' | 'ready' | 'error';
  totalFiles: number;
  cachedFiles: number;
  percent: number;
  currentAsset: string;
  isOfflineReady: boolean;
  updateAvailable: boolean;
  errorMessage: string | null;
}

export interface GameHudSnapshot {
  currentRegionId: RegionId;
  currentRegionName: string;
  discoveredRegions: RegionId[];
  playerState: PlayerMovementState;
  headingDeg: number;
  fpsEstimate: number;
}
