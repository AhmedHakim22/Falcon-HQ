'use client';

import React from 'react';
import type { BusinessOutcome, Idea, IdeaStatus, Script, TeamQuest } from '@/lib/types';
import { resolveIdeaType } from '@/lib/types';
import { count, dayName, days, egp, num, orders, scriptName } from '@/lib/format';
import { formatSpeakingTime } from '@/lib/frameworks';
import type { Tab } from './Navbar';
import { InstallCard } from './InstallApp';
import { Empty, Progress, Sheet } from './ui';

interface Props {
  ideas: Idea[];
  scripts: Script[];
  outcomes: BusinessOutcome[];
  quests: TeamQuest[];
  revenue: number[];
  week: { current: number; target: number };
  streakDays: number;
  onOpenQuickCapture: () => void;
  onNavigateToTab: (tab: Tab) => void;
  onSelectScript: (script: Script) => void;
  onSelectIdea: (idea: Idea) => void;
}

const STAGES: [string, IdeaStatus[]][] = [
  ['أفكار', ['inbox', 'evaluating', 'action_plan']], ['بيتكتب', ['scripting']], ['جاهز للتصوير', ['ready_to_film']], ['مونتاج', ['filmed']], ['اتنشر', ['published']],
];

interface Step { title: string; why: string; action: string; go: () => void }

/** The one thing closest to becoming a published video. */
function nextStep(p: Props, videos: Idea[]): Step {
  const soonest = (list: Idea[]) => [...list].sort((a, b) =>
    (a.plannedPublishDate ?? '9999').localeCompare(b.plannedPublishDate ?? '9999') || (b.totalPriorityScore ?? 0) - (a.totalPriorityScore ?? 0))[0];
  const at = (s: IdeaStatus) => soonest(videos.filter((i) => i.status === s));
  const due = (i: Idea, otherwise: string) => (i.plannedPublishDate ? `ميعاد نشره ${dayName(i.plannedPublishDate)}.` : otherwise);
  const scriptOf = (i: Idea) => p.scripts.find((s) => s.ideaId === i.id);

  const filmed = at('filmed');
  if (filmed) return { title: `انشر: ${filmed.title}`, why: due(filmed, 'اتصوّر وفي المونتاج.'), action: 'افتح خط الإنتاج', go: () => p.onNavigateToTab('pipeline') };
  const ready = at('ready_to_film');
  if (ready) {
    const s = scriptOf(ready);
    return { title: `صوّر: ${ready.title}`, why: due(ready, s?.wordCount ? `السكريبت معتمد، ${formatSpeakingTime(s.estimatedDurationSeconds)}.` : 'السكريبت معتمد.'), action: 'افتح السكريبت', go: () => p.onSelectIdea(ready) };
  }
  const writing = at('scripting');
  if (writing) {
    const s = scriptOf(writing);
    return { title: `كمّل كتابة: ${writing.title}`, why: due(writing, s?.wordCount ? `مكتوب منه ${count(s.wordCount, 'كلمة واحدة', 'كلمتين', 'كلمات')}.` : 'السكريبت لسه فاضي.'), action: 'افتح السكريبت', go: () => p.onSelectIdea(writing) };
  }
  const best = [...videos].filter((i) => i.totalPriorityScore && ['inbox', 'evaluating'].includes(i.status)).sort((a, b) => b.totalPriorityScore! - a.totalPriorityScore!)[0];
  if (best) return { title: `اكتب: ${best.title}`, why: `أعلى فكرة عندكم، ${num(best.totalPriorityScore!)} من 100.`, action: 'ابدأ السكريبت', go: () => p.onSelectIdea(best) };
  if (videos.length) return { title: 'قيّموا الأفكار عشان تعرفوا تبدأوا بإيه', why: 'التقييم بيرتب الأفكار من الأقوى للأضعف.', action: 'افتح الأفكار', go: () => p.onNavigateToTab('ideas') };
  return { title: 'سجلوا أول فكرة', why: 'كل فيديو بيبدأ من هنا.', action: 'فكرة جديدة', go: p.onOpenQuickCapture };
}

