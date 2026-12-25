'use client';

import React, { useState } from 'react';
import { Check, CloudOff, Loader2, TriangleAlert } from 'lucide-react';
import type { SyncStatus } from '@/lib/sync/store';
import { count } from '@/lib/format';
import { ask, Dialog, DialogActions } from './ui';

const LOOK = {
  loading: [Loader2, 'بيحمّل'], saved: [Check, 'محفوظ'], saving: [Loader2, 'بيحفظ'], offline: [CloudOff, 'من غير نت'], error: [TriangleAlert, 'فيه حاجة ماتحفظتش'],
} as const;
const edits = (n: number) => count(n, 'تعديل واحد', 'تعديلين', 'تعديلات');

/** Sits on the red frame. A problem turns into a solid white label so it cannot be missed. */
export function SyncBadge({ sync, onRetry, onDiscard }: { sync: SyncStatus; onRetry: () => void; onDiscard: () => void }) {
  const [open, setOpen] = useState(false);
  const [Icon, text] = LOOK[sync.state];
  const spinning = sync.state === 'loading' || sync.state === 'saving';
  const problem = sync.state === 'error' || sync.state === 'offline' || sync.storageFull;
  const detail = sync.storageFull
    ? 'ذاكرة المتصفح مليانة، فآخر تعديل مش مضمون. حمّل نسخة احتياطية وفضّي مساحة.'
    : sync.failed.length
      ? 'السيرفر رفض الحاجات دي. هي لسه على جهازك.'
      : sync.pending
        ? `${edits(sync.pending)} على جهازك، وهيترفعوا لوحدهم لما النت يرجع.`
        : sync.state === 'offline' ? 'مفيش نت. اشتغل عادي، وكله هيترفع لما يرجع.' : 'كل حاجة محفوظة، وأحمد ومعاذ شايفين نفس النسخة.';

  return (
    <>
      <button onClick={() => setOpen(true)} title={text}
        className={`flex items-center gap-3 h-11 px-3 rounded-md text-sm rail:w-full rail:flex-col rail:justify-center rail:gap-1 rail:h-auto rail:min-h-11 rail:px-1 rail:py-2 rail:text-xs rail:text-center ${problem ? 'bg-white text-[#a82813] font-semibold' : 'text-white hover:bg-white/15'}`}>
        <Icon className={`w-4 h-4 shrink-0 ${spinning ? 'animate-spin' : ''}`} />
        <span role="status" className={problem ? '' : 'sr-only xl:not-sr-only'}>{text}{sync.pending ? ` (${sync.pending})` : ''}</span>
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={text}>
        <p>{detail}</p>
        {sync.failed.length > 0 && (
          <>
            <ul className="mt-3 divide-y divide-line border-y border-line">
              {sync.failed.map((f, i) => (
                <li key={i} className="py-2 break-words"><strong className="block font-medium">{f.label}</strong><span dir="ltr" className="block text-xs text-soft">{f.error}</span></li>
              ))}
            </ul>
            <DialogActions>
              <button className="btn-quiet" onClick={async () => { if (await ask('التعديلات دي هتتمسح من جهازك ومش هترجع.', 'امسحها')) { onDiscard(); setOpen(false); } }}>امسحها</button>
              <button className="btn-primary" onClick={() => { onRetry(); setOpen(false); }}>جرب تاني</button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </>
  );
}
