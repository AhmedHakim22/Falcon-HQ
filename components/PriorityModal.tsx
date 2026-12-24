'use client';

import React, { useState } from 'react';
import type { Idea } from '@/lib/types';
import { calculatePriorityScore, priorityLabel } from '@/lib/priority';
import { num } from '@/lib/format';
import { Dialog, DialogActions } from './ui';

type Ratings = { goalFit: number; customerValue: number; reach: number; ease: number };
interface Props { idea: Idea | null; onClose: () => void; onSaveRatings: (ideaId: string, ratings: Ratings) => void }

const FACTORS: [keyof Ratings, string, string, string][] = [
  ['goalFit', 'ماشية مع هدف فالكون', 'بعيدة', 'في الصميم'],
  ['customerValue', 'العميل محتاجها', 'عادي', 'هيشتري فورًا'],
  ['reach', 'ممكن تنتشر', 'مشاهدات قليلة', 'تريند'],
  ['ease', 'سهلة في التصوير', 'صعبة', '10 دقايق'],
];

export function PriorityModal({ idea, onClose, onSaveRatings }: Props) {
  return (
    <Dialog open={!!idea} onClose={onClose} title="قيّم الفكرة">
      {idea && <Form key={idea.id} idea={idea} onClose={onClose} onSaveRatings={onSaveRatings} />}
    </Dialog>
  );
}

function Form({ idea, onClose, onSaveRatings }: Props & { idea: Idea }) {
  const [r, setR] = useState<Ratings>({
    goalFit: idea.goalFitScore || 3, customerValue: idea.customerValueScore || 3, reach: idea.reachScore || 3, ease: idea.easeScore || 3,
  });
  const score = calculatePriorityScore(r) ?? 0;
  return (
    <>
      <div className="flex items-center justify-between gap-4 mb-6">
        <p className="font-medium break-words min-w-0">{idea.title}</p>
        <p className="text-end shrink-0" aria-live="polite"><span className="block font-display font-bold text-3xl leading-none">{num(score)}</span><span className="text-soft">{priorityLabel(score)}</span></p>
      </div>
      <div className="space-y-5">
        {FACTORS.map(([key, label, low, high]) => (
          <fieldset key={key}>
            <legend className="label">{label}</legend>
            <div className="grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" aria-pressed={r[key] === n} onClick={() => setR({ ...r, [key]: n })}
                  className={`h-11 rounded-md font-display font-semibold ${r[key] === n ? 'bg-ink text-page' : 'bg-sunk hover:bg-line'}`}>{n}</button>
              ))}
            </div>
            <p className="mt-1 flex justify-between text-xs text-soft"><span>{low}</span><span>{high}</span></p>
          </fieldset>
        ))}
      </div>
      <DialogActions>
        <button className="btn-quiet" onClick={onClose}>إلغاء</button>
        <button className="btn-primary" onClick={() => { onSaveRatings(idea.id, r); onClose(); }}>احفظ التقييم</button>
      </DialogActions>
    </>
  );
}
