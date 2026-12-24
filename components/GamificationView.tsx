'use client';

import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { PerformanceConfig, XpEvent } from '@/lib/types';
import { days, egp, num, points, when } from '@/lib/format';
import { ask, Choice, Dialog, DialogActions, Empty, Field, PageHeader, Progress, Sheet } from './ui';

interface GamificationViewProps {
  totalXp: number;
  week: { current: number; previous: number; byMember: Record<string, number> };
  streakIsManual: boolean;
  streakDays: number;
  events: XpEvent[];
  performance: PerformanceConfig;
  onUpdatePerformance: (conf: Partial<PerformanceConfig>) => void;
  onResetWeeklyXp: () => void;
  onResetAllGamification: () => void;
  onAdjustXp: (amount: number, reason: string) => void;
  onSetExactXp: (exactXp: number, reason: string) => void;
  onDeleteXpEvent: (eventId: string) => void;
}

export function GamificationView(p: GamificationViewProps) {
  const { week, events, performance, streakDays } = p;
  const [open, setOpen] = useState<'adjust' | 'settings' | null>(null);
  const [all, setAll] = useState(false);
  const target = performance.weeklyTargetXp || 120;
  const bonus = (n: number) => egp(Math.max(0, (n / 10) * performance.egpPer10Xp));
  const members = ['أحمد', 'معاذ'];
  const lead = Math.max(1, ...members.map((m) => week.byMember[m] ?? 0));

  return (
    <>
      <PageHeader title="التحفيز" note={`${points(p.totalXp)} من أول ما بدأتوا`}>
        <button onClick={() => setOpen('adjust')} className="btn-outline">عدّل النقط</button>
        <button onClick={() => setOpen('settings')} className="btn-outline">الإعدادات</button>
      </PageHeader>
      <Sheet className="space-y-5">
        <div className="grid lg:grid-cols-3 gap-5">
          <section className="card p-5 lg:col-span-2">
            <h2 className="text-base">نقط الأسبوع</h2>
            <p className="mt-1"><span className="font-display font-bold text-3xl">{num(week.current)}</span> <span className="text-soft">من {num(target)}</span></p>
            <div className="mt-3"><Progress value={week.current} max={target} label="نقط الأسبوع" /></div>
            <p className="mt-2 text-soft">{week.current >= target ? 'وصلتوا لهدف الأسبوع.' : `فاضل ${points(target - week.current)}.`}</p>
            <ul className="mt-5 space-y-2">
              {members.map((m) => {
                const n = week.byMember[m] ?? 0;
                return (
                  <li key={m} className="flex items-center gap-3">
                    <span className="w-12">{m}</span>
                    <span className="flex-1 h-2 rounded-full bg-sunk overflow-hidden"><span className="block h-full bg-ink rounded-full" style={{ width: `${Math.max(0, (n / lead) * 100)}%` }} /></span>
                    <span className="w-10 text-end font-display font-semibold">{num(n)}</span>
                  </li>
                );
              })}
            </ul>
          </section>
          <div className="grid sm:grid-cols-2 lg:grid-cols-1 gap-5">
            <section className="card p-5">
              <h2 className="text-base">بونص الأسبوع</h2>
              <p className="mt-1 font-display font-bold text-2xl text-money-ink">{bonus(week.current)}</p>
              <p className="text-soft">الأسبوع اللي فات {bonus(week.previous)}</p>
            </section>
            <section className="card p-5">
              <h2 className="text-base">شغالين من غير انقطاع</h2>
              <p className="mt-1 font-display font-bold text-2xl">{days(streakDays)}</p>
              <p className="text-soft">{p.streakIsManual ? 'الرقم متعدل بالإيد.' : 'يوم راحة واحد مابيقطعش العد.'}</p>
            </section>
          </div>
        </div>

        <section className="card px-5 py-4">
          <h2 className="text-base">سجل النقط</h2>
          {events.length === 0 ? <Empty text="النقط بتتسجل هنا لوحدها لما تضيفوا فكرة أو تخلصوا سكريبت أو مهمة." /> : (
            <ul className="mt-1 divide-y divide-line">
              {events.slice(0, all ? 200 : 20).map((e) => (
                <li key={e.id} className="flex items-center gap-4 py-2">
                  <span className={`w-10 shrink-0 font-display font-semibold ${e.xpAmount < 0 ? 'text-brand-ink' : ''}`} dir="ltr">{e.xpAmount > 0 ? '+' : ''}{e.xpAmount}</span>
                  <span className="flex-1 min-w-0"><span className="block break-words">{e.description}</span><span className="text-xs text-soft">{e.memberName ? `${e.memberName}، ` : ''}{when(e.createdAt)}</span></span>
                  <button className="btn-icon" aria-label={`امسح: ${e.description}`} title="امسح" onClick={async () => { if (await ask(`"${e.description}" هتتشال من السجل ومن المجموع.`, 'امسحها')) p.onDeleteXpEvent(e.id); }}><Trash2 className="w-4 h-4" /></button>
                </li>
              ))}
            </ul>
          )}
          {events.length > 20 && !all && <button className="btn-text mt-2" onClick={() => setAll(true)}>اعرض الأقدم</button>}
        </section>
      </Sheet>

      <Dialog open={open === 'adjust'} onClose={() => setOpen(null)} title="عدّل النقط">
        <AdjustForm onCancel={() => setOpen(null)} onSave={(kind, n, reason) => {
          if (kind === 'set') p.onSetExactXp(n, reason);
          else p.onAdjustXp(kind === 'add' ? n : -n, reason);
          setOpen(null);
        }} />
      </Dialog>
      <Dialog open={open === 'settings'} onClose={() => setOpen(null)} title="إعدادات التحفيز">
        <SettingsForm {...p} done={() => setOpen(null)} />
      </Dialog>
    </>
  );
}

