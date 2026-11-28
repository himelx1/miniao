import React, { useState } from 'react';
import { Download, Home, Play, RotateCcw, Sliders, Volume2, X } from 'lucide-react';
import type { GraphicsQuality } from '../config/graphics/graphicsConfig';
import type { GameSettings } from '../core/types';
import { usePWAInstall } from '../offline/usePWAInstall';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onResume: () => void;
  onRespawn: () => void;
  onMainMenu: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onChange,
  onResume,
  onRespawn,
  onMainMenu,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const qualities: GraphicsQuality[] = ['low', 'medium', 'high'];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-3"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-xl rounded-2xl border border-white/15 bg-slate-900 p-4 text-slate-100 shadow-2xl">
        <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-amber-400" />
            <h2 className="text-base font-semibold text-white">Game Settings</h2>
          </div>
          <button
            type="button"
            aria-label="Close Settings"
            onClick={onResume}
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {/* Camera Sensitivity */}
          <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
            <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-200">
              <span>Camera Sensitivity</span>
              <span className="tabular-nums text-amber-300">
                {settings.cameraSensitivity.toFixed(1)}x
              </span>
            </div>
            <input
              type="range"
              min={0.4}
              max={2.0}
              step={0.1}
              value={settings.cameraSensitivity}
              onChange={(e) =>
                onChange({ ...settings, cameraSensitivity: parseFloat(e.target.value) })
              }
              className="w-full accent-amber-400"
            />
          </div>

          {/* Audio Volume */}
          <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
            <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-200">
              <span className="flex items-center gap-1.5">
                <Volume2 className="h-3.5 w-3.5 text-teal-400" />
                Audio Volume
              </span>
              <span className="tabular-nums text-teal-300">
                {Math.round(settings.audioVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.audioVolume}
              onChange={(e) =>
                onChange({ ...settings, audioVolume: parseFloat(e.target.value) })
              }
              className="w-full accent-teal-400"
            />
          </div>

          {/* Graphics Quality */}
          <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 sm:col-span-2">
            <div className="mb-2 text-xs font-medium text-slate-200">Graphics Quality</div>
            <div className="grid grid-cols-3 gap-2">
              {qualities.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onChange({ ...settings, graphicsQuality: q })}
                  className={`min-h-[40px] rounded-lg text-xs font-semibold capitalize transition ${
                    settings.graphicsQuality === q
                      ? 'bg-amber-400 text-slate-950 shadow'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Action Row */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onMainMenu}
              className="flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-700"
            >
              <Home className="h-4 w-4" />
              Main Menu
            </button>

            <button
              type="button"
              onClick={() => {
                onRespawn();
                onResume();
              }}
              className="flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-700"
            >
              <RotateCcw className="h-4 w-4" />
              Cove Spawn
            </button>

            {!isInstalled && isInstallable && (
              <button
                type="button"
                onClick={() => void install()}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-500"
              >
                <Download className="h-4 w-4" />
                Install App
              </button>
            )}

            {!isInstalled && !isInstallable && isIOS && (
              <button
                type="button"
                onClick={() => setShowIOSGuide((v) => !v)}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-teal-400/40 bg-slate-800 px-3 py-2 text-xs font-semibold text-teal-300"
              >
                <Download className="h-4 w-4" />
                Install iOS
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onResume}
            className="flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-400 px-5 py-2 text-xs font-bold text-slate-950 shadow hover:bg-amber-300"
          >
            <Play className="h-4 w-4 fill-current" />
            Resume
          </button>
        </div>

        {showIOSGuide && (
          <div className="mt-3 rounded-xl border border-teal-400/30 bg-slate-950 p-3 text-xs text-slate-300">
            Tap Safari&apos;s <strong className="text-white">Share</strong> button and choose{' '}
            <strong className="text-white">Add to Home Screen</strong> to install Wild Island offline.
          </div>
        )}
      </div>
    </div>
  );
};
