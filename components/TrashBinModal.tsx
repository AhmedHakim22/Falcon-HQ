'use client';

import React from 'react';
import { Trash2 } from 'lucide-react';
import type { Idea, OperationalTask, Script } from '@/lib/types';
import { count, scriptName } from '@/lib/format';
import { ask, Dialog, DialogActions, Empty } from './ui';

interface TrashBinModalProps {
  isOpen: boolean;
  onClose: () => void;
  deletedIdeas: Idea[];
  deletedScripts: Script[];
  deletedTasks: OperationalTask[];
  onRestoreIdea: (id: string) => void;
  onRestoreScript: (id: string) => void;
  onRestoreTask: (id: string) => void;
  onPurgeIdea: (id: string) => void;
  onPurgeScript: (id: string) => void;
  onPurgeTask: (id: string) => void;
  onEmptyTrash: () => void;
}

export function TrashBinModal(p: TrashBinModalProps) {
  const items = [
    ...p.deletedIdeas.map((i) => ({ id: i.id, kind: 'فكرة', title: i.title, at: i.deletedAt, restore: p.onRestoreIdea, purge: p.onPurgeIdea })),
    ...p.deletedScripts.map((s) => ({ id: s.id, kind: 'سكريبت', title: scriptName(s.title), at: s.deletedAt, restore: p.onRestoreScript, purge: p.onPurgeScript })),
    ...p.deletedTasks.map((t) => ({ id: t.id, kind: 'مهمة', title: t.title, at: t.deletedAt, restore: p.onRestoreTask, purge: p.onPurgeTask })),
  ].sort((a, b) => (b.at ?? '').localeCompare(a.at ?? ''));

  return (
    <Dialog open={p.isOpen} onClose={p.onClose} title="السلة" wide>
      {items.length === 0 ? <Empty text="السلة فاضية." /> : (
        <>
          <ul className="-my-2 divide-y divide-line">
            {items.map((x) => (
              <li key={x.id} className="flex items-center gap-2 py-2">
                <span className="flex-1 min-w-0"><span className="block break-words">{x.title}</span><span className="text-xs text-soft">{x.kind}</span></span>
                <button className="btn-quiet" onClick={() => x.restore(x.id)}>رجّعها</button>
                <button className="btn-icon" aria-label={`امسح نهائي: ${x.title}`} title="امسح نهائي" onClick={async () => { if (await ask(`"${x.title}" هتتمسح نهائي ومش هترجع.`, 'امسحها')) x.purge(x.id); }}><Trash2 className="w-4 h-4" /></button>
              </li>
            ))}
          </ul>
          <DialogActions>
            <button className="btn-quiet text-brand-ink" onClick={async () => { if (await ask(`${count(items.length, 'حاجة واحدة', 'حاجتين', 'حاجات')} هتتمسح نهائي ومش هترجع.`, 'فضّي السلة')) p.onEmptyTrash(); }}>فضّي السلة</button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}
