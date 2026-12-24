'use client';

import React, { useState } from 'react';
import { Copy, Trash2 } from 'lucide-react';
import type { OpenLoopItem, OpenLoopsLevel, Script, ScriptFramework, ScriptStatus } from '@/lib/types';
import { FRAMEWORKS, estimateSpeakingDuration, formatSpeakingTime, moveToFramework } from '@/lib/frameworks';
import { count, scriptName } from '@/lib/format';
import { Choice, Empty, PageHeader, Sheet, tell } from './ui';

interface ScriptStudioViewProps {
  activeScript: Script | null;
  scripts: Script[];
  onSelectScript: (id: string) => void;
  onSaveScript: (script: Script) => void;
  onUpdateStatus: (scriptId: string, status: ScriptStatus) => void;
  onDeleteScript: (id: string) => void;
  onGoToIdeas: () => void;
}

const words = (n: number) => (n ? count(n, 'كلمة واحدة', 'كلمتين', 'كلمات') : 'فاضي');

const STATUS_LABEL: Record<ScriptStatus, string> = {
  draft: 'مسودة', writing: 'بيتكتب', review_ready: 'مستني مراجعة', ready_to_film: 'جاهز للتصوير', published: 'اتنشر',
};
const LOOP_COUNT: Record<OpenLoopsLevel, number> = { off: 0, light: 1, full: 3 };

