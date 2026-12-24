'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AudioLines } from 'lucide-react';

/** Speak instead of typing. Uses the browser's own recogniser; hidden where there is none. */
export function DictateButton({ onText }: { onText: (text: string) => void }) {
  const [on, setOn] = useState(false);
  const [supported, setSupported] = useState(false);
  const rec = useRef<any>(null);
  const cb = useRef(onText);
  cb.current = onText;

  useEffect(() => {
    setSupported('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);
    return () => rec.current?.abort();
  }, []);
  if (!supported) return null;

  const toggle = () => {
    if (on) return rec.current?.stop();
    const Recognition = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
    const r = new Recognition();
    r.lang = 'ar-EG';
    r.onresult = (e: any) => cb.current(Array.from(e.results as any[]).map((x: any) => x[0].transcript).join(' ').trim());
    r.onend = () => setOn(false);
    r.onerror = () => setOn(false);
    rec.current = r;
    r.start();
    setOn(true);
  };

  return (
    <button type="button" onClick={toggle} aria-pressed={on} title={on ? 'بيسمعك، دوس لما تخلص' : 'قول العنوان بصوتك'} aria-label="قول العنوان بصوتك"
      className={`${on ? 'btn-primary' : 'btn-quiet'} px-3 h-11 md:h-11`}>
      <AudioLines className="w-5 h-5" />
    </button>
  );
}
