import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Compass, Download, Play, RotateCw, Sparkles, WifiOff } from 'lucide-react';
import { GameEngine } from '../core/GameEngine';
import {
  DEFAULT_GAME_SETTINGS,
  type GameHudSnapshot,
  type GameSettings,
  type OfflineCacheProgress,
  type SaveDataV1,
} from '../core/types';
import { OfflineManager } from '../offline/OfflineManager';
import { usePWAInstall } from '../offline/usePWAInstall';
import { SaveSystem } from '../storage/SaveSystem';
import { GameHUD } from './GameHUD';
import { OfflineSetupOverlay } from './OfflineSetupOverlay';
import { SettingsModal } from './SettingsModal';

type ScreenMode = 'menu' | 'loading' | 'playing';

const INITIAL_HUD: GameHudSnapshot = {
  currentRegionId: 'coastal',
  currentRegionName: 'Sunrise Cove',
  discoveredRegions: ['coastal'],
  playerState: 'idle',
  headingDeg: 0,
  fpsEstimate: 60,
};

const INITIAL_OFFLINE: OfflineCacheProgress = {
  phase: 'checking',
  totalFiles: 1,
  cachedFiles: 0,
  percent: 0,
  currentAsset: 'Checking offline storage...',
  isOfflineReady: false,
  updateAvailable: false,
  errorMessage: null,
};

async function tryLockLandscape(): Promise<void> {
  try {
    const docEl = document.documentElement as HTMLElement & {
      requestFullscreen?: () => Promise<void>;
    };
    if (!document.fullscreenElement && docEl.requestFullscreen && window.innerWidth < 1024) {
      await docEl.requestFullscreen().catch(() => undefined);
    }
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    if (orientation && typeof orientation.lock === 'function') {
      await orientation.lock('landscape').catch(() => undefined);
    }
  } catch {
    // Graceful fallback: orientation lock requires fullscreen/PWA on some browsers
  }
}

