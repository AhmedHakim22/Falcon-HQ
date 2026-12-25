'use client';

import React, { useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Plus, Trash2, Undo2 } from 'lucide-react';
import type { OperationalTask, TaskCategory, TaskStatus } from '@/lib/types';
import { count, points, shortDate } from '@/lib/format';
import { ARABIC_DAYS, getWeekInfo, getWeekKey } from '@/lib/taskWeekUtils';
import { Choice, Dialog, DialogActions, Empty, Field, PageHeader, Progress, Sheet } from './ui';

type NewTask = Omit<OperationalTask, 'id' | 'createdAt' | 'updatedAt'>;
type Assignee = OperationalTask['assigneeName'];
interface TasksViewProps {
  tasks: OperationalTask[];
  onAddTask: (task: NewTask) => void;
  onUpdateTaskStatus: (taskId: string, status: TaskStatus) => void;
  onDeleteTask: (taskId: string) => void;
  currentUser: string;
}

const COLUMNS: { id: TaskStatus; label: string; empty: string }[] = [
  { id: 'todo', label: 'لسه', empty: 'مفيش مهام مستنية.' },
  { id: 'in_progress', label: 'شغالين عليها', empty: 'مفيش مهمة شغالين عليها.' },
  { id: 'done', label: 'خلصت', empty: 'لسه مفيش مهمة خلصت الأسبوع ده.' },
];
const weekOf = (t: OperationalTask) => t.targetWeek || getWeekKey(new Date(t.createdAt));

