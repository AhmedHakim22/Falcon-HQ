import { useSyncExternalStore } from 'react';

interface PromptEvent extends Event { prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' }> }

/** prompt: the browser can install by itself. ios / android: the person has to use the browser's menu. */
export type InstallWay = 'prompt' | 'ios' | 'android' | null;

let waiting: PromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((f) => f());

// Listens from the moment the file loads: the browser offers this once, sometimes before the first screen is drawn.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); waiting = e as PromptEvent; changed(); });
  window.addEventListener('appinstalled', () => { waiting = null; installed = true; changed(); });
}

export const isInstalledApp = () =>
  matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

export function installWay(ua: string, touchPoints: number, canPrompt: boolean, done: boolean): InstallWay {
  if (done) return null;
  if (canPrompt) return 'prompt';
  // An iPad calls itself a Mac; only its touch screen gives it away.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)) return 'ios';
  return /Android/.test(ua) ? 'android' : null;
}

export const useInstallWay = () => useSyncExternalStore(
  (f) => { listeners.add(f); return () => listeners.delete(f); },
  () => installWay(navigator.userAgent, navigator.maxTouchPoints, !!waiting, installed || isInstalledApp()),
  () => null,
);

export async function promptInstall() {
  const e = waiting;
  waiting = null; // the browser accepts each offer once
  await e?.prompt();
  changed();
}
