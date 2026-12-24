'use client';

import React, { useEffect, useState } from 'react';
import type { Idea, IdeaType, VoiceClip } from '@/lib/types';
import { DictateButton } from './DictateButton';
import { Choice, Dialog, DialogActions, Field } from './ui';
import { VoiceField } from './VoicePlayer';

interface QuickCaptureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveIdea: (idea: Partial<Idea>, voice: VoiceClip | undefined, startScript: boolean) => void;
  currentUser: string;
  /** Pre-filled when a link is shared to the app from TikTok / Instagram. */
  shared?: { title: string; sourceUrl: string } | null;
}

/** What was typed stays here if the form is closed by mistake. */
export function QuickCaptureModal({ isOpen, onClose, onSaveIdea, currentUser, shared }: QuickCaptureModalProps) {
  const [title, setTitle] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [ideaType, setIdeaType] = useState<IdeaType>('content');
  const [creator, setCreator] = useState(currentUser);
  const [notes, setNotes] = useState('');
  const [voice, setVoice] = useState<VoiceClip | undefined>();

  useEffect(() => {
    if (!isOpen || !shared) return;
    setTitle(shared.title);
    setSourceUrl(shared.sourceUrl);
  }, [isOpen, shared]);

  const canSave = !!title.trim() || !!voice;
  const save = (startScript: boolean) => {
    if (!canSave) return;
    onSaveIdea({ title: title.trim() || 'فكرة من تسجيل صوتي', sourceUrl: sourceUrl.trim(), ideaType, notes: notes.trim(), creatorName: creator }, voice, startScript);
    setTitle('');
    setSourceUrl('');
    setNotes('');
    setVoice(undefined);
    setCreator(currentUser);
    onClose();
  };

  return (
    <Dialog open={isOpen} onClose={onClose} title="فكرة جديدة">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(false); }}>
        <div>
          <label htmlFor="idea-title" className="label">الفكرة</label>
          <div className="flex gap-2">
            <input id="idea-title" data-autofocus dir="auto" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مقارنة جراب فالكون بجراب عادي" className="field" />
            <DictateButton onText={(t) => setTitle((old) => (old ? `${old} ${t}` : t))} />
          </div>
        </div>
        <VoiceField clip={voice} onChange={(c) => setVoice(c ?? undefined)} />
        <div className="flex flex-wrap gap-x-6 gap-y-4">
          <div><span className="label">النوع</span><Choice label="النوع" value={ideaType} onChange={setIdeaType} options={[['content', 'محتوى'], ['product', 'منتج'], ['problem', 'حل مشكلة']]} /></div>
          <div><span className="label">فكرة مين</span><Choice label="فكرة مين" value={creator} onChange={setCreator} options={[['أحمد', 'أحمد'], ['معاذ', 'معاذ']]} /></div>
        </div>
        <Field label="ملاحظات"><textarea dir="auto" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="field" /></Field>
        <Field label="رابط فيديو شبهها"><input type="url" dir="ltr" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="https://" className="field" /></Field>
        <DialogActions>
          <button type="button" disabled={!canSave} onClick={() => save(true)} className="btn-quiet">احفظ واكتب السكريبت</button>
          <button disabled={!canSave} className="btn-primary">احفظ الفكرة</button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
