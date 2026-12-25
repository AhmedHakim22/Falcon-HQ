'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Navbar } from '@/components/Navbar';
import { BentoGridHome } from '@/components/BentoGridHome';
import { IdeaBankView } from '@/components/IdeaBankView';
import { PipelineView } from '@/components/PipelineView';
import { ScriptStudioView } from '@/components/ScriptStudioView';
import { TasksView } from '@/components/TasksView';
import { ChatScratchpadView } from '@/components/ChatScratchpadView';
import { BusinessOutcomesView } from '@/components/BusinessOutcomesView';
import { InsightsPanel } from '@/components/InsightsPanel';
import { GamificationView } from '@/components/GamificationView';
import { QuickCaptureModal } from '@/components/QuickCaptureModal';
import { EditIdeaModal } from '@/components/EditIdeaModal';
import { PriorityModal } from '@/components/PriorityModal';
import { TrashBinModal } from '@/components/TrashBinModal';
import { UndoToast } from '@/components/UndoToast';
import { LoginScreen } from '@/components/LoginScreen';
import { SyncBadge } from '@/components/SyncBadge';
import { ask, AskHost, tell } from '@/components/ui';
import { VoiceContext } from '@/components/VoicePlayer';
import { count } from '@/lib/format';
import { AuthState, currentMember, signOut } from '@/lib/auth';
import { streak, weekPoints, weeklyQuests, weeklyRevenue } from '@/lib/insights';
import { readShared, Shared } from '@/lib/share';
import { supabase } from '@/lib/supabaseClient';
import { clearPendingVoice } from '@/lib/sync/blobStore';
import { isInstalledApp } from '@/lib/install';
import { formatLocalDate, todayView } from '@/lib/taskWeekUtils';
import type { MemberName } from '@/lib/types';
import { Falcon, useFalcon } from '@/lib/useFalcon';
import { useKeyboardOpen } from '@/lib/useKeyboardOpen';
import { useTab } from '@/lib/useTab';

const THEME_KEY = 'falcon_theme_v1';

/** Also colours the phone's status bar to match the frame. */
function applyTheme(dark: boolean) {
  document.documentElement.classList.toggle('dark', dark);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#962110' : '#D4331C');
}

export default function FalconHQApp() {
  const [auth, setAuth] = useState<AuthState>({ status: 'loading' });
  const [shared, setShared] = useState<Shared | null>(null);
  const [shortcut, setShortcut] = useState<string | null>(null);
  useKeyboardOpen();

  const check = useCallback(async () => {
    const member = await currentMember();
    setAuth(member ? { status: 'in', member } : { status: 'out' });
    return !!member;
  }, []);

  useEffect(() => {
    applyTheme(localStorage.getItem(THEME_KEY) === 'dark');
    // Read before sign-in so a shared link survives the login screen.
    const incoming = readShared(window.location.search);
    if (incoming) setShared(incoming);
    setShortcut(new URLSearchParams(window.location.search).get('open'));
    if (window.location.search) window.history.replaceState(null, '', window.location.pathname);
    void check();
    // An installed app may ask the phone not to clear edits that are still waiting for a connection.
    if (isInstalledApp()) void navigator.storage?.persist?.();
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js').catch(() => {});
    const sub = supabase?.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') setAuth({ status: 'out' });
    });
    return () => sub?.data.subscription.unsubscribe();
  }, [check]);

  if (auth.status === 'loading')
    return <div role="status" className="min-h-dvh grid place-items-center"><span className="falcon-mark w-24 h-24 bg-white" /><span className="sr-only">بيفتح</span></div>;
  if (auth.status === 'out') return <LoginScreen onSignedIn={check} />;
  return <Workspace member={auth.member} shared={shared} shortcut={shortcut} onSharedDone={() => setShared(null)} />;
}

function Workspace({ member, ...rest }: { member: MemberName; shared: Shared | null; shortcut: string | null; onSharedDone: () => void }) {
  const { falcon, state } = useFalcon(member);
  if (!falcon) return null;
  return <App member={member} falcon={falcon} state={state} {...rest} />;
}

