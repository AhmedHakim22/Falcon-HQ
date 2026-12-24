'use client';

import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Pause, Play, Square, Trash2 } from 'lucide-react';
import type { VoiceClip } from '@/lib/types';
import { useRecorder } from '@/lib/useRecorder';

export const VoiceContext = createContext<(path: string) => Promise<string>>(async () => '');

let playing: HTMLAudioElement | null = null; // one recording at a time

export const clock = (s?: number) => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '');

export function VoicePlayer({ path, clip, duration, inverted }: { path?: string; clip?: VoiceClip; duration?: number; inverted?: boolean }) {
  const resolve = useContext(VoiceContext);
  const [state, setState] = useState<'idle' | 'loading' | 'playing' | 'error'>('idle');
  const audio = useRef<HTMLAudioElement | null>(null);

  useEffect(() => () => {
    audio.current?.pause();
    audio.current = null;
  }, [path, clip]);

  const toggle = async () => {
    if (state === 'loading') return;
    if (state === 'playing') return audio.current?.pause();
    try {
      if (!audio.current) {
        setState('loading');
        const el = new Audio(clip ? URL.createObjectURL(clip.blob) : await resolve(path!));
        el.onplay = () => setState('playing');
        el.onpause = el.onended = () => setState('idle');
        audio.current = el;
      }
      if (playing !== audio.current) playing?.pause();
      playing = audio.current;
      await audio.current.play();
    } catch {
      audio.current = null; // the link may have expired: the next press asks for a new one
      setState('error');
    }
  };

  return (
    <div className="flex items-center gap-3">
      <button type="button" onClick={toggle} aria-label={state === 'playing' ? 'وقف التسجيل' : 'شغّل التسجيل'}
        className={`w-11 h-11 rounded-full grid place-items-center shrink-0 ${inverted ? 'bg-white text-[#a82813]' : 'bg-ink text-page'}`}>
        {state === 'loading' ? <Loader2 className="w-4 h-4 animate-spin" /> : state === 'playing' ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
      </button>
      <span>
        {state === 'error' ? 'التسجيل مش راضي يفتح. جرب تاني.' : 'تسجيل صوتي'}
        <span className="block text-xs opacity-80 tabular-nums">{clock(duration ?? clip?.duration)}</span>
      </span>
    </div>
  );
}

/** Record / listen / remove, used by the new-idea and edit-idea forms. */
export function VoiceField({ path, duration, clip, onChange }: {
  path?: string; duration?: number; clip?: VoiceClip; onChange: (clip: VoiceClip | null) => void;
}) {
  const { recording, seconds, error, start, stop } = useRecorder(onChange);
  const has = !!clip || !!path;
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={recording ? stop : start} className={recording ? 'btn-primary' : 'btn-quiet'}>
          {recording ? <Square className="w-4 h-4 fill-current" /> : <Mic className="w-4 h-4" />}
          {recording ? <>وقف <span className="tabular-nums">{clock(seconds) || '0:00'}</span></> : has ? 'سجل من جديد' : 'سجل بصوتك'}
        </button>
        {has && !recording && (
          <>
            <VoicePlayer path={clip ? undefined : path} clip={clip} duration={clip?.duration ?? duration} />
            <button type="button" onClick={() => onChange(null)} aria-label="امسح التسجيل" title="امسح التسجيل" className="btn-icon"><Trash2 className="w-4 h-4" /></button>
          </>
        )}
      </div>
      {error && <p role="alert" className="mt-2 text-brand-ink">{error}</p>}
    </div>
  );
}
