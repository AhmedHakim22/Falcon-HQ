'use client';

import React, { useState } from 'react';
import { ExternalLink, Pencil, Search, Trash2 } from 'lucide-react';
import type { Idea, IdeaStatus, IdeaType } from '@/lib/types';
import { resolveIdeaType } from '@/lib/types';
import { count, num, shortDate } from '@/lib/format';
import { priorityLabel } from '@/lib/priority';
import { Choice, Empty, PageHeader, Sheet } from './ui';
import { VoicePlayer } from './VoicePlayer';

export const IDEA_STATUS: Record<IdeaStatus, string> = {
  inbox: 'جديدة', evaluating: 'بتتدرس', scripting: 'بيتكتب', action_plan: 'خطة عمل', ready_to_film: 'جاهز للتصوير',
  filmed: 'مونتاج', published: 'اتنشر', archived: 'مؤرشف',
};
export const IDEA_TYPE: Record<IdeaType, string> = { content: 'محتوى', product: 'منتج', problem: 'حل مشكلة' };

interface IdeaBankViewProps {
  ideas: Idea[];
  scriptedIdeaIds: Set<string>;
  onOpenQuickCapture: () => void;
  onOpenPriorityModal: (idea: Idea) => void;
  onEditIdea: (idea: Idea) => void;
  onStartScriptFromIdea: (idea: Idea) => void;
  onDeleteIdea: (ideaId: string) => void;
}

export function IdeaBankView({ ideas, scriptedIdeaIds, onOpenQuickCapture, onOpenPriorityModal, onEditIdea, onStartScriptFromIdea, onDeleteIdea }: IdeaBankViewProps) {
  const [query, setQuery] = useState('');
  const [type, setType] = useState<'all' | IdeaType>('all');
  const [status, setStatus] = useState<'all' | IdeaStatus>('all');
  const [sort, setSort] = useState<'new' | 'score' | 'unrated'>('new');

  const active = ideas.filter((i) => !i.isDeleted);
  const q = query.trim().toLowerCase();
  const shown = active
    .filter((i) => (!q || i.title.toLowerCase().includes(q) || i.notes?.toLowerCase().includes(q))
      && (type === 'all' || resolveIdeaType(i) === type)
      && (status === 'all' ? i.status !== 'archived' : i.status === status))
    .sort((a, b) =>
      sort === 'score' ? (b.totalPriorityScore ?? -1) - (a.totalPriorityScore ?? -1)
      : sort === 'unrated' ? Number(!!a.totalPriorityScore) - Number(!!b.totalPriorityScore)
      : b.createdAt.localeCompare(a.createdAt));
  const filtered = !!q || type !== 'all' || status !== 'all';

  return (
    <>
      <PageHeader title="الأفكار" note={count(active.length, 'فكرة واحدة', 'فكرتين', 'أفكار')} />
      <Sheet>
        <div className="flex flex-wrap gap-2 mb-5">
          <div className="relative w-full md:w-72">
            <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-soft pointer-events-none" />
            <input type="search" dir="auto" aria-label="دور في الأفكار" placeholder="دور في الأفكار" value={query} onChange={(e) => setQuery(e.target.value)} className="field ps-9" />
          </div>
          <Choice label="النوع" value={type} onChange={setType} options={[['all', 'الكل'], ['content', 'محتوى'], ['product', 'منتج'], ['problem', 'حل مشكلة']]} />
          <select aria-label="المرحلة" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="field w-auto">
            <option value="all">كل المراحل</option>
            {(Object.keys(IDEA_STATUS) as IdeaStatus[]).map((k) => <option key={k} value={k}>{IDEA_STATUS[k]}</option>)}
          </select>
          <select aria-label="الترتيب" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="field w-auto">
            <option value="new">الأحدث الأول</option>
            <option value="score">الأقوى الأول</option>
            <option value="unrated">اللي ماتقيمتش الأول</option>
          </select>
        </div>

        {shown.length === 0 && (filtered
          ? <Empty text="مفيش فكرة بالمواصفات دي." action="اعرض كل الأفكار" onAction={() => { setQuery(''); setType('all'); setStatus('all'); }} />
          : <Empty text="لسه مفيش أفكار." action="سجل أول فكرة" onAction={onOpenQuickCapture} />)}

        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((idea) => {
            const score = idea.totalPriorityScore;
            return (
              <li key={idea.id} className="card p-4 flex flex-col">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-base break-words min-w-0">{idea.title}</h2>
                  <button onClick={() => onOpenPriorityModal(idea)} aria-label={score ? `التقييم ${num(score)} من 100، عدّله` : 'قيّم الفكرة'} title={priorityLabel(score)}
                    className={`shrink-0 grid place-items-center min-w-11 h-11 px-2 rounded-md font-display font-bold ${
                      !score ? 'border border-dashed border-soft text-xs font-medium text-soft hover:text-ink' : score >= 80 ? 'bg-brand text-white text-lg' : 'bg-sunk text-ink text-lg'}`}>
                    {score ? num(score) : 'قيّم'}
                  </button>
                </div>
                {idea.notes && <p className="mt-2 text-soft whitespace-pre-line break-words line-clamp-4">{idea.notes}</p>}
                {idea.voicePath && <div className="mt-3"><VoicePlayer path={idea.voicePath} duration={idea.voiceDuration} /></div>}
                {idea.sourceUrl && <a href={idea.sourceUrl} target="_blank" rel="noopener noreferrer" className="btn-text mt-1 self-start"><ExternalLink className="w-4 h-4" />افتح المصدر</a>}
                <p className="mt-3 mb-3 text-xs text-soft">
                  {IDEA_TYPE[resolveIdeaType(idea)]}، {IDEA_STATUS[idea.status]}. {idea.creatorName}{idea.assigneeName && idea.assigneeName !== idea.creatorName ? `، والتنفيذ على ${idea.assigneeName}` : ''}، {shortDate(idea.createdAt)}
                </p>
                <div className="mt-auto flex items-center gap-1 pt-3 border-t border-line">
                  <button onClick={() => onStartScriptFromIdea(idea)} className="btn-quiet flex-1">{scriptedIdeaIds.has(idea.id) ? 'افتح السكريبت' : 'اكتب السكريبت'}</button>
                  <button onClick={() => onEditIdea(idea)} className="btn-icon" aria-label="عدّل الفكرة" title="عدّل"><Pencil className="w-4 h-4" /></button>
                  <button onClick={() => onDeleteIdea(idea.id)} className="btn-icon" aria-label="انقل الفكرة للسلة" title="للسلة"><Trash2 className="w-4 h-4" /></button>
                </div>
              </li>
            );
          })}
        </ul>
      </Sheet>
    </>
  );
}