export const GameApp: React.FC = () => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const saveSystemRef = useRef<SaveSystem>(new SaveSystem());
  const offlineManagerRef = useRef<OfflineManager>(new OfflineManager());

  const [mode, setMode] = useState<ScreenMode>('menu');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_GAME_SETTINGS);
  const [existingSave, setExistingSave] = useState<SaveDataV1 | null>(null);
  const [hud, setHud] = useState<GameHudSnapshot>(INITIAL_HUD);
  const [discoveryToast, setDiscoveryToast] = useState<string | null>(null);
  const [offlineStatus, setOfflineStatus] = useState<OfflineCacheProgress>(INITIAL_OFFLINE);
  const [worldLoadProgress, setWorldLoadProgress] = useState({ loaded: 0, total: 1, label: '' });
  const [contextLost, setContextLost] = useState(false);
  const [isPortrait, setIsPortrait] = useState(
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false
  );
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const runOfflinePrep = useCallback(async () => {
    const result = await offlineManagerRef.current.verifyAndPrepareOffline((progress) => {
      setOfflineStatus(progress);
    });
    setOfflineStatus(result);
  }, []);

  useEffect(() => {
    const handleOrientation = () => {
      setIsPortrait(window.innerHeight > window.innerWidth);
    };
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('resize', handleOrientation);
    window.addEventListener('orientationchange', handleOrientation);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    offlineManagerRef.current.registerServiceWorker(() => {
      setOfflineStatus((prev) => ({ ...prev, updateAvailable: true }));
    });
    void runOfflinePrep();

    void (async () => {
      const [loadedSave, loadedSettings] = await Promise.all([
        saveSystemRef.current.loadSave(),
        saveSystemRef.current.loadSettings(),
      ]);
      setExistingSave(loadedSave);
      setSettings(loadedSave ? loadedSave.settings : loadedSettings);
    })();

    return () => {
      window.removeEventListener('resize', handleOrientation);
      window.removeEventListener('orientationchange', handleOrientation);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, [runOfflinePrep]);

  const startExploration = async (useSavedState: boolean) => {
    await tryLockLandscape();
    setContextLost(false);
    setSettingsOpen(false);
    setMode('loading');
    setWorldLoadProgress({ loaded: 0, total: 12, label: 'Initializing island...' });

    if (engineRef.current) {
      engineRef.current.dispose();
      engineRef.current = null;
    }

    const mount = canvasMountRef.current;
    if (!mount) return;

    const saveToLoad = useSavedState ? existingSave : null;
    if (!useSavedState) {
      await saveSystemRef.current.clearSave();
      setExistingSave(null);
    }

    let toastTimer = 0;
    const engine = new GameEngine(mount, settings, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onRegionDiscovered: (regionName) => {
        setDiscoveryToast(regionName);
        window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(() => setDiscoveryToast(null), 3200);
      },
      onLoadProgress: (loaded, total, label) => {
        setWorldLoadProgress({ loaded, total, label });
      },
      onContextLost: () => setContextLost(true),
    });

    engine.audio.unlock();
    engineRef.current = engine;

    try {
      await engine.initialize(saveToLoad);
      engine.start();
      setMode('playing');
    } catch (err) {
      console.error('Failed to start Wild Island engine:', err);
      engine.dispose();
      engineRef.current = null;
      setMode('menu');
    }
  };

  const handleSettingsChange = (next: GameSettings) => {
    setSettings(next);
    engineRef.current?.applySettings(next);
    void saveSystemRef.current.saveSettings(next);
  };

  const handleOpenSettings = () => {
    engineRef.current?.pause();
    setSettingsOpen(true);
  };

  const handleResume = () => {
    setSettingsOpen(false);
    engineRef.current?.resume();
  };

  const handleReturnToMenu = async () => {
    setSettingsOpen(false);
    if (engineRef.current) {
      await engineRef.current.saveNow();
      const refreshed = await saveSystemRef.current.loadSave();
      setExistingSave(refreshed);
      engineRef.current.dispose();
      engineRef.current = null;
    }
    setMode('menu');
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0b2b3c] text-slate-100 select-none">
      {/* Isolated WebGL mount container */}
      <div ref={canvasMountRef} className="absolute inset-0" />

      {/* Main Menu Overlay */}
      {mode === 'menu' && (
        <div className="safe-area-hud relative z-20 flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0a364d] via-[#0e5769] to-[#1a7a6c] p-4">
          <div className="grid w-full max-w-3xl grid-cols-1 gap-4 rounded-2xl border border-white/15 bg-slate-950/75 p-5 shadow-2xl sm:grid-cols-12">
            {/* Left Identity & Actions */}
            <div className="flex flex-col justify-between gap-4 sm:col-span-7">
              <div>
                <div className="flex items-center gap-2 text-xs font-medium text-amber-300">
                  <Compass className="h-4 w-4" />
                  <span>Open-World Island Exploration</span>
                  {!isOnline && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-emerald-300">
                        <WifiOff className="h-3.5 w-3.5" />
                        Offline Mode
                      </span>
                    </>
                  )}
                </div>
                <h1 className="mt-1.5 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                  Wild Island
                </h1>
                <p className="mt-2 text-xs leading-relaxed text-slate-300 sm:text-sm">
                  Roam sandy coves, dense forests, rolling meadows, and mountain overlooks
                  with native deer, rabbits, foxes, and birds. Playable completely offline.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {existingSave ? (
                  <>
                    <button
                      type="button"
                      onClick={() => void startExploration(true)}
                      className="flex min-h-[46px] items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950 shadow-lg transition hover:bg-amber-300 active:scale-95"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      Continue
                    </button>
                    <button
                      type="button"
                      onClick={() => void startExploration(false)}
                      className="flex min-h-[46px] items-center gap-2 rounded-xl border border-white/20 bg-slate-800/90 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-700 active:scale-95"
                    >
                      <Sparkles className="h-4 w-4 text-amber-300" />
                      New Journey
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => void startExploration(false)}
                    className="flex min-h-[48px] items-center gap-2 rounded-xl bg-amber-400 px-6 py-2.5 text-sm font-bold text-slate-950 shadow-lg transition hover:bg-amber-300 active:scale-95"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    Explore Island
                  </button>
                )}

                {!isInstalled && isInstallable && (
                  <button
                    type="button"
                    onClick={() => void install()}
                    className="flex min-h-[46px] items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-teal-500 active:scale-95"
                  >
                    <Download className="h-4 w-4" />
                    Install App
                  </button>
                )}

                {!isInstalled && !isInstallable && isIOS && (
                  <span className="text-[11px] text-teal-200">
                    Safari: Share &rarr; Add to Home Screen
                  </span>
                )}
              </div>
            </div>

            {/* Right Offline Cache & Controls Summary */}
            <div className="flex flex-col justify-between gap-3 sm:col-span-5">
              <OfflineSetupOverlay
                status={offlineStatus}
                onRetry={() => void runOfflinePrep()}
                onApplyUpdate={() => void offlineManagerRef.current.applyPendingUpdate()}
              />

              <div className="rounded-xl border border-white/10 bg-slate-900/80 p-3 text-xs text-slate-300">
                <div className="font-semibold text-white">Touch Controls</div>
                <div className="mt-1.5 space-y-1 text-[11px] leading-snug">
                  <div>Left Joystick — Walk &amp; Run</div>
                  <div>Right Drag — Rotate Camera</div>
                  <div>Jump Button — Leap Obstacles</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* World Loading Overlay */}
      {mode === 'loading' && (
        <div className="relative z-30 flex h-full w-full flex-col items-center justify-center bg-[#0b2b3c] p-6">
          <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-slate-950/80 p-5 text-center shadow-xl">
            <div className="text-base font-bold text-white">Loading Wild Island</div>
            <div className="mt-1 text-xs text-slate-300">
              Preparing terrain, wildlife, and local models...
            </div>
            <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-amber-400 transition-all duration-150"
                style={{
                  width: `${Math.max(
                    8,
                    Math.round((worldLoadProgress.loaded / Math.max(1, worldLoadProgress.total)) * 100)
                  )}%`,
                }}
              />
            </div>
            <div className="mt-2 truncate text-[11px] tabular-nums text-slate-400">
              {worldLoadProgress.loaded}/{worldLoadProgress.total} · {worldLoadProgress.label}
            </div>
          </div>
        </div>
      )}

      {/* Active Gameplay HUD */}
      {mode === 'playing' && (
        <GameHUD
          hud={hud}
          discoveryToast={discoveryToast}
          onJoystickMove={(x, y) => engineRef.current?.input.setJoystickVector(x, y)}
          onCameraRotate={(dx, dy) => engineRef.current?.input.addCameraDragDelta(dx, dy)}
          onJump={() => engineRef.current?.input.triggerJump()}
          onOpenSettings={handleOpenSettings}
          onUnlockAudio={() => engineRef.current?.audio.unlock()}
        />
      )}

      {/* Settings Modal */}
      {mode === 'playing' && settingsOpen && (
        <SettingsModal
          settings={settings}
          onChange={handleSettingsChange}
          onResume={handleResume}
          onRespawn={() => engineRef.current?.resetToSpawn()}
          onMainMenu={() => void handleReturnToMenu()}
        />
      )}

      {/* WebGL Context Lost Notice */}
      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-6 text-center">
          <div className="max-w-sm rounded-2xl border border-white/15 bg-slate-900 p-5">
            <h2 className="text-base font-bold text-white">Graphics Context Paused</h2>
            <p className="mt-2 text-xs text-slate-300">
              Your device temporarily paused WebGL rendering. Return to the main menu to reload the island.
            </p>
            <button
              type="button"
              onClick={() => void handleReturnToMenu()}
              className="mt-4 min-h-[44px] rounded-xl bg-amber-400 px-5 py-2 text-xs font-bold text-slate-950"
            >
              Return to Menu
            </button>
          </div>
        </div>
      )}

      {/* Portrait Orientation Guard (Landscape-only game) */}
      {isPortrait && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#092331] p-6 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-300/40 bg-slate-900 text-amber-400">
            <RotateCw className="h-8 w-8" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-white">Rotate to Landscape</h2>
          <p className="mt-2 max-w-xs text-xs leading-relaxed text-slate-300">
            Wild Island is built for horizontal mobile play. Please rotate your device sideways to explore.
          </p>
        </div>
      )}
    </div>
  );
};