function App({ member, falcon, state, shared, shortcut, onSharedDone }: {
  member: MemberName; falcon: Falcon; state: ReturnType<typeof useFalcon>['state']; shared: Shared | null; shortcut: string | null; onSharedDone: () => void;
}) {
  const { store } = falcon;
  const { ideas, scripts, business_outcomes: outcomes, xp_ledger: events, chat_messages: chat } = state;
  const settings = store.settings();

  const [tab, setTab] = useTab(shortcut === 'tasks' || shortcut === 'scratchpad' ? shortcut : undefined);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => (localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'));
  const [captureOpen, setCaptureOpen] = useState(!!shared || shortcut === 'idea');
  const [ratingId, setRatingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [scriptId, setScriptId] = useState<string | null>(null);
  const [trashOpen, setTrashOpen] = useState(false);
  const [undo, setUndo] = useState<{ key: number; message: string; action: () => void } | null>(null);
  const [today, setToday] = useState(() => formatLocalDate(new Date()));

  // The daily routine starts over at midnight even if the page stays open.
  useEffect(() => {
    const t = setInterval(() => setToday(formatLocalDate(new Date())), 30_000);
    return () => clearInterval(t);
  }, []);

  const tasks = useMemo(() => state.tasks.map((t) => todayView(t)), [state.tasks, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const liveIdeas = useMemo(() => ideas.filter((i) => !i.isDeleted), [ideas]);
  const liveScripts = useMemo(() => scripts.filter((s) => !s.isDeleted), [scripts]);
  const scripted = useMemo(() => new Set(liveScripts.map((s) => s.ideaId).filter((x): x is string => !!x)), [liveScripts]);
  const week = useMemo(() => weekPoints(events, settings.lastResetDate), [events, settings.lastResetDate, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const quests = useMemo(() => weeklyQuests(events), [events, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const revenue = useMemo(() => weeklyRevenue(outcomes), [outcomes, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const autoStreak = useMemo(() => streak(events), [events, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const totalXp = Math.max(0, events.reduce((n, e) => n + e.xpAmount, 0));
  const streakDays = settings.streakOverride ?? autoStreak;
  const activeScript = liveScripts.find((s) => s.id === scriptId) ?? liveScripts[0] ?? null;

  const deleted = {
    ideas: ideas.filter((i) => i.isDeleted), scripts: scripts.filter((s) => s.isDeleted), tasks: tasks.filter((t) => t.isDeleted),
  };

  /** Only a recording can fail here: the device refused to store it. */
  const guard = (work: Promise<unknown>) =>
    void work.catch(() => tell('التسجيل ماتحفظش لأن المتصفح رفض يخزنه. فضّي مساحة أو اخرج من وضع التصفح الخفي وجرب تاني.'));

  const withUndo = (message: string, action: () => void) =>
    setUndo({ key: Date.now(), message, action: () => { action(); setUndo(null); } });

  const openScript = (ideaId: string) => {
    const id = store.openScriptForIdea(ideaId);
    if (!id) return;
    setScriptId(id);
    setTab('scripts');
  };

  const downloadBackup = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(store.exportBackup(), null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `falcon-hq-backup-${today}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const restoreBackup = async (file: File) => {
    try {
      const data = JSON.parse(await file.text());
      if (data?.brand !== 'FALCON HQ' || !data.tables) throw new Error('not a backup');
      const n = store.importRows(data.tables);
      void tell(n ? `رجع ${count(n, 'حاجة واحدة', 'حاجتين', 'حاجات')} كانت ناقصة. الموجود دلوقتي ماتغيرش.` : 'كل اللي في النسخة موجود بالفعل.');
    } catch {
      void tell('الملف ده مش نسخة احتياطية من الإصدار الجديد.');
    }
  };

  const leave = async () => {
    const waiting = state.sync.pending + state.sync.failed.length;
    if (waiting && !(await ask(`فيه ${count(waiting, 'تعديل واحد', 'تعديلين', 'تعديلات')} لسه على جهازك بس، والخروج هيمسحهم.`, 'اخرج برضو'))) return;
    store.stop();
    await clearPendingVoice().catch(() => {});
    await signOut();
  };

  return (
    <VoiceContext.Provider value={falcon.voiceUrl}>
      <div className="md:flex min-h-dvh">
        <Navbar
          activeTab={tab} setActiveTab={setTab} currentUser={member} onSignOut={leave}
          sync={<SyncBadge sync={state.sync} onRetry={store.retryFailed} onDiscard={store.discardFailed} />}
          onOpenQuickCapture={() => setCaptureOpen(true)} theme={theme}
          onToggleTheme={() => {
            const next = theme === 'dark' ? 'light' : 'dark';
            setTheme(next);
            localStorage.setItem(THEME_KEY, next);
            applyTheme(next === 'dark');
          }}
          onDownloadBackup={downloadBackup} onRestoreBackup={restoreBackup} onOpenTrashBin={() => setTrashOpen(true)}
          deletedCount={deleted.ideas.length + deleted.scripts.length + deleted.tasks.length}
        />

        <main className={`flex-1 min-w-0 flex flex-col md:pt-[env(safe-area-inset-top)] md:pe-[max(0.75rem,env(safe-area-inset-left))] md:pb-3 ${tab === 'scratchpad' ? 'h-[calc(100dvh-var(--bar))] md:h-dvh' : 'min-h-[calc(100dvh-var(--bar))] md:min-h-dvh'}`}>
          {tab === 'home' && (
            <BentoGridHome ideas={liveIdeas} scripts={liveScripts} outcomes={outcomes} quests={quests} revenue={revenue}
              week={{ current: week.current, target: settings.weeklyTargetXp }} streakDays={streakDays}
              onOpenQuickCapture={() => setCaptureOpen(true)} onNavigateToTab={setTab}
              onSelectScript={(s) => { setScriptId(s.id); setTab('scripts'); }} onSelectIdea={(i) => openScript(i.id)} />
          )}
          {tab === 'ideas' && (
            <IdeaBankView ideas={ideas} scriptedIdeaIds={scripted} onOpenQuickCapture={() => setCaptureOpen(true)}
              onOpenPriorityModal={(i) => setRatingId(i.id)} onEditIdea={(i) => setEditingId(i.id)}
              onStartScriptFromIdea={(i) => openScript(i.id)}
              onDeleteIdea={(id) => { store.deleteIdea(id); withUndo('الفكرة راحت السلة', () => store.restoreIdea(id)); }} />
          )}
          {tab === 'pipeline' && (
            <PipelineView ideas={ideas} scripts={scripts} onOpenScript={openScript} onSetStatus={store.setIdeaStatus} onPlan={store.planIdea} />
          )}
          {tab === 'scripts' && (
            <ScriptStudioView activeScript={activeScript} scripts={liveScripts} onSelectScript={setScriptId} onSaveScript={store.saveScript}
              onUpdateStatus={store.setScriptStatus} onGoToIdeas={() => setTab('ideas')}
              onDeleteScript={(id) => { store.deleteScript(id); withUndo('السكريبت راح السلة', () => store.restoreScript(id)); }} />
          )}
          {tab === 'tasks' && (
            <TasksView tasks={tasks} onAddTask={store.addTask} onUpdateTaskStatus={store.setTaskStatus} currentUser={member}
              onDeleteTask={(id) => { store.deleteTask(id); withUndo('المهمة راحت السلة', () => store.restoreTask(id)); }} />
          )}
          {tab === 'scratchpad' && (
            <ChatScratchpadView thoughts={chat} currentUser={member} onDeleteThought={store.deleteChat}
              onAddThought={(d) => guard(store.addChat(d))}
              onConvertToIdea={(m) => { guard(store.chatToIdea(m)); setTab('ideas'); }}
              onConvertToTask={(m) => { store.chatToTask(m); setTab('tasks'); }} />
          )}
          {tab === 'results' && (
            <BusinessOutcomesView outcomes={outcomes} scripts={liveScripts} onAddOutcome={store.addOutcome}
              insights={<InsightsPanel outcomes={outcomes} scripts={scripts} ideas={ideas} onOpenIdea={openScript} />}
              onUpdateOutcome={store.updateOutcome} onDeleteOutcome={store.deleteOutcome} onResetAllOutcomes={store.resetOutcomes} />
          )}
          {tab === 'gamification' && (
            <GamificationView totalXp={totalXp} week={week} streakDays={streakDays} streakIsManual={settings.streakOverride !== undefined}
              events={events} performance={settings} onUpdatePerformance={store.updateSettings}
              onResetWeeklyXp={store.resetWeek}
              onResetAllGamification={store.resetAllXp} onAdjustXp={store.adjustXp} onSetExactXp={store.setExactXp}
              onDeleteXpEvent={store.deleteXpEvent} />
          )}
        </main>

        <QuickCaptureModal isOpen={captureOpen} shared={shared} currentUser={member}
          onClose={() => { setCaptureOpen(false); onSharedDone(); }}
          onSaveIdea={(d, voice, startScript) => guard(store.addIdea(d, voice).then((i) => { if (startScript) openScript(i.id); }))} />
        <EditIdeaModal onClose={() => setEditingId(null)} idea={ideas.find((i) => i.id === editingId) ?? null}
          onSave={(i, voice) => guard(store.updateIdea(i, voice))} />
        <PriorityModal onClose={() => setRatingId(null)} idea={ideas.find((i) => i.id === ratingId) ?? null} onSaveRatings={store.rateIdea} />
        <TrashBinModal isOpen={trashOpen} onClose={() => setTrashOpen(false)}
          deletedIdeas={deleted.ideas} deletedScripts={deleted.scripts} deletedTasks={deleted.tasks}
          onRestoreIdea={store.restoreIdea} onRestoreScript={store.restoreScript} onRestoreTask={store.restoreTask}
          onPurgeIdea={store.purgeIdea} onPurgeScript={store.purgeScript} onPurgeTask={store.purgeTask}
          onEmptyTrash={() => { store.emptyTrash(); setTrashOpen(false); }} />
        {undo && <UndoToast key={undo.key} message={undo.message} onUndo={undo.action} onClose={() => setUndo(null)} />}
        <AskHost />
      </div>
    </VoiceContext.Provider>
  );
}