export function BentoGridHome(p: Props) {
  const { ideas, scripts, outcomes, quests, revenue, week, streakDays, onNavigateToTab } = p;
  const videos = ideas.filter((i) => i.status !== 'archived' && resolveIdeaType(i) !== 'problem');
  const step = nextStep(p, videos);
  const ready = scripts.filter((s) => s.status === 'ready_to_film').slice(0, 4);
  const top = ideas.filter((i) => i.totalPriorityScore && ['inbox', 'evaluating', 'action_plan'].includes(i.status))
    .sort((a, b) => b.totalPriorityScore! - a.totalPriorityScore!).slice(0, 4);
  const sales = outcomes.reduce((n, o) => n + (Number(o.revenueAttributed) || 0), 0);
  const sold = outcomes.reduce((n, o) => n + (Number(o.ordersAttributed) || 0), 0);
  const lesson = outcomes.find((o) => o.keyLearning);
  const peak = Math.max(1, ...revenue);
  const line = 'w-full flex items-start justify-between gap-3 py-3 text-start hover:text-brand-ink';

  return (
    <>
      <section aria-label="الخطوة الجاية" className="on-frame relative overflow-hidden px-4 md:px-5 xl:px-7 pt-6 md:pt-10 xl:pt-12 pb-8 md:pb-10 xl:pb-12 text-white">
        <span aria-hidden className="falcon-mark absolute -end-10 md:end-0 -top-10 md:-top-24 w-72 h-72 md:w-[30rem] md:h-[30rem] bg-black/10 -scale-x-100" />
        <div className="relative max-w-3xl">
          <h1 className="text-2xl lg:text-3xl font-bold break-words line-clamp-4">{step.title}</h1>
          <p className="mt-2 text-base">{step.why}</p>
          <button onClick={step.go} className="btn-solid mt-6 h-12 px-6 text-base">{step.action}</button>
        </div>
      </section>

      <Sheet className="space-y-5">
        <InstallCard />
        <button onClick={() => onNavigateToTab('pipeline')} aria-label="افتح خط الإنتاج" className="card w-full grid grid-cols-5 divide-x divide-x-reverse divide-line hover:border-soft transition-colors">
          {STAGES.map(([label, statuses]) => {
            const n = videos.filter((i) => statuses.includes(i.status)).length;
            return (
              <span key={label} className="px-1 py-4 md:p-5 text-center md:text-start">
                <span className={`block font-display font-bold text-xl md:text-3xl ${n ? '' : 'text-soft'}`}>{n}</span>
                <span className="block text-xs md:text-sm text-soft">{label}</span>
              </span>
            );
          })}
        </button>

        <div className="grid lg:grid-cols-3 gap-5">
          <section className="card p-5 lg:col-span-2 flex flex-col">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-base">مبيعات المحتوى</h2>
              <button className="btn-text" onClick={() => onNavigateToTab('results')}>سجل نتيجة فيديو</button>
            </div>
            <div className="mt-2 flex-1 md:flex items-stretch justify-between gap-8">
              <p>
                <span className="block font-display font-bold text-2xl md:text-3xl text-money-ink">{egp(sales)}</span>
                <span className="text-soft">من {orders(sold)}</span>
              </p>
              <ol className="mt-5 md:mt-0 flex-1 max-w-lg flex items-end gap-1.5 h-24 md:h-auto md:min-h-32" aria-label="المبيعات في آخر 7 أسابيع">
                {revenue.map((r, i) => (
                  <li key={i} title={egp(r)} className="flex-1 h-full flex flex-col justify-end">
                    <span className="sr-only">{egp(r)}</span>
                    <span className={`block rounded-sm ${i === revenue.length - 1 ? 'bg-money-ink' : 'bg-money-ink/30'}`} style={{ height: `${Math.max(3, (r / peak) * 100)}%` }} />
                  </li>
                ))}
              </ol>
            </div>
            <p className="mt-1.5 text-xs text-soft md:text-end">آخر 7 أسابيع</p>
          </section>

          <section className="card p-5">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-base">هدف الأسبوع</h2>
              <button className="btn-text" onClick={() => onNavigateToTab('gamification')}>التفاصيل</button>
            </div>
            <p className="mt-2 mb-3"><span className="font-display font-bold text-2xl">{num(week.current)}</span> <span className="text-soft">من {num(week.target)} نقطة</span></p>
            <Progress value={week.current} max={week.target} label="نقاط الأسبوع" />
            <ul className="mt-4 divide-y divide-line border-t border-line">
              {quests.map((q) => (
                <li key={q.id} className="flex justify-between gap-3 py-2"><span>{q.title}</span><span className="text-soft tabular-nums whitespace-nowrap">{q.currentCount} من {q.targetCount}</span></li>
              ))}
              <li className="flex justify-between gap-3 pt-2"><span>شغالين من غير انقطاع</span><span className="text-soft whitespace-nowrap">{days(streakDays)}</span></li>
            </ul>
          </section>
        </div>

        <div className="grid md:grid-cols-2 gap-5">
          <section className="card p-5">
            <h2 className="text-base">جاهز للتصوير</h2>
            {ready.length ? (
              <ul className="mt-2 divide-y divide-line">
                {ready.map((s) => (
                  <li key={s.id}><button className={line} onClick={() => p.onSelectScript(s)}><span className="font-medium break-words min-w-0">{scriptName(s.title)}</span><span className="text-soft whitespace-nowrap">{formatSpeakingTime(s.estimatedDurationSeconds)}</span></button></li>
                ))}
              </ul>
            ) : <Empty text="السكريبت بيظهر هنا بعد ما تعتمدوه." action="افتح السكريبتات" onAction={() => onNavigateToTab('scripts')} />}
          </section>
          <section className="card p-5">
            <h2 className="text-base">أقوى الأفكار</h2>
            {top.length ? (
              <ul className="mt-2 divide-y divide-line">
                {top.map((i) => (
                  <li key={i.id}><button className={line} onClick={() => p.onSelectIdea(i)}><span className="font-medium break-words min-w-0">{i.title}</span><span className="font-display font-semibold">{num(i.totalPriorityScore!)}</span></button></li>
                ))}
              </ul>
            ) : <Empty text="قيّموا الأفكار، وأقواها هيظهر هنا." action="افتح الأفكار" onAction={() => onNavigateToTab('ideas')} />}
          </section>
        </div>

        {lesson && (
          <section className="card p-5">
            <h2 className="text-base">آخر درس اتعلمتوه</h2>
            <p className="mt-2 text-lg break-words">{lesson.keyLearning}</p>
            <p className="mt-1 text-soft">{lesson.ideaTitle}، {orders(lesson.ordersAttributed)} بـ {egp(lesson.revenueAttributed)}</p>
          </section>
        )}
      </Sheet>
    </>
  );
}
