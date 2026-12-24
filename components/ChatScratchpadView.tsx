'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Mic, SendHorizontal, Square, Trash2 } from 'lucide-react';
import { ChatThought, VoiceClip } from '@/lib/types';
import { useRecorder } from '@/lib/useRecorder';
import { when } from '@/lib/format';
import { ask, Empty, PageHeader, Sheet } from './ui';
import { VoicePlayer, clock } from './VoicePlayer';

interface ChatScratchpadViewProps {
  thoughts: ChatThought[];
  onAddThought: (d: { text?: string; voice?: VoiceClip }) => void;
  onConvertToIdea: (thought: ChatThought) => void;
  onConvertToTask: (thought: ChatThought) => void;
  onDeleteThought: (id: string) => void;
  currentUser: string;
}

export function ChatScratchpadView({
  thoughts,
  onAddThought,
  onConvertToIdea,
  onConvertToTask,
  onDeleteThought,
  currentUser,
}: ChatScratchpadViewProps) {
  const [inputText, setInputText] = useState('');
  const streamRef = useRef<HTMLDivElement | null>(null);
  const { recording: isRecording, seconds: recordingSeconds, error, start: startRecording, stop: stopRecording } =
    useRecorder((voice) => onAddThought({ voice }));

  // Follow the conversation only when a message is added, not on every sync.
  const lastId = thoughts[thoughts.length - 1]?.id;
  useEffect(() => {
    const el = streamRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lastId]);

  const handleSendText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    onAddThought({ text: inputText.trim() });
    setInputText('');
  };

  return (
    <>
      <PageHeader title="الشات" />
      <Sheet className="!p-0 !pb-16 md:!pb-0 flex flex-col overflow-hidden h-[calc(100dvh-7.9rem)] md:h-auto md:max-h-[calc(100dvh-7.5rem)] !flex-none md:min-h-[calc(100dvh-7.5rem)]">
        <div ref={streamRef} className="flex-1 overflow-y-auto p-4 md:p-7">
          {thoughts.length === 0 && <Empty text="اكتب أو سجل أي حاجة تيجي على بالك، وحوّلها بعدين لفكرة أو مهمة." />}
          <ol className="max-w-3xl mx-auto space-y-5">
            {thoughts.map((item) => {
              const mine = item.sender === currentUser;
              return (
                <li key={item.id} className={`flex flex-col ${mine ? 'items-start' : 'items-end'}`}>
                  <p className="mb-1 text-xs text-soft">{mine ? '' : `${item.sender}، `}{when(item.createdAt)}</p>
                  <div className={`max-w-[85%] px-4 py-3 rounded-lg ${mine ? 'bg-brand text-white rounded-ss-sm' : 'bg-card border border-line rounded-se-sm'}`}>
                    {item.text && <p className="whitespace-pre-wrap break-words text-base" dir="auto">{item.text}</p>}
                    {item.voicePath && <VoicePlayer path={item.voicePath} duration={item.voiceDuration} inverted={mine} />}
                  </div>
                  <div className="flex items-center gap-3 text-xs text-soft">
                    {item.convertedTo ? <span className="py-2">{item.convertedTo.type === 'idea' ? 'بقت فكرة' : 'بقت مهمة'}</span> : (
                      <>
                        <button onClick={() => onConvertToIdea(item)} className="py-2.5 md:py-1.5 hover:text-ink hover:underline underline-offset-4">خليها فكرة</button>
                        <button onClick={() => onConvertToTask(item)} className="py-2.5 md:py-1.5 hover:text-ink hover:underline underline-offset-4">خليها مهمة</button>
                      </>
                    )}
                    <button aria-label="امسح الرسالة" title="امسح" onClick={async () => { if (await ask('الرسالة دي هتتمسح ومش هترجع.', 'امسحها')) onDeleteThought(item.id); }} className="p-2.5 md:p-1.5 hover:text-ink"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
        <form onSubmit={handleSendText} className="p-3 md:px-7 bg-card border-t border-line">
          {error && <p role="alert" className="mb-2 text-brand-ink">{error}</p>}
          <div className="max-w-3xl mx-auto flex items-center gap-2">
            {isRecording ? (
              <button type="button" onClick={stopRecording} className="btn-primary flex-1"><Square className="w-4 h-4 fill-current" />ابعت التسجيل <span className="tabular-nums">{clock(recordingSeconds) || '0:00'}</span></button>
            ) : (
              <>
                <button type="button" onClick={startRecording} className="btn-quiet px-3" aria-label="سجل رسالة صوتية" title="سجل"><Mic className="w-5 h-5" /></button>
                <input dir="auto" aria-label="الرسالة" value={inputText} onChange={(e) => setInputText(e.target.value)} placeholder="اكتب رسالة" className="field flex-1" />
                <button type="submit" disabled={!inputText.trim()} className="btn-primary px-3" aria-label="ابعت" title="ابعت"><SendHorizontal className="w-5 h-5 -scale-x-100" /></button>
              </>
            )}
          </div>
        </form>
      </Sheet>
    </>
  );
}
