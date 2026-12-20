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
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 pointer-events-none">
      <div
        role="status"
        aria-live="polite"
        className={`pointer-events-auto w-full max-w-md rounded-2xl border-2 px-5 py-4 shadow-2xl ring-4 flex items-start gap-3.5 transition-all ${
          isError
            ? 'bg-red-600 text-white border-red-700 ring-red-500/30'
            : 'bg-emerald-600 text-white border-emerald-700 ring-emerald-500/30'
        }`}
      >
        {isError ? (
          <AlertCircle className="h-6 w-6 text-white shrink-0 mt-0.5" />
        ) : (
          <CheckCircle2 className="h-6 w-6 text-white shrink-0 mt-0.5" />
        )}
        <div className="text-sm sm:text-base font-semibold leading-snug flex-1">
          {message}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close notification"
          className="rounded-lg p-1 text-white/85 hover:bg-white/15 hover:text-white transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};