function AdjustForm({ onSave, onCancel }: { onSave: (kind: 'add' | 'deduct' | 'set', n: number, reason: string) => void; onCancel: () => void }) {
  const [kind, setKind] = useState<'add' | 'deduct' | 'set'>('add');
  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      const reason = String(f.get('reason')).trim();
      if (reason) onSave(kind, Math.max(0, Math.round(Number(f.get('n')))), reason);
    }}>
      <Choice label="نوع التعديل" value={kind} onChange={setKind} options={[['add', 'زوّد'], ['deduct', 'اخصم'], ['set', 'حدد المجموع']]} />
      <Field label={kind === 'set' ? 'المجموع الجديد' : 'كام نقطة'}><input name="n" type="number" min={0} max={5000} defaultValue={10} required className="field" /></Field>
      <Field label="السبب"><input name="reason" dir="auto" required className="field" /></Field>
      <DialogActions><button type="button" className="btn-quiet" onClick={onCancel}>إلغاء</button><button className="btn-primary">احفظ التعديل</button></DialogActions>
    </form>
  );
}

function SettingsForm({ performance, streakDays, streakIsManual, onUpdatePerformance, onResetWeeklyXp, onResetAllGamification, done }: GamificationViewProps & { done: () => void }) {
  const [auto, setAuto] = useState<'auto' | 'manual'>(streakIsManual ? 'manual' : 'auto');
  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      onUpdatePerformance({
        weeklyTargetXp: Math.max(1, Math.round(Number(f.get('target')))), egpPer10Xp: Math.max(0, Number(f.get('rate'))),
        streakOverride: auto === 'auto' ? undefined : Math.max(0, Math.round(Number(f.get('streak')))),
      });
      done();
    }}>
      <div className="grid grid-cols-2 gap-4">
        <Field label="هدف الأسبوع (نقطة)"><input name="target" type="number" min={1} required defaultValue={performance.weeklyTargetXp} className="field" /></Field>
        <Field label="جنيه لكل 10 نقط"><input name="rate" type="number" min={0} step="any" required defaultValue={performance.egpPer10Xp} className="field" /></Field>
      </div>
      <div>
        <span className="label">أيام الشغل من غير انقطاع</span>
        <div className="flex flex-wrap items-center gap-3">
          <Choice label="أيام الشغل من غير انقطاع" value={auto} onChange={setAuto} options={[['auto', 'تتحسب لوحدها'], ['manual', 'أكتبها أنا']]} />
          {auto === 'manual' && <input name="streak" type="number" min={0} max={365} required defaultValue={streakDays} aria-label="عدد الأيام" className="field w-24" />}
        </div>
      </div>
      <div className="pt-4 border-t border-line flex flex-wrap gap-2">
        <button type="button" className="btn-quiet" onClick={async () => { if (await ask('نقط الأسبوع والبونص هيبدأوا من صفر دلوقتي. سجل النقط هيفضل زي ما هو.', 'ابدأ من صفر')) { onResetWeeklyXp(); done(); } }}>ابدأ الأسبوع من صفر</button>
        <button type="button" className="btn-quiet text-brand-ink" onClick={async () => { if (await ask('سجل النقط كله هيتمسح والمجموع هيرجع صفر، ومش هيرجع تاني.', 'امسح السجل')) { onResetAllGamification(); done(); } }}>امسح كل النقط</button>
      </div>
      <DialogActions><button type="button" className="btn-quiet" onClick={done}>إلغاء</button><button className="btn-primary">احفظ الإعدادات</button></DialogActions>
    </form>
  );
}
