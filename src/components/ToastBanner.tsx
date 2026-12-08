import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useCampus } from '../context/CampusContext';

export function ToastBanner() {
  const { toast, clearToast } = useCampus();

  if (!toast) return null;

  const config = {
    success: {
      bg: 'bg-slate-900 text-white border-slate-800',
      icon: <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />,
    },
    error: {
      bg: 'bg-rose-950 text-white border-rose-900',
      icon: <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />,
    },
    info: {
      bg: 'bg-slate-900 text-white border-slate-800',
      icon: <Info className="w-4 h-4 text-blue-300 shrink-0" />,
    },
  }[toast.type];

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 max-w-md"
    >
      <div
        className={`flex items-center gap-3 px-4 py-3 rounded-lg border shadow-lg text-sm font-medium ${config.bg}`}
      >
        {config.icon}
        <span className="flex-1">{toast.message}</span>
        <button
          type="button"
          onClick={clearToast}
          aria-label="Dismiss notification"
          className="text-slate-400 hover:text-white cursor-pointer p-0.5"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
