import React, { useEffect } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

interface ToastBannerProps {
  message: string | null;
  type?: 'success' | 'error';
  variant?: 'success' | 'error';
  onClose: () => void;
  durationMs?: number;
}

export const ToastBanner: React.FC<ToastBannerProps> = ({
  message,
  type,
  variant,
  onClose,
  durationMs = 4500,
}) => {
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onClose, durationMs);
    return () => clearTimeout(t);
  }, [message, durationMs, onClose]);

  if (!message) return null;

  const resolvedVariant = variant ?? type ?? 'success';
  const isError = resolvedVariant === 'error';

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/15 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="status"
        aria-live="polite"
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-md overflow-hidden rounded-2xl bg-white border shadow-[0_20px_50px_-12px_rgba(15,23,42,0.22)] ${
          isError ? 'border-red-200/80' : 'border-emerald-200/80'
        }`}
      >
        <div
          className={`h-1 w-full ${isError ? 'bg-red-500' : 'bg-emerald-500'}`}
        />

        <div className="p-5 flex items-start gap-4">
          <div
            className={`shrink-0 flex h-11 w-11 items-center justify-center rounded-full ${
              isError ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-600'
            }`}
          >
            {isError ? (
              <AlertCircle className="h-5 w-5" />
            ) : (
              <CheckCircle2 className="h-5 w-5" />
            )}
          </div>

          <div className="flex-1 min-w-0 pt-0.5">
            <h4 className="text-sm font-semibold text-slate-900">
              {isError ? (/already/i.test(message) ? 'Already Pending Approval' : 'Action Failed') : 'Request Sent'}
            </h4>
            <p className="mt-1 text-sm text-slate-600 leading-relaxed">
              {message}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close notification"
            className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-5 pb-4 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              isError
                ? 'bg-red-600 hover:bg-red-700 text-white'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
            }`}
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
};