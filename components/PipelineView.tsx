'use client';

import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, FileText, Undo2 } from 'lucide-react';
import type { Idea, IdeaStatus, Script } from '@/lib/types';
import { resolveIdeaType } from '@/lib/types';
import { num, videos as countVideos } from '@/lib/format';
import { ARABIC_DAYS, formatLocalDate, getWeekInfo } from '@/lib/taskWeekUtils';
import { PageHeader, Sheet } from './ui';

type Stage = Extract<IdeaStatus, 'inbox' | 'scripting' | 'ready_to_film' | 'filmed' | 'published'>;
const STAGES: { id: Stage; label: string; next?: Stage; action?: string; empty: string }[] = [
  { id: 'inbox', label: 'أفكار', next: 'scripting', action: 'اكتب السكريبت', empty: 'سجل فكرة جديدة وهتظهر هنا.' },
  { id: 'scripting', label: 'بيتكتب', next: 'ready_to_film', action: 'جاهز للتصوير', empty: 'ابدأ سكريبت من عمود الأفكار.' },
  { id: 'ready_to_film', label: 'جاهز للتصوير', next: 'filmed', action: 'اتصوّر', empty: 'اعتمد سكريبت عشان يوصل هنا.' },
  { id: 'filmed', label: 'مونتاج', next: 'published', action: 'اتنشر', empty: 'مفيش فيديو في المونتاج.' },
  { id: 'published', label: 'اتنشر', empty: 'لسه مفيش فيديو اتنشر.' },
];
const stageOf = (i: Idea): Stage => (i.status === 'evaluating' || i.status === 'action_plan' ? 'inbox' : (i.status as Stage));
const FIRST = 6;

interface Props {
  ideas: Idea[];
  scripts: Script[];
  onOpenScript: (ideaId: string) => void;
  onSetStatus: (ideaId: string, status: IdeaStatus) => void;
  onPlan: (ideaId: string, date: string | undefined) => void;
}

