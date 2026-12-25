'use client';

import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export function UndoToast({ message, onUndo, onClose, durationMs = 6000 }: { message: string; onUndo: () => void; onClose: () => void; durationMs?: number }) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const t = setTimeout(() => close.current(), durationMs);
    return () => clearTimeout(t);
  }, [durationMs]);

  return (
    <div role="status" className="fixed bottom-[calc(var(--nav)+1rem)] md:bottom-6 inset-x-4 md:inset-x-auto md:end-10 z-50 flex items-center gap-3 ps-4 pe-1 h-14 rounded-lg bg-ink text-page shadow-[0_12px_32px_rgb(0_0_0/0.3)]">
      <span className="flex-1">{message}</span>
      <button onClick={onUndo} className="h-11 px-3 font-semibold underline underline-offset-4">رجّعها</button>
      <button onClick={onClose} aria-label="اقفل" className="grid place-items-center w-11 h-11"><X className="w-4 h-4" /></button>
    </div>
  );
}
