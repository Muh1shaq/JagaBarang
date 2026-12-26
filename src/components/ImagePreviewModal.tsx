'use client';

import React from 'react';
import { ExternalLink, X } from 'lucide-react';
import { isPdfDocumentUrl } from '@/lib/security/fileSecurity';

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

  const isPdf = isPdfDocumentUrl(imageUrl);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <h3 className="truncate text-sm font-bold text-slate-900">
            {title || 'Pratinjau Dokumen / Foto'}
          </h3>
          <div className="flex items-center gap-2">
            {isPdf && (
              <a
                href={imageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-teal-700 hover:bg-slate-50"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Buka Tab Baru
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
        <div className="flex max-h-[80vh] items-center justify-center bg-slate-900 p-2">
          {isPdf ? (
            <iframe
              src={imageUrl}
              title={title || 'Dokumen PDF'}
              className="h-[74vh] w-full rounded-lg bg-white"
            />
          ) : (
            <img
              src={imageUrl}
              alt={title || 'Dokumen'}
              className="max-h-[76vh] w-auto rounded-lg object-contain"
            />
          )}
        </div>
      </div>
    </div>
  );
}
