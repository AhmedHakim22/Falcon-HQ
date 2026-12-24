'use client';

import React from 'react';
import type { BusinessOutcome, Idea, IdeaType, Script } from '@/lib/types';
import { GroupResult, MIN_VIDEOS, learn, nextIdeas } from '@/lib/insights';
import { egp, num, orders, videos } from '@/lib/format';
import { FRAMEWORKS } from '@/lib/frameworks';
import { IDEA_TYPE } from './IdeaBankView';

const framework = (k: string) => FRAMEWORKS[k as keyof typeof FRAMEWORKS]?.name ?? k;

function Bars({ title, rows, name }: { title: string; rows: GroupResult[]; name: (k: string) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.perVideo));
  if (!rows.length) return null;
  return (
    <div>
      <h3 className="font-sans text-sm mb-3">{title}</h3>
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.key}>
            <p className="flex justify-between gap-2"><span>{name(r.key)}</span><span className="tabular-nums whitespace-nowrap">{egp(r.perVideo)} في الفيديو</span></p>
            <div className="mt-1 h-2 rounded-full bg-sunk overflow-hidden"><div className={`h-full rounded-full ${r.videos < MIN_VIDEOS ? 'bg-money-ink/35' : 'bg-money-ink'}`} style={{ width: `${(r.perVideo / max) * 100}%` }} /></div>
            <p className="text-xs text-soft">{videos(r.videos)}، {orders(r.orders)}{r.videos < MIN_VIDEOS ? '، لسه قليل نحكم عليه' : ''}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function InsightsPanel({ outcomes, scripts, ideas, onOpenIdea }: {
  outcomes: BusinessOutcome[]; scripts: Script[]; ideas: Idea[]; onOpenIdea: (id: string) => void;
}) {
  const l = learn(outcomes, scripts, ideas);
  const next = nextIdeas(ideas, outcomes, scripts).slice(0, 3);
  if (!outcomes.length && !next.length) return null;
  return (
    <div className="grid lg:grid-cols-2 gap-5 items-start">
      {outcomes.length > 0 && (
        <section className="card p-5 space-y-6">
          <div>
            <h2 className="text-base">إيه اللي بيبيع</h2>
            <p className="mt-1 text-soft">
              {l.bestFramework
                ? `${framework(l.bestFramework.key)} أعلى طريقة كتابة عندكم: ${egp(l.bestFramework.perVideo)} في المتوسط من ${videos(l.bestFramework.videos)}.`
                : `المقارنة بتبان لما تسجلوا ${MIN_VIDEOS} فيديوهات على الأقل من طريقتين مختلفتين.`}
            </p>
          </div>
          <Bars title="حسب طريقة الكتابة" rows={l.byFramework} name={framework} />
          <Bars title="حسب نوع الفكرة" rows={l.byType} name={(k) => IDEA_TYPE[k as IdeaType] ?? k} />
        </section>
      )}
      <div className="space-y-5">
      {next.length > 0 && (
        <section className="card p-5">
          <h2 className="text-base">اشتغلوا على دي بعد كده</h2>
          <ol className="mt-2 divide-y divide-line">
            {next.map(({ idea, score }) => (
              <li key={idea.id}>
                <button onClick={() => onOpenIdea(idea.id)} className="w-full flex justify-between gap-3 py-3 text-start hover:text-brand-ink">
                  <span className="font-medium break-words min-w-0">{idea.title}</span><span className="font-display font-semibold">{num(score)}</span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}
      {l.hooks.length > 0 && (
        <section className="card p-5">
          <h2 className="text-base mb-1">أقوى بدايات باعت</h2>
          <ul className="divide-y divide-line">
            {l.hooks.map(({ outcome, hook }) => (
              <li key={outcome.id} className="py-3 break-words">{hook}<span className="block text-xs text-soft">{orders(outcome.ordersAttributed)}، {egp(outcome.revenueAttributed)}</span></li>
            ))}
          </ul>
        </section>
      )}
      </div>
    </div>
  );
}
