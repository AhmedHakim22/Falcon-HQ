'use client';

import React, { useState } from 'react';
import type { Idea, IdeaStatus, IdeaType, VoiceClip } from '@/lib/types';
import { resolveDbCategory, resolveIdeaType } from '@/lib/types';
import { IDEA_STATUS } from './IdeaBankView';
import { Choice, Dialog, DialogActions, Field } from './ui';
import { VoiceField } from './VoicePlayer';

interface Props { idea: Idea | null; onClose: () => void; onSave: (idea: Idea, voice?: VoiceClip | null) => void }

export function EditIdeaModal({ idea, onClose, onSave }: Props) {
  return (
    <Dialog open={!!idea} onClose={onClose} title="عدّل الفكرة">
      {/* Keyed by id: a background sync must not wipe what is being typed. */}
      {idea && <Form key={idea.id} idea={idea} onClose={onClose} onSave={onSave} />}
    </Dialog>
  );
}

function Form({ idea, onClose, onSave }: Props & { idea: Idea }) {
  const [title, setTitle] = useState(idea.title);
  const [ideaType, setIdeaType] = useState<IdeaType>(resolveIdeaType(idea));
  const [status, setStatus] = useState<IdeaStatus>(idea.status);
  const [creator, setCreator] = useState(idea.creatorName);
  const [assignee, setAssignee] = useState(idea.assigneeName ?? '');
  const [notes, setNotes] = useState(idea.notes ?? '');
  const [sourceUrl, setSourceUrl] = useState(idea.sourceUrl ?? '');
  // undefined = untouched, null = removed, clip = replaced
  const [voice, setVoice] = useState<VoiceClip | null | undefined>();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const sameType = ideaType === resolveIdeaType(idea);
    onSave({
      ...idea, title: title.trim(), ideaType, category: sameType ? idea.category : resolveDbCategory({ ideaType }), status,
      creatorName: creator, assigneeName: assignee || undefined, notes: notes.trim(), sourceUrl: sourceUrl.trim(),
    }, voice);
    onClose();
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="الفكرة"><textarea dir="auto" rows={2} required value={title} onChange={(e) => setTitle(e.target.value)} className="field" /></Field>
      <div><span className="label">النوع</span><Choice label="النوع" value={ideaType} onChange={setIdeaType} options={[['content', 'محتوى'], ['product', 'منتج'], ['problem', 'حل مشكلة']]} /></div>
      <div className="flex flex-wrap gap-x-6 gap-y-4">
        <div><span className="label">فكرة مين</span><Choice label="فكرة مين" value={creator} onChange={setCreator} options={[['أحمد', 'أحمد'], ['معاذ', 'معاذ']]} /></div>
        <div><span className="label">التنفيذ على</span><Choice label="التنفيذ على" value={assignee} onChange={setAssignee} options={[['', 'لسه'], ['أحمد', 'أحمد'], ['معاذ', 'معاذ'], ['كلاهما', 'الاتنين']]} /></div>
      </div>
      <Field label="المرحلة">
        <select value={status} onChange={(e) => setStatus(e.target.value as IdeaStatus)} className="field">
          {(Object.keys(IDEA_STATUS) as IdeaStatus[]).map((k) => <option key={k} value={k}>{IDEA_STATUS[k]}</option>)}
        </select>
      </Field>
      <VoiceField path={voice === undefined ? idea.voicePath : undefined} duration={idea.voiceDuration} clip={voice ?? undefined} onChange={setVoice} />
      <Field label="ملاحظات"><textarea dir="auto" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className="field" /></Field>
      <Field label="رابط فيديو شبهها"><input type="url" dir="ltr" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="https://" className="field" /></Field>
      <DialogActions>
        <button type="button" onClick={onClose} className="btn-quiet">إلغاء</button>
        <button className="btn-primary">احفظ التعديل</button>
      </DialogActions>
    </form>
  );
}
