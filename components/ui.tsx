'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';

/** The browser's own modal: keeps keyboard focus inside, closes with Esc, sits above everything. */
export function Dialog({ open, onClose, title, wide, children }: {
  open: boolean; onClose: () => void; title: string; wide?: boolean; children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!open || !d || d.open) return;
    d.showModal();
    d.querySelector<HTMLElement>('[data-autofocus]')?.focus();
  }, [open]);
  if (!open) return null;
  return (
    <dialog ref={ref} aria-labelledby={id} onClose={(e) => e.target === e.currentTarget && onClose()} className={`dialog ${wide ? 'sm:max-w-2xl' : 'sm:max-w-lg'}`}>
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 ps-5 pe-2 py-2 bg-card border-b border-line">
        <h2 id={id} className="text-base">{title}</h2>
        <button type="button" className="btn-icon" onClick={onClose} aria-label="اقفل"><X className="w-5 h-5" /></button>
      </header>
      <div className="p-5">{children}</div>
    </dialog>
  );
}

export function DialogActions({ children }: { children: React.ReactNode }) {
  return <div className="sticky bottom-0 -mx-5 !-mb-5 !mt-6 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex flex-wrap justify-end gap-2 bg-card border-t border-line">{children}</div>;
}

interface Question { text: string; yes: string; no?: string; done: (ok: boolean) => void }
let show: ((q: Question) => void) | undefined;

/** Asks before something that cannot be undone. `yes` names the action. */
export const ask = (text: string, yes: string) =>
  new Promise<boolean>((done) => (show ? show({ text, yes, no: 'سيبها', done }) : done(false)));
export const tell = (text: string) =>
  new Promise<boolean>((done) => (show ? show({ text, yes: 'تمام', done }) : done(false)));

export function AskHost() {
  const [q, setQ] = useState<Question | null>(null);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    show = setQ;
    return () => { show = undefined; };
  }, []);
  useEffect(() => { if (q && !ref.current?.open) ref.current?.showModal(); }, [q]);
  if (!q) return null;
  const end = (ok: boolean) => { q.done(ok); setQ(null); };
  return (
    <dialog ref={ref} role="alertdialog" aria-describedby="ask-text" onClose={() => end(false)} className="dialog sm:max-w-sm">
      <p id="ask-text" className="p-5 text-base leading-relaxed">{q.text}</p>
      <div className="px-5 pb-5 flex justify-end gap-2">
        {q.no && <button className="btn-quiet" onClick={() => end(false)}>{q.no}</button>}
        <button className="btn-primary" onClick={() => end(true)}>{q.yes}</button>
      </div>
    </dialog>
  );
}

/** Title of a screen, written on the red frame. */
export function PageHeader({ title, note, children }: { title: string; note?: string; children?: React.ReactNode }) {
  return (
    <header className="on-frame flex flex-wrap items-end justify-between gap-x-4 gap-y-3 px-4 md:px-5 xl:px-7 pt-4 md:pt-6 xl:pt-8 pb-5 text-white">
      <div>
        <h1 className="text-xl md:text-2xl font-bold">{title}</h1>
        {note && <p className="mt-0.5 text-sm">{note}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}

/** The screen inside the case: everything you work on sits here. */
export function Sheet({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`flex-1 bg-page rounded-t-case md:rounded-case p-4 md:p-5 xl:p-7 pb-[calc(var(--nav)+3rem)] md:pb-5 xl:pb-7 ${className}`}>{children}</div>;
}

export function Empty({ text, action, onAction }: { text: string; action?: string; onAction?: () => void }) {
  return (
    <div className="py-10 px-5 text-center text-soft">
      <p>{text}</p>
      {action && <button className="btn-quiet mt-4" onClick={onAction}>{action}</button>}
    </div>
  );
}

/** Pick one of a few. */
export function Choice<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex max-w-full overflow-x-auto p-1 gap-1 rounded-md bg-sunk">
      {options.map(([id, text]) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}
          className={`h-10 mouse:h-8 px-3 rounded text-sm whitespace-nowrap transition-colors ${value === id ? 'bg-card text-ink font-medium shadow-[0_0_0_1px_rgb(var(--line))]' : 'text-soft hover:text-ink'}`}>
          {text}
        </button>
      ))}
    </div>
  );
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="label">{label}</span>{children}</label>;
}

export function Progress({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} className="h-2 rounded-full bg-sunk overflow-hidden">
      <div className="h-full rounded-full bg-brand transition-[width] duration-300" style={{ width: `${pct}%` }} />
    </div>
  );
}
