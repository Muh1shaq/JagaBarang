'use client';

import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useJagaBarang } from '@/context/JagaBarangContext';

export function ToastStack() {
  const { toasts, dismissToast } = useJagaBarang();

  return (
    <div className="pointer-events-none fixed bottom-20 right-4 z-[60] flex max-w-sm flex-col gap-2 md:bottom-6 md:right-6">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-semibold shadow-lg sm:text-sm ${
            toast.variant === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : toast.variant === 'info'
              ? 'border-slate-200 bg-slate-900 text-white'
              : 'border-teal-200 bg-teal-900 text-white'
          }`}
        >
          {toast.variant === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          ) : toast.variant === 'info' ? (
            <Info className="h-4 w-4 shrink-0 text-teal-300" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-300" />
          )}
          <span className="flex-1">{toast.text}</span>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            className="opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