export function TasksView({ tasks, onAddTask, onUpdateTaskStatus, onDeleteTask, currentUser }: TasksViewProps) {
  const [view, setView] = useState<'board' | 'list'>('board');
  const [who, setWho] = useState<'all' | 'أحمد' | 'معاذ'>('all');
  const [offset, setOffset] = useState(0);
  const [adding, setAdding] = useState<TaskCategory | null>(null);

  const thisWeek = getWeekInfo(0).key;
  const week = getWeekInfo(offset);
  const mine = tasks.filter((t) => !t.isDeleted && (who === 'all' || t.assigneeName === who || t.assigneeName === 'كلاهما'));
  const daily = mine.filter((t) => t.category === 'daily_recurring');
  const dailyDone = daily.filter((t) => t.status === 'done').length;
  /** Unfinished work from past weeks follows you into this one. */
  const isLate = (t: OperationalTask) => t.category !== 'daily_recurring' && offset === 0 && weekOf(t) < thisWeek && t.status !== 'done';
  const weekly = mine.filter((t) => t.category !== 'daily_recurring' && (weekOf(t) === week.key || isLate(t)));
  const late = weekly.filter(isLate).length;

  const reward = (t: OperationalTask) => (isLate(t) || t.isDelayed ? Math.max(5, Math.round((t.xpReward || 15) * 0.5)) : t.xpReward || 15);
  const facts = (t: OperationalTask) =>
    [t.assigneeName === 'كلاهما' ? 'أحمد ومعاذ' : t.assigneeName, t.scheduledDay, t.scheduledDate && shortDate(`${t.scheduledDate}T12:00:00`), points(reward(t))].filter(Boolean).join('، ');

  const tick = (t: OperationalTask) => {
    const done = t.status === 'done';
    return (
      <button role="checkbox" aria-checked={done} aria-label={t.title} onClick={() => onUpdateTaskStatus(t.id, done ? 'todo' : 'done')}
        className="shrink-0 -m-2 p-2 mouse:-m-1 mouse:p-1">
        <span className={`grid place-items-center w-6 h-6 rounded border-2 ${done ? 'bg-money-ink border-money-ink text-card' : 'border-soft hover:border-ink'}`}>{done && <Check className="w-4 h-4" strokeWidth={3} />}</span>
      </button>
    );
  };
  const line = (t: OperationalTask) => (
    <li key={t.id} className="flex items-start gap-3 py-3">
      {tick(t)}
      <div className="flex-1 min-w-0">
        <p className={`font-medium break-words ${t.status === 'done' ? 'text-soft line-through' : ''}`}>{t.title}</p>
        {t.notes && <p className="text-soft whitespace-pre-line break-words">{t.notes}</p>}
        <p className="text-xs text-soft">{facts(t)}{isLate(t) && <span className="text-warn-ink font-medium">، متأخرة</span>}</p>
      </div>
      <button onClick={() => onDeleteTask(t.id)} aria-label={`انقل للسلة: ${t.title}`} title="للسلة" className="btn-icon -my-2"><Trash2 className="w-4 h-4" /></button>
    </li>
  );

  return (
    <>
      <PageHeader title="المهام" note={`${week.label}، ${week.rangeStr}`}>
        <button onClick={() => setOffset(offset - 1)} aria-label="الأسبوع اللي قبله" className="btn-outline px-3"><ChevronRight className="w-4 h-4" /></button>
        {offset !== 0 && <button onClick={() => setOffset(0)} className="btn-outline">الأسبوع ده</button>}
        <button onClick={() => setOffset(offset + 1)} aria-label="الأسبوع اللي بعده" className="btn-outline px-3"><ChevronLeft className="w-4 h-4" /></button>
        <button onClick={() => setAdding('project')} className="btn-solid"><Plus className="w-4 h-4" />مهمة جديدة</button>
      </PageHeader>

      <Sheet className="space-y-6">
        <div className="flex flex-wrap gap-2">
          <Choice label="مهام مين" value={who} onChange={setWho} options={[['all', 'الكل'], ['أحمد', 'أحمد'], ['معاذ', 'معاذ']]} />
          <Choice label="طريقة العرض" value={view} onChange={setView} options={[['board', 'أعمدة'], ['list', 'قايمة']]} />
        </div>

        <section className="card p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base">روتين النهارده</h2>
            <button onClick={() => setAdding('daily_recurring')} className="btn-text"><Plus className="w-4 h-4" />ضيف روتين</button>
          </div>
          {daily.length === 0 ? <Empty text="ضيف الحاجات اللي بتتعمل كل يوم، زي الرد على المطبعة." /> : (
            <>
              <div className="flex items-center gap-3 mt-2">
                <div className="flex-1"><Progress value={dailyDone} max={daily.length} label="روتين النهارده" /></div>
                <span className="text-soft tabular-nums">{dailyDone} من {daily.length}</span>
              </div>
              <ul className="mt-2 grid md:grid-cols-2 gap-x-8 divide-y divide-line md:divide-y-0">{daily.map(line)}</ul>
            </>
          )}
        </section>

        {late > 0 && (
          <p className="px-4 py-3 rounded-lg bg-warn-tint text-warn-ink">
            {count(late, 'مهمة واحدة', 'مهمتين', 'مهام')} من أسابيع فاتت اتنقلت هنا. المتأخر بياخد نص النقط.
          </p>
        )}

        {view === 'list' ? (
          <section className="card px-5 py-2">
            {weekly.length ? <ul className="divide-y divide-line">{weekly.map(line)}</ul>
              : <Empty text="مفيش مهام في الأسبوع ده." action="ضيف مهمة" onAction={() => setAdding('project')} />}
          </section>
        ) : (
          <div className="grid md:grid-cols-3 gap-5 items-start">
            {COLUMNS.map((c) => {
              const items = weekly.filter((t) => t.status === c.id);
              return (
                <section key={c.id} aria-label={c.label} className="min-w-0">
                  <h2 className="flex items-baseline justify-between mb-3 pb-2 border-b-2 border-ink text-sm">{c.label}<span className="text-lg tabular-nums">{items.length}</span></h2>
                  {items.length === 0 && <p className="py-3 text-soft">{c.empty}</p>}
                  <ul className="space-y-2">
                    {items.map((t) => (
                      <li key={t.id} className="card p-4">
                        <h3 className={`font-sans text-sm break-words ${c.id === 'done' ? 'text-soft' : ''}`}>{t.title}</h3>
                        {t.notes && <p className="mt-1 text-soft whitespace-pre-line break-words">{t.notes}</p>}
                        <p className="mt-1 text-xs text-soft">
                          {facts(t)}
                          {t.priority === 'high' && c.id !== 'done' && <span className="text-brand-ink font-semibold">، مستعجلة</span>}
                          {(isLate(t) || t.isDelayed) && <span className="text-warn-ink font-medium">، متأخرة</span>}
                        </p>
                        <div className="mt-3 flex items-center gap-1">
                          {c.id === 'todo' && <button onClick={() => onUpdateTaskStatus(t.id, 'in_progress')} className="btn-quiet flex-1">ابدأ</button>}
                          {c.id === 'in_progress' && <button onClick={() => onUpdateTaskStatus(t.id, 'done')} className="btn-quiet flex-1">خلصت</button>}
                          {c.id !== 'todo' && <button onClick={() => onUpdateTaskStatus(t.id, c.id === 'done' ? 'in_progress' : 'todo')} aria-label="رجّعها خطوة" title="رجّعها خطوة" className="btn-icon"><Undo2 className="w-4 h-4" /></button>}
                          <button onClick={() => onDeleteTask(t.id)} aria-label={`انقل للسلة: ${t.title}`} title="للسلة" className="btn-icon"><Trash2 className="w-4 h-4" /></button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
      </Sheet>

      <Dialog open={!!adding} onClose={() => setAdding(null)} title={adding === 'daily_recurring' ? 'روتين جديد' : 'مهمة جديدة'}>
        <TaskForm category={adding ?? 'project'} weekOffset={offset} currentUser={currentUser}
          onCancel={() => setAdding(null)} onSave={(t) => { onAddTask(t); setAdding(null); }} />
      </Dialog>
    </>
  );
}

function TaskForm({ category: initial, weekOffset, currentUser, onSave, onCancel }: {
  category: TaskCategory; weekOffset: number; currentUser: string; onSave: (t: NewTask) => void; onCancel: () => void;
}) {
  const [category, setCategory] = useState(initial);
  const [assignee, setAssignee] = useState<Assignee>(currentUser as Assignee);
  const [when, setWhen] = useState<'general' | 'day' | 'date'>('general');
  const project = category === 'project';
  const weeks = [...new Set([0, 1, 2, weekOffset])].map(getWeekInfo);

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const text = (k: string) => String(f.get(k) ?? '').trim();
    if (!text('title')) return;
    onSave({
      title: text('title'), category, status: 'todo', assigneeName: assignee,
      priority: (text('priority') || 'medium') as NewTask['priority'], xpReward: Number(f.get('reward')),
      targetWeek: project ? text('week') : undefined, scheduledDay: project && when === 'day' ? text('day') : undefined,
      scheduledDate: project && when === 'date' ? text('date') || undefined : undefined, notes: text('notes') || undefined,
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="المهمة"><input name="title" required data-autofocus dir="auto" placeholder="ابعت باتش جرابات الجلد للمطبعة" className="field" /></Field>
      <div className="flex flex-wrap gap-x-6 gap-y-4">
        <div><span className="label">بتتعمل</span><Choice label="بتتعمل" value={category} onChange={setCategory} options={[['project', 'مرة واحدة'], ['daily_recurring', 'كل يوم']]} /></div>
        <div><span className="label">على مين</span><Choice label="على مين" value={assignee} onChange={setAssignee} options={[['أحمد', 'أحمد'], ['معاذ', 'معاذ'], ['كلاهما', 'الاتنين']]} /></div>
      </div>
      {project && (
        <>
          <Field label="الأسبوع">
            <select name="week" defaultValue={getWeekInfo(weekOffset).key} className="field">
              {weeks.map((w) => <option key={w.key} value={w.key}>{w.label}، {w.rangeStr}</option>)}
            </select>
          </Field>
          <div>
            <span className="label">الميعاد</span>
            <Choice label="الميعاد" value={when} onChange={setWhen} options={[['general', 'أي يوم في الأسبوع'], ['day', 'يوم محدد'], ['date', 'تاريخ']]} />
            {when === 'day' && <select name="day" aria-label="اليوم" className="field mt-2">{ARABIC_DAYS.map((d) => <option key={d}>{d}</option>)}</select>}
            {when === 'date' && <input name="date" type="date" aria-label="التاريخ" required className="field mt-2" />}
          </div>
        </>
      )}
      <div className="grid grid-cols-2 gap-4">
        <Field label="الأولوية"><select name="priority" defaultValue="medium" className="field"><option value="high">مستعجلة</option><option value="medium">عادية</option><option value="low">وقت الفراغ</option></select></Field>
        <Field label="النقط"><select name="reward" defaultValue="20" className="field"><option value="10">10، بسيطة</option><option value="15">15، متوسطة</option><option value="20">20، أساسية</option><option value="35">35، كبيرة</option></select></Field>
      </div>
      <Field label="ملاحظات"><textarea name="notes" rows={2} dir="auto" className="field" /></Field>
      <DialogActions>
        <button type="button" onClick={onCancel} className="btn-quiet">إلغاء</button>
        <button className="btn-primary">ضيف المهمة</button>
      </DialogActions>
    </form>
  );
}
