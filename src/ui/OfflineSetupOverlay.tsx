import React from 'react';
import { AlertTriangle, CheckCircle2, Download, RefreshCw } from 'lucide-react';
import type { OfflineCacheProgress } from '../core/types';

interface OfflineSetupOverlayProps {
  status: OfflineCacheProgress;
  onRetry: () => void;
  onApplyUpdate: () => void;
}

export const OfflineSetupOverlay: React.FC<OfflineSetupOverlayProps> = ({
  status,
  onRetry,
  onApplyUpdate,
}) => {
  return (
    <div className="rounded-xl border border-white/15 bg-slate-950/75 p-3.5 text-left">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold">
          {status.phase === 'ready' ? (
            <>
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              <span className="text-emerald-300">Offline Ready</span>
            </>
          ) : status.phase === 'error' ? (
            <>
              <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0" />
              <span className="text-rose-300">Offline Cache Incomplete</span>
            </>
          ) : (
            <>
              <Download className="h-4 w-4 text-amber-400 shrink-0" />
              <span className="text-amber-200">Preparing Offline Package</span>
            </>
          )}
        </div>

        <span className="tabular-nums text-xs font-semibold text-slate-300">
          {status.cachedFiles}/{status.totalFiles} ({status.percent}%)
        </span>
      </div>

      {/* Progress bar */}
      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className={`h-full transition-all duration-150 ${
            status.phase === 'ready'
              ? 'bg-emerald-400'
              : status.phase === 'error'
                ? 'bg-rose-400'
                : 'bg-amber-400'
          }`}
          style={{ width: `${Math.max(4, status.percent)}%` }}
        />
      </div>

      <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-300">
        <span className="truncate">
          {status.errorMessage ? status.errorMessage : status.currentAsset || 'Ready'}
        </span>

        <div className="flex items-center gap-2 shrink-0">
          {status.phase === 'error' && (
            <button
              type="button"
              onClick={onRetry}
              className="flex items-center gap-1 rounded-lg bg-rose-500 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-400"
            >
              <RefreshCw className="h-3 w-3" />
              Retry
            </button>
          )}
          {status.updateAvailable && (
            <button
              type="button"
              onClick={onApplyUpdate}
              className="flex items-center gap-1 rounded-lg bg-teal-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-teal-400"
            >
              <RefreshCw className="h-3 w-3" />
              Update Ready
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
