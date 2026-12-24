'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { VoiceClip } from './types';

const TYPES = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/aac', 'audio/ogg'];
export const MAX_SECONDS = 600;

/** One recorder for the whole app. iPhones record mp4, everything else webm. */
export function useRecorder(onClip: (clip: VoiceClip) => void) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const cancelled = useRef(false);
  const cb = useRef(onClip);
  cb.current = onClip;

  const stop = useCallback(() => {
    if (rec.current?.state === 'recording') rec.current.stop();
  }, []);

  const start = useCallback(async () => {
    setError(null);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError('اسمح للموقع يستخدم المايك من إعدادات المتصفح.');
      return;
    }
    const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
    // Speech needs far less than the default bitrate: about 0.25 MB a minute.
    const r = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), audioBitsPerSecond: 32_000 });
    const chunks: Blob[] = [];
    const startedAt = Date.now();
    cancelled.current = false;
    const tick = setInterval(() => {
      const s = Math.round((Date.now() - startedAt) / 1000);
      setSeconds(s);
      if (s >= MAX_SECONDS) r.stop();
    }, 500);
    r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    r.onstop = () => {
      clearInterval(tick);
      stream.getTracks().forEach((t) => t.stop());
      setRecording(false);
      setSeconds(0);
      if (cancelled.current || !chunks.length) return;
      cb.current({
        blob: new Blob(chunks, { type: (r.mimeType || 'audio/webm').split(';')[0] }),
        duration: Math.max(1, Math.round((Date.now() - startedAt) / 1000)),
      });
    };
    rec.current = r;
    r.start(1000);
    setRecording(true);
  }, []);

  useEffect(() => () => {
    cancelled.current = true;
    if (rec.current?.state === 'recording') rec.current.stop();
  }, []);

  return { recording, seconds, error, start, stop };
}
