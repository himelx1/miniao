import React from 'react';
import { ArrowUp, Compass, Settings } from 'lucide-react';
import { TouchCameraArea } from '../controls/TouchCameraArea';
import { VirtualJoystick } from '../controls/VirtualJoystick';
import type { GameHudSnapshot } from '../core/types';

interface GameHUDProps {
  hud: GameHudSnapshot;
  discoveryToast: string | null;
  onJoystickMove: (x: number, y: number) => void;
  onCameraRotate: (dx: number, dy: number) => void;
  onJump: () => void;
  onOpenSettings: () => void;
  onUnlockAudio: () => void;
}

function headingToCardinal(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  discoveryToast,
  onJoystickMove,
  onCameraRotate,
  onJump,
  onOpenSettings,
  onUnlockAudio,
}) => {
  return (
    <div className="safe-area-hud pointer-events-none absolute inset-0 z-10 overflow-hidden">
      {/* Right-side touch area for camera orbit */}
      <div className="pointer-events-auto absolute inset-0">
        <TouchCameraArea onRotate={onCameraRotate} onFirstInteract={onUnlockAudio} />
      </div>

      {/* Top Bar: Minimal Region Label + Settings Trigger */}
      <div className="relative z-20 flex items-start justify-between px-4 pt-3">
        <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-white/15 bg-slate-950/75 px-3.5 py-2 text-slate-100 shadow-md">
          <Compass className="h-4 w-4 text-amber-400 shrink-0" />
          <div className="flex items-center gap-2 text-xs sm:text-sm font-medium whitespace-nowrap">
            <span>{hud.currentRegionName}</span>
            <span className="text-slate-500" aria-hidden="true">·</span>
            <span className="tabular-nums text-slate-300">
              {headingToCardinal(hud.headingDeg)} {hud.headingDeg}°
            </span>
          </div>
        </div>

        <button
          type="button"
          aria-label="Open Settings"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => {
            onUnlockAudio();
            onOpenSettings();
          }}
          className="pointer-events-auto flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/15 bg-slate-950/75 text-slate-100 shadow-md transition active:scale-95 hover:bg-slate-900"
        >
          <Settings className="h-5 w-5" />
        </button>
      </div>

      {/* Discovery Banner */}
      {discoveryToast && (
        <div className="pointer-events-none absolute left-1/2 top-4 z-20 -translate-x-1/2 rounded-xl border border-amber-300/40 bg-slate-950/85 px-4 py-2 text-center shadow-lg">
          <div className="text-[11px] font-medium text-amber-300">New Area Discovered</div>
          <div className="text-sm font-semibold text-white">{discoveryToast}</div>
        </div>
      )}

      {/* Bottom Thumb Zones: Left Virtual Joystick + Right Jump Button */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between px-5 pb-4">
        <div
          className="pointer-events-auto"
          onPointerDown={() => onUnlockAudio()}
        >
          <VirtualJoystick onChange={onJoystickMove} />
        </div>

        <button
          type="button"
          aria-label="Jump"
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            onUnlockAudio();
            onJump();
          }}
          className="pointer-events-auto flex h-[68px] w-[68px] flex-col items-center justify-center rounded-full border-2 border-amber-300/80 bg-slate-950/75 text-white shadow-lg transition active:scale-90 active:bg-amber-500 active:text-slate-950 touch-none"
        >
          <ArrowUp className="h-7 w-7 stroke-[2.5]" />
          <span className="text-[10px] font-semibold tracking-wide">Jump</span>
        </button>
      </div>
    </div>
  );
};
