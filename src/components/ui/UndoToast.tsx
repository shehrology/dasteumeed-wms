import React from 'react';
import { RotateCcw, CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';
import { useUndo } from '../../contexts/UndoContext';

export const UndoToast: React.FC = () => {
  const { activeTask, remainingMs, isUndoing, triggerUndo, dismissUndo } = useUndo();

  if (!activeTask) return null;

  const duration = activeTask.durationMs ?? 5000;
  const pct = Math.max(0, Math.min(100, (remainingMs / duration) * 100));
  const secondsLeft = Math.ceil(remainingMs / 1000);
  const variant = activeTask.variant ?? 'success';

  const palette = {
    success: {
      bar: 'bg-emerald-500',
      border: 'border-emerald-200/80',
      iconBg: 'bg-emerald-50 text-emerald-600',
      btn: 'bg-slate-900 hover:bg-slate-800 text-white',
      Icon: CheckCircle2,
    },
    warning: {
      bar: 'bg-amber-500',
      border: 'border-amber-200/80',
      iconBg: 'bg-amber-50 text-amber-600',
      btn: 'bg-amber-600 hover:bg-amber-700 text-white',
      Icon: AlertTriangle,
    },
    danger: {
      bar: 'bg-red-500',
      border: 'border-red-200/80',
      iconBg: 'bg-red-50 text-red-600',
      btn: 'bg-red-600 hover:bg-red-700 text-white',
      Icon: AlertTriangle,
    },
    info: {
      bar: 'bg-blue-500',
      border: 'border-blue-200/80',
      iconBg: 'bg-blue-50 text-blue-600',
      btn: 'bg-blue-600 hover:bg-blue-700 text-white',
      Icon: Info,
    },
  }[variant];

  const Icon = palette.Icon;

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[120] w-[calc(100%-2rem)] max-w-md pointer-events-none">
      <div
        role="status"
        aria-live="polite"
        className={`pointer-events-auto relative overflow-hidden rounded-2xl bg-white border ${palette.border} shadow-[0_20px_50px_-12px_rgba(15,23,42,0.22)] transition-all duration-300`}
      >
        <div className="p-4 flex items-center gap-3.5">
          <div className={`shrink-0 flex h-10 w-10 items-center justify-center rounded-full ${palette.iconBg}`}>
            <Icon className="h-5 w-5" />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold text-slate-900 truncate">{activeTask.title}</p>
              <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                {secondsLeft}s
              </span>
            </div>
            <p className="text-xs text-slate-600 leading-snug mt-0.5">{activeTask.message}</p>
          </div>

          <button
            type="button"
            disabled={isUndoing}
            onClick={() => void triggerUndo()}
            className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all active:scale-95 disabled:opacity-60 ${palette.btn}`}
          >
            <RotateCcw className={`h-3.5 w-3.5 ${isUndoing ? 'animate-spin' : ''}`} />
            {isUndoing ? 'Reverting...' : 'Undo'}
          </button>

          <button
            type="button"
            onClick={dismissUndo}
            aria-label="Dismiss"
            className="shrink-0 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Smooth 5-second countdown progress bar */}
        <div className="h-1 w-full bg-slate-100">
          <div
            className={`h-full transition-all duration-100 ease-linear ${palette.bar}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </div>
  );
};