export function ScriptStudioView({
  activeScript: currentScript,
  scripts,
  onSelectScript,
  onSaveScript,
  onUpdateStatus,
  onDeleteScript,
  onGoToIdeas,
}: ScriptStudioViewProps) {
  const [copied, setCopied] = useState(false);

  if (!currentScript) {
    return (
      <>
        <PageHeader title="السكريبتات" />
        <Sheet><Empty text="كل سكريبت بيبدأ من فكرة. اختار فكرة واكتب سكريبتها." action="افتح الأفكار" onAction={onGoToIdeas} /></Sheet>
      </>
    );
  }

  const openLoopsLevel = currentScript.openLoopsLevel;
  // Calculate total text and speaking time
  const fullText = currentScript.sections.map((s) => s.content).join(' ');
  const durationStats = estimateSpeakingDuration(fullText);

  const save = (change: Partial<Script>) => {
    const next = { ...currentScript, ...change };
    const stats = estimateSpeakingDuration(next.sections.map((sec) => sec.content).join(' '));
    onSaveScript({ ...next, wordCount: stats.words, estimatedDurationSeconds: stats.seconds });
  };

  const handleSectionContentChange = (sectionId: string, content: string) =>
    save({ sections: currentScript.sections.map((sec) => (sec.id === sectionId ? { ...sec, content } : sec)) });

  const handleSwitchFramework = (framework: ScriptFramework) => {
    if (framework !== currentScript.framework)
      save({ framework, sections: moveToFramework(currentScript.sections, framework) });
  };

  const handleToggleOpenLoops = (level: OpenLoopsLevel) => {
    const openLoops: OpenLoopItem[] = [...(currentScript.openLoops || [])];
    while (openLoops.length < LOOP_COUNT[level]) openLoops.push({ id: crypto.randomUUID(), loopHook: '', loopPayoff: '' });
    save({ openLoopsLevel: level, openLoops });
  };

  const handleUpdateOpenLoop = (id: string, change: Partial<OpenLoopItem>) =>
    save({ openLoops: currentScript.openLoops.map((l) => (l.id === id ? { ...l, ...change } : l)) });


  const handleCopy = async () => {
    const loops = currentScript.openLoops.slice(0, LOOP_COUNT[openLoopsLevel]);
    const text = [
      ...loops.filter((l) => l.loopHook).map((l) => `(لغز) ${l.loopHook}`),
      ...currentScript.sections.filter((sec) => sec.content.trim()).map((sec) => sec.content.trim()),
      ...loops.filter((l) => l.loopPayoff).map((l) => `(حل اللغز) ${l.loopPayoff}`),
    ].join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      void tell('المتصفح منع النسخ. حدد النص وانسخه بإيدك.');
    }
  };

  const status = currentScript.status;
  const approved = status === 'ready_to_film' || status === 'published';
  const blueprint = FRAMEWORKS[currentScript.framework] ?? FRAMEWORKS.AIDA;
  const loops = currentScript.openLoops.slice(0, LOOP_COUNT[openLoopsLevel]);

  return (
    <>
      <PageHeader title={scriptName(currentScript.title)}
        note={`${STATUS_LABEL[status]}، كتبه ${currentScript.authorName}${approved && currentScript.reviewerName ? ` واعتمده ${currentScript.reviewerName}` : ''}`}>
        <button onClick={handleCopy} className="btn-outline"><Copy className="w-4 h-4" />{copied ? 'اتنسخ' : 'انسخ'}</button>
        <button onClick={() => onDeleteScript(currentScript.id)} aria-label="انقل السكريبت للسلة" title="للسلة" className="btn-outline px-3"><Trash2 className="w-4 h-4" /></button>
        {!approved && status !== 'review_ready' && <button onClick={() => onUpdateStatus(currentScript.id, 'review_ready')} className="btn-outline">ابعته للمراجعة</button>}
        {!approved && <button onClick={() => onUpdateStatus(currentScript.id, 'ready_to_film')} className="btn-solid">اعتمده للتصوير</button>}
      </PageHeader>

      <Sheet className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] gap-7 items-start">
        <label className="lg:hidden block mb-5">
          <span className="label">السكريبت</span>
          <select value={currentScript.id} onChange={(e) => onSelectScript(e.target.value)} className="field">
            {scripts.map((s) => <option key={s.id} value={s.id}>{scriptName(s.title)}</option>)}
          </select>
        </label>
        <nav aria-label="كل السكريبتات" className="hidden lg:block sticky top-6 max-h-[calc(100dvh-3rem)] overflow-y-auto">
          <ul className="space-y-1">
            {scripts.map((s) => (
              <li key={s.id}>
                <button onClick={() => onSelectScript(s.id)} aria-current={s.id === currentScript.id ? 'true' : undefined}
                  className={`w-full text-start px-3 py-2.5 rounded-md ${s.id === currentScript.id ? 'bg-ink text-page' : 'hover:bg-sunk'}`}>
                  <span className="block font-medium break-words line-clamp-2">{scriptName(s.title)}</span>
                  <span className={`block text-xs ${s.id === currentScript.id ? 'opacity-80' : 'text-soft'}`}>{STATUS_LABEL[s.status]}، {words(s.wordCount)}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 max-w-3xl">
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4 mb-5">
            <div className="min-w-0 max-w-full">
              <span className="label">طريقة الكتابة</span>
              <Choice label="طريقة الكتابة" value={currentScript.framework} onChange={handleSwitchFramework}
                options={(Object.keys(FRAMEWORKS) as ScriptFramework[]).map((f) => [f, FRAMEWORKS[f].name] as const)} />
              <p className="mt-1.5 text-xs text-soft">{blueprint.tagline}</p>
            </div>
            <div>
              <span className="label">ألغاز في السكريبت</span>
              <Choice label="ألغاز في السكريبت" value={openLoopsLevel} onChange={handleToggleOpenLoops} options={[['off', 'من غير'], ['light', 'واحد'], ['full', 'تلاتة']]} />
              <p className="mt-1.5 text-xs text-soft">سؤال في الأول، وإجابته قبل الطلب.</p>
            </div>
          </div>

          <div className="card divide-y divide-line">
            <p className="flex justify-between px-5 py-3 text-soft"><span>{words(durationStats.words)}</span><span className="font-medium text-ink">{formatSpeakingTime(durationStats.seconds)}</span></p>
            {loops.map((loop, n) => (
              <div key={loop.id} className="p-5 grid sm:grid-cols-2 gap-4 bg-warn-tint">
                <label><span className="label">{loops.length > 1 ? `اللغز ${n + 1}` : 'اللغز'}</span>
                  <input dir="auto" value={loop.loopHook} onChange={(e) => handleUpdateOpenLoop(loop.id, { loopHook: e.target.value })} placeholder="هقولك في الآخر على السر اللي" className="field" /></label>
                <label><span className="label">إجابته</span>
                  <input dir="auto" value={loop.loopPayoff} onChange={(e) => handleUpdateOpenLoop(loop.id, { loopPayoff: e.target.value })} placeholder="بتتقال قبل الطلب" className="field" /></label>
              </div>
            ))}
            {currentScript.sections.map((section) => {
              const guide = blueprint.sections.find((x) => x.key === section.key) ?? section;
              return (
                <label key={section.id} className="block p-5 focus-within:bg-brand-tint/40">
                  <span className="block font-display font-semibold text-base">{guide.label}</span>
                  <span className="block mt-0.5 text-soft">{guide.prompt}</span>
                  <textarea dir="auto" rows={3} value={section.content} onChange={(e) => handleSectionContentChange(section.id, e.target.value)}
                    aria-label={guide.label} placeholder="اكتب زي ما هتقولها"
                    className="block w-full mt-3 min-h-20 bg-transparent text-lg leading-relaxed outline-none resize-none [field-sizing:content]" />
                </label>
              );
            })}
          </div>
        </div>
      </Sheet>
    </>
  );
}