export function PipelineView({ ideas, scripts, onOpenScript, onSetStatus, onPlan }: Props) {
  const [offset, setOffset] = useState(0);
  const [stage, setStage] = useState<Stage>('inbox');
  const [open, setOpen] = useState<Stage | null>(null);
  const today = formatLocalDate(new Date());

  // Operational problems are not videos; everything else can become one.
  const videos = useMemo(
    () => ideas.filter((i) => !i.isDeleted && i.status !== 'archived' && resolveIdeaType(i) !== 'problem'),
    [ideas],
  );
  const inStage = (s: Stage) => videos.filter((i) => stageOf(i) === s).sort((a, b) =>
    (a.plannedPublishDate ?? '9999').localeCompare(b.plannedPublishDate ?? '9999')
    || (b.totalPriorityScore ?? 0) - (a.totalPriorityScore ?? 0)
    || b.updatedAt.localeCompare(a.updatedAt));

  const week = getWeekInfo(offset);
  const days = ARABIC_DAYS.map((name, n) => {
    const d = new Date(week.startDate);
    d.setDate(d.getDate() + n);
    const key = formatLocalDate(d);
    return { name, key, day: d.getDate(), items: videos.filter((i) => i.plannedPublishDate === key) };
  });
  const late = videos.filter((i) => i.plannedPublishDate && i.plannedPublishDate < today && i.status !== 'published');

  const card = (idea: Idea, s: (typeof STAGES)[number]) => {
    const script = scripts.find((x) => x.ideaId === idea.id && !x.isDeleted);
    const overdue = !!idea.plannedPublishDate && idea.plannedPublishDate < today;
    return (
      <li key={idea.id} className="card p-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-sans text-sm break-words min-w-0">{idea.title}</h3>
          {idea.totalPriorityScore ? <span className="font-display font-semibold text-soft">{num(idea.totalPriorityScore)}</span> : null}
        </div>
        <div className="flex items-center justify-between min-h-9">
          <p className="text-xs text-soft">{idea.assigneeName || idea.creatorName}</p>
          <div className="flex -me-2">
              {script && s.id !== 'inbox' && <button onClick={() => onOpenScript(idea.id)} aria-label="افتح السكريبت" title="افتح السكريبت" className="btn-icon"><FileText className="w-4 h-4" /></button>}
              {s.id !== 'inbox' && <button onClick={() => onSetStatus(idea.id, STAGES[STAGES.indexOf(s) - 1].id)} aria-label="رجّعه خطوة" title="رجّعه خطوة" className="btn-icon"><Undo2 className="w-4 h-4" /></button>}
          </div>
        </div>
        {s.id !== 'published' && (
          <label className={`flex flex-wrap items-center justify-between gap-x-2 text-xs ${overdue ? 'text-brand-ink font-semibold' : 'text-soft'}`}>
            <span className="whitespace-nowrap">{overdue ? 'فات ميعاده' : 'النشر'}<span className="sr-only"> {idea.title}</span></span>
            <input type="date" value={idea.plannedPublishDate ?? ''} onChange={(e) => onPlan(idea.id, e.target.value || undefined)}
              className="grow min-w-0 max-w-44 h-11 mouse:h-8 px-2 rounded bg-sunk text-ink text-base mouse:text-xs" />
          </label>
        )}
        {s.next && (
          <button onClick={() => (s.id === 'inbox' ? onOpenScript(idea.id) : onSetStatus(idea.id, s.next!))} className="btn-quiet w-full mt-2 px-2">{s.action}</button>
        )}
      </li>
    );
  };

  return (
    <>
      <PageHeader title="خط الإنتاج" note={late.length ? `${countVideos(late.length)} فات ميعاد النشر` : undefined}>
        <button onClick={() => setOffset(offset - 1)} aria-label="الأسبوع اللي قبله" className="btn-outline px-3"><ChevronRight className="w-4 h-4" /></button>
        <button onClick={() => setOffset(0)} className="btn-outline" title="ارجع للأسبوع ده">{week.rangeStr}</button>
        <button onClick={() => setOffset(offset + 1)} aria-label="الأسبوع اللي بعده" className="btn-outline px-3"><ChevronLeft className="w-4 h-4" /></button>
      </PageHeader>
      <Sheet className="space-y-7">
        <ol aria-label="تقويم النشر" className="card overflow-hidden grid lg:grid-cols-7 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-line">
          {days.map((d) => (
            <li key={d.key} aria-current={d.key === today ? 'date' : undefined}
              className={`flex lg:block items-start gap-3 px-3 py-2 lg:p-2.5 lg:min-h-32 ${d.key === today ? 'bg-brand-tint' : ''}`}>
              <span className="w-24 lg:w-auto shrink-0 flex lg:justify-between items-baseline gap-2">
                <span className={d.key === today ? 'font-semibold text-brand-ink' : 'text-soft'}>{d.name}</span>
                <span className="font-display font-semibold">{d.day}</span>
              </span>
              <span className="flex-1 min-w-0 lg:block lg:mt-2 space-y-1">
                {d.items.map((i) => (
                  <button key={i.id} onClick={() => onOpenScript(i.id)}
                    className={`block w-full text-start px-2 py-1.5 rounded text-xs break-words ${i.status === 'published' ? 'bg-money-tint text-money-ink' : 'bg-ink text-page'}`}>
                    <span className="font-medium">{i.title}</span>
                    <span className="block opacity-80">{STAGES.find((s) => s.id === stageOf(i))!.label}</span>
                  </button>
                ))}
              </span>
            </li>
          ))}
        </ol>

        <div>
          <div className="lg:hidden flex gap-1 overflow-x-auto mb-4 border-b border-line" role="tablist" aria-label="مراحل الإنتاج">
            {STAGES.map((s) => (
              <button key={s.id} role="tab" aria-selected={stage === s.id} onClick={() => setStage(s.id)}
                className={`h-11 px-3 whitespace-nowrap border-b-2 -mb-px ${stage === s.id ? 'border-brand text-ink font-semibold' : 'border-transparent text-soft'}`}>
                {s.label} <span className="tabular-nums">{inStage(s.id).length}</span>
              </button>
            ))}
          </div>
          <div className="grid lg:grid-cols-5 gap-3 xl:gap-4 items-start">
            {STAGES.map((s) => {
              const items = inStage(s.id);
              const shown = open === s.id ? items : items.slice(0, FIRST);
              return (
                <section key={s.id} className={`${stage === s.id ? '' : 'hidden'} lg:block min-w-0`} aria-label={s.label}>
                  <h2 className="hidden lg:flex items-baseline justify-between mb-3 pb-2 border-b-2 border-ink text-sm">{s.label}<span className="text-lg tabular-nums">{items.length}</span></h2>
                  {items.length === 0 && <p className="py-3 text-soft">{s.empty}</p>}
                  <ul className="grid sm:grid-cols-2 lg:grid-cols-1 gap-2">{shown.map((i) => card(i, s))}</ul>
                  {items.length > FIRST && (
                    <button onClick={() => setOpen(open === s.id ? null : s.id)} className="btn-text mt-2 mouse:min-h-9">
                      {open === s.id ? 'اعرض أقل' : `اعرض الباقي (${items.length - FIRST})`}
                    </button>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      </Sheet>
    </>
  );
}
