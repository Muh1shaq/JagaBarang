'use client';

import React from 'react';
import { X } from 'lucide-react';

export function ImagePreviewModal({
  imageUrl,
  title,
  onClose,
}: {
  imageUrl: string | null;
  title?: string;
  onClose: () => void;
}) {
  if (!imageUrl) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <h3 className="truncate text-sm font-bold text-slate-900">
            {title || 'Pratinjau Dokumen / Foto'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex max-h-[80vh] items-center justify-center bg-slate-900 p-2">
          <img
            src={imageUrl}
            alt={title || 'Dokumen'}
            className="max-h-[76vh] w-auto rounded-lg object-contain"
          />
        </div>
      </div>
    </div>
  );
}
