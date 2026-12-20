import React, { useEffect } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

interface ToastBannerProps {
  message: string | null;
  variant?: 'success' | 'error';
  onClose: () => void;
}

export function ToastBanner({ message, variant = 'success', onClose }: ToastBannerProps) {
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onClose, 4500);
    return () => clearTimeout(t);
  }, [message, onClose]);

  if (!message) return null;

  const isError = variant === 'error';

  return (
    <div
      className={`fixed top-5 right-5 z-50 max-w-md rounded-xl border px-4 py-3.5 shadow-xl flex items-start gap-3 ${
        isError
          ? 'border-red-200 bg-red-50 text-red-950'
          : 'border-emerald-200 bg-white text-gray-900'
      }`}
    >
      {isError ? (
        <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
      ) : (
        <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
      )}
      <div className="text-sm font-medium leading-snug flex-1">{message}</div>
      <button
        type="button"
        onClick={onClose}
        className={isError ? 'text-red-500 hover:text-red-800' : 'text-gray-400 hover:text-gray-700'}
        aria-label="Close notification"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}