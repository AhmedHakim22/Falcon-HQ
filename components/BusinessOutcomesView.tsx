'use client';

import React, { useState } from 'react';
import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import type { BusinessOutcome, Script } from '@/lib/types';
import { egp, num, orders, scriptName, shortDate, videos } from '@/lib/format';
import { ask, Dialog, DialogActions, Empty, Field, PageHeader, Sheet } from './ui';

type NewOutcome = Omit<BusinessOutcome, 'id' | 'recordedAt'>;
interface BusinessOutcomesViewProps {
  outcomes: BusinessOutcome[];
  scripts: Script[];
  insights: React.ReactNode;
  onAddOutcome: (outcome: NewOutcome) => void;
  onUpdateOutcome: (outcome: BusinessOutcome) => void;
  onDeleteOutcome: (outcomeId: string) => void;
  onResetAllOutcomes: () => void;
}

const SURE: Record<BusinessOutcome['confidenceLevel'], string> = { high: 'رقم أكيد', medium: 'رقم قريب', low: 'رقم تقديري' };

export function BusinessOutcomesView({ outcomes, scripts, insights, onAddOutcome, onUpdateOutcome, onDeleteOutcome, onResetAllOutcomes }: BusinessOutcomesViewProps) {
  const [form, setForm] = useState<'new' | BusinessOutcome | null>(null);
  const sum = (k: 'revenueAttributed' | 'ordersAttributed' | 'inquiriesCount') => outcomes.reduce((n, o) => n + (Number(o[k]) || 0), 0);

  return (
    <>
      <PageHeader title="النتائج" note={outcomes.length ? `من ${videos(outcomes.length)}` : undefined}>
        <button onClick={() => setForm('new')} className="btn-solid"><Plus className="w-4 h-4" />سجل نتيجة فيديو</button>
      </PageHeader>
      <Sheet className="space-y-5">
        <dl className="card grid sm:grid-cols-[2fr_1fr_1fr] divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-line">
          <div className="p-5"><dt className="text-soft">المبيعات</dt><dd className="font-display font-bold text-2xl md:text-3xl text-money-ink">{egp(sum('revenueAttributed'))}</dd></div>
          <div className="p-5"><dt className="text-soft">جرابات اتطلبت</dt><dd className="font-display font-bold text-2xl md:text-3xl">{num(sum('ordersAttributed'))}</dd></div>
          <div className="p-5"><dt className="text-soft">رسايل سألت</dt><dd className="font-display font-bold text-2xl md:text-3xl">{num(sum('inquiriesCount'))}</dd></div>
        </dl>

        {insights}

        <section className="card px-5 py-4">
          <h2 className="text-base">الفيديوهات</h2>
          {outcomes.length === 0 ? <Empty text="سجل كام طلب جه من كل فيديو، وهتعرف أنهي نوع بيبيع." action="سجل أول نتيجة" onAction={() => setForm('new')} /> : (
            <ul className="divide-y divide-line">
              {outcomes.map((o) => (
                <li key={o.id} className="py-4 md:flex items-start gap-6">
                  <div className="flex-1 min-w-0">
                    <h3 className="font-sans text-base break-words">{o.ideaTitle}{o.isWinningPattern && <span className="tag ms-2 bg-money-tint text-money-ink">نكرره</span>}</h3>
                    {o.keyLearning && <p className="mt-1 break-words">{o.keyLearning}</p>}
                    <p className="mt-1 text-xs text-soft">{shortDate(o.recordedAt)}، {SURE[o.confidenceLevel]}</p>
                  </div>
                  <p className="mt-2 md:mt-0 md:text-end whitespace-nowrap">
                    <span className="font-display font-bold text-lg text-money-ink">{egp(o.revenueAttributed)}</span>
                    <span className="ms-2 md:ms-0 md:block text-soft">{orders(o.ordersAttributed)}</span>
                  </p>
                  <div className="flex -ms-2 md:ms-0">
                    {o.publishedUrl && <a href={o.publishedUrl} target="_blank" rel="noopener noreferrer" className="btn-icon" aria-label="افتح الفيديو" title="افتح الفيديو"><ExternalLink className="w-4 h-4" /></a>}
                    <button onClick={() => setForm(o)} className="btn-icon" aria-label={`عدّل: ${o.ideaTitle}`} title="عدّل"><Pencil className="w-4 h-4" /></button>
                    <button onClick={async () => { if (await ask(`نتيجة "${o.ideaTitle}" هتتمسح ومش هترجع.`, 'امسحها')) onDeleteOutcome(o.id); }} className="btn-icon" aria-label={`امسح: ${o.ideaTitle}`} title="امسح"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
        {outcomes.length > 0 && (
          <button className="text-sm text-soft hover:text-ink underline underline-offset-4 min-h-11"
            onClick={async () => { if (await ask(`نتايج ${videos(outcomes.length)} هتتمسح كلها ومش هترجع. حمّل نسخة احتياطية الأول لو محتاجها.`, 'امسح الكل')) onResetAllOutcomes(); }}>
            امسح كل النتائج
          </button>
        )}
      </Sheet>

      <Dialog open={!!form} onClose={() => setForm(null)} title={form === 'new' ? 'نتيجة فيديو' : 'عدّل النتيجة'}>
        <OutcomeForm old={form && form !== 'new' ? form : undefined} scripts={scripts} onCancel={() => setForm(null)}
          onSave={(d) => {
            if (form && form !== 'new') onUpdateOutcome({ ...form, ...d });
            else onAddOutcome(d);
            setForm(null);
          }} />
      </Dialog>
    </>
  );
}

function OutcomeForm({ old, scripts, onSave, onCancel }: { old?: BusinessOutcome; scripts: Script[]; onSave: (d: NewOutcome) => void; onCancel: () => void }) {
  const [title, setTitle] = useState(old?.ideaTitle ?? '');
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const n = (k: string) => Math.max(0, Number(f.get(k)) || 0);
    onSave({
      scriptId: String(f.get('script') ?? '') || undefined, ideaTitle: title.trim(), publishedUrl: String(f.get('url') ?? '').trim(),
      ordersAttributed: Math.round(n('orders')), revenueAttributed: n('revenue'), inquiriesCount: Math.round(n('inquiries')),
      confidenceLevel: f.get('sure') as NewOutcome['confidenceLevel'], keyLearning: String(f.get('learning') ?? '').trim(), isWinningPattern: f.has('winning'),
    });
  };
  const number = (name: string, label: string, value?: number, step = '1') => (
    <Field label={label}><input name={name} type="number" inputMode="decimal" min={0} step={step} defaultValue={value ?? ''} placeholder="0" className="field tabular-nums" /></Field>
  );
  return (
    <form onSubmit={submit} className="space-y-4">
      {scripts.length > 0 && (
        <Field label="السكريبت">
          <select name="script" defaultValue={old?.scriptId ?? ''} className="field" onChange={(e) => {
            const s = scripts.find((x) => x.id === e.target.value);
            if (s) setTitle(scriptName(s.title));
          }}>
            <option value="">فيديو من غير سكريبت</option>
            {scripts.map((s) => <option key={s.id} value={s.id}>{scriptName(s.title)}</option>)}
          </select>
        </Field>
      )}
      <Field label="اسم الفيديو"><input required dir="auto" aria-label="عنوان الفيديو" value={title} onChange={(e) => setTitle(e.target.value)} className="field" /></Field>
      <div className="grid grid-cols-3 gap-3">
        {number('orders', 'طلبات', old?.ordersAttributed)}
        {number('revenue', 'مبيعات (ج.م)', old?.revenueAttributed, 'any')}
        {number('inquiries', 'رسايل', old?.inquiriesCount)}
      </div>
      <Field label="الأرقام دي"><select name="sure" defaultValue={old?.confidenceLevel ?? 'medium'} className="field"><option value="high">أكيدة، زي كود خصم</option><option value="medium">قريبة</option><option value="low">تقديرية</option></select></Field>
      <Field label="اتعلمتوا إيه"><textarea name="learning" rows={2} dir="auto" required defaultValue={old?.keyLearning} placeholder="المقارنة في أول ثانيتين باعت أكتر من استعراض الجراب" className="field" /></Field>
      <Field label="رابط الفيديو"><input name="url" type="url" dir="ltr" defaultValue={old?.publishedUrl} placeholder="https://" className="field" /></Field>
      <label className="flex items-center gap-2.5 min-h-11"><input name="winning" type="checkbox" defaultChecked={old?.isWinningPattern} className="w-5 h-5 accent-brand" />الفيديو ده نجح ونكرر طريقته</label>
      <DialogActions>
        <button type="button" onClick={onCancel} className="btn-quiet">إلغاء</button>
        <button className="btn-primary">{old ? 'احفظ التعديل' : 'سجل النتيجة'}</button>
      </DialogActions>
    </form>
  );
}
