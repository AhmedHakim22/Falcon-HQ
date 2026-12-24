import { scriptName } from '../format';
import { getInitialSectionsForFramework } from '../frameworks';
import { calculatePriorityScore } from '../priority';
import { formatLocalDate, getWeekKey } from '../taskWeekUtils';
import {
  BusinessOutcome, ChatThought, Idea, IdeaStatus, MemberName, OperationalTask, Script, ScriptStatus, TaskStatus,
  VoiceClip, XpEvent, resolveDbCategory, resolveIdeaType,
} from '../types';
import { DEFAULT_SETTINGS, Models, Row, SETTINGS_ID, TABLES, TableName, fromRow, toRow } from './mappers';
import { KeyValue, Outbox, OutboxOp, SendResult, overlay } from './outbox';

export interface Backend {
  fetchTable(table: TableName): Promise<Row[]>;
  send(op: OutboxOp): Promise<SendResult>;
  uploadVoice(path: string, blob: Blob): Promise<SendResult>;
  removeVoice(path: string): Promise<void>;
}

/** Recordings wait here until uploaded (IndexedDB in the browser). */
export interface BlobStore {
  get(path: string): Promise<Blob | undefined>;
  put(path: string, blob: Blob): Promise<void>;
  delete(path: string): Promise<void>;
}

export interface SyncStatus {
  state: 'loading' | 'saved' | 'saving' | 'offline' | 'error';
  pending: number;
  failed: { label: string; error: string }[];
  storageFull: boolean;
}

export type FalconState = { [T in TableName]: Models[T][] } & { sync: SyncStatus };

const EMPTY: FalconState = {
  ideas: [], scripts: [], tasks: [], chat_messages: [], business_outcomes: [], xp_ledger: [], team_settings: [],
  sync: { state: 'loading', pending: 0, failed: [], storageFull: false },
};
export const EMPTY_STATE = EMPTY;

const cacheKey = (t: TableName) => `falcon_cache_v1:${t}`;
const stamp = (m: any): number => new Date(m.createdAt ?? m.recordedAt ?? 0).getTime();
const STAGES: IdeaStatus[] = ['inbox', 'evaluating', 'action_plan', 'scripting', 'ready_to_film', 'filmed', 'published'];
const isEarlier = (a: IdeaStatus, b: IdeaStatus) => STAGES.indexOf(a) < STAGES.indexOf(b);

export function uuid(): string {
  return crypto.randomUUID();
}

export class FalconStore {
  private state: FalconState = EMPTY;
  private listeners = new Set<() => void>();
  private outbox: Outbox;
  private flushing = false;
  private flushTimer: ReturnType<typeof setTimeout> | undefined;
  private retryMs = 0;
  private writes: Partial<Record<TableName, number>> = {}; // confirmed writes per table, to spot stale reads
  private loaded = new Set<TableName>();
  private stopped = false;

  constructor(
    private backend: Backend,
    private kv: KeyValue,
    private blobs: BlobStore,
    readonly member: MemberName,
    private now: () => Date = () => new Date(),
  ) {
    this.outbox = new Outbox(kv);
    const next = { ...EMPTY };
    for (const t of TABLES) {
      let rows: Row[] = [];
      try {
        rows = JSON.parse(kv.getItem(cacheKey(t)) || '[]');
      } catch {}
      (next as any)[t] = this.toModels(t, overlay(rows, this.outbox.list(), t));
    }
    this.state = next;
    this.publishSync();
  }

  // --- plumbing --------------------------------------------------------------
  getState = (): FalconState => this.state;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  stop() {
    this.stopped = true;
    clearTimeout(this.flushTimer);
  }

  private emit(patch: Partial<FalconState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
  }

  private toModels<T extends TableName>(t: T, rows: Row[]): Models[T][] {
    const models = rows.map((r) => fromRow[t](r) as Models[T]);
    const dir = t === 'chat_messages' ? 1 : -1;
    return models.sort((a, b) => dir * (stamp(a) - stamp(b)));
  }

  private cache(t: TableName) {
    try {
      this.kv.setItem(cacheKey(t), JSON.stringify((this.state[t] as any[]).map((m) => (toRow[t] as any)(m))));
      return true;
    } catch {
      return false; // only a cache: the outbox and the server hold the truth
    }
  }

  private publishSync(override?: SyncStatus['state'], storageFull = this.state.sync.storageFull) {
    const ops = this.outbox.list();
    const failed = ops.filter((o) => o.error).map((o) => ({
      label: String(o.row?.title ?? o.row?.idea_title ?? o.row?.body ?? o.row?.description ?? o.id), error: o.error!,
    }));
    const pending = ops.length - failed.length;
    const state = override ?? (failed.length || storageFull ? 'error' : pending ? 'saving' : this.loaded.size ? 'saved' : 'loading');
    this.emit({ sync: { state, pending, failed, storageFull } });
  }

  private write(op: Omit<OutboxOp, 'opId'>, delay: number) {
    try {
      this.outbox.add({ ...op, opId: uuid() });
      this.publishSync(undefined, false);
    } catch {
      this.publishSync('error', true);
    }
    this.scheduleFlush(delay);
  }

  /** Change local state + queue the write. All mutations go through here or remove(). */
  private put<T extends TableName>(t: T, model: Models[T], o: { voicePath?: string; delay?: number } = {}) {
    const list = this.state[t] as Models[T][];
    const id = (model as any).id;
    const exists = list.some((m: any) => m.id === id);
    const next = exists
      ? list.map((m: any) => (m.id === id ? model : m))
      : t === 'chat_messages' ? [...list, model] : [model, ...list];
    this.emit({ [t]: next } as any);
    this.cache(t);
    this.write({ table: t, id, kind: 'upsert', row: (toRow[t] as any)(model), voicePath: o.voicePath }, o.delay ?? 0);
  }

  private remove(t: TableName, id: string) {
    this.emit({ [t]: (this.state[t] as any[]).filter((m) => m.id !== id) } as any);
    this.cache(t);
    this.write({ table: t, id, kind: 'delete' }, 0);
  }

  private patch<T extends 'ideas' | 'scripts' | 'tasks' | 'chat_messages'>(t: T, id: string, change: Partial<Models[T]>, delay?: number) {
    const cur = (this.state[t] as Models[T][]).find((m) => m.id === id);
    if (cur) this.put(t, { ...cur, ...change, updatedAt: this.iso() }, { delay });
  }

  private iso() {
    return this.now().toISOString();
  }

  // --- sync ------------------------------------------------------------------
  async refresh(tables: readonly TableName[] = TABLES): Promise<void> {
    await Promise.all(tables.map((t) => this.refreshTable(t)));
    if (!this.flushing) this.publishSync();
  }

  private async refreshTable(t: TableName, attempt = 0): Promise<void> {
    const before = this.writes[t] ?? 0;
    let rows: Row[];
    try {
      rows = await this.backend.fetchTable(t);
    } catch {
      if (!this.loaded.size) this.publishSync('offline');
      return; // keep what we have
    }
    if (this.stopped) return;
    // A write was confirmed while this read was in flight: the read may predate it.
    if ((this.writes[t] ?? 0) !== before && attempt < 3) return this.refreshTable(t, attempt + 1);
    this.loaded.add(t);
    this.emit({ [t]: this.toModels(t, overlay(rows, this.outbox.list(), t)) } as any);
    this.cache(t);
  }

  hasLoaded = (t: TableName) => this.loaded.has(t);

  private scheduleFlush(delay: number) {
    if (this.stopped) return;
    clearTimeout(this.flushTimer);
    this.flushTimer = setTimeout(() => void this.flush(), delay);
  }

  /** Send queued writes in order. Stops at the first lost connection and retries later. */
  async flush(): Promise<void> {
    if (this.flushing || this.stopped) return;
    this.flushing = true;
    const touched = new Set<TableName>();
    let offline = false;
    try {
      for (;;) {
        const op = this.outbox.list().find((o) => !o.error);
        if (!op || this.stopped) break;
        const res = await this.deliver(op);
        if (res.ok) {
          this.writes[op.table] = (this.writes[op.table] ?? 0) + 1;
          touched.add(op.table);
          this.outbox.settle(op.opId);
          this.retryMs = 0;
        } else if (res.permanent) {
          this.outbox.fail(op.opId, res.message);
        } else {
          offline = true;
          break;
        }
        this.publishSync();
      }
    } finally {
      this.flushing = false;
    }
    if (this.stopped) return;
    if (offline) {
      this.retryMs = Math.min(60_000, (this.retryMs || 2_500) * 2);
      this.publishSync('offline');
      this.scheduleFlush(this.retryMs);
    } else {
      this.publishSync();
      if (touched.size) await this.refresh([...touched]);
    }
  }

  private async deliver(op: OutboxOp): Promise<SendResult> {
    try {
      if (op.voicePath) {
        const blob = await this.blobs.get(op.voicePath);
        if (blob) {
          const up = await this.backend.uploadVoice(op.voicePath, blob);
          if (!up.ok) return up;
          await this.blobs.delete(op.voicePath);
        }
      }
      return await this.backend.send(op);
    } catch (e: any) {
      return { ok: false, permanent: false, message: String(e?.message ?? e) };
    }
  }

  retryFailed = () => {
    this.outbox.retryFailed();
    this.publishSync();
    this.scheduleFlush(0);
  };
  discardFailed = () => {
    this.outbox.discardFailed();
    void this.refresh();
  };
  pendingVoice = (path: string) => this.blobs.get(path);

  private async stashVoice(prefix: string, clip?: VoiceClip): Promise<string | undefined> {
    if (!clip) return undefined;
    const ext = clip.blob.type.includes('mp4') ? 'm4a' : clip.blob.type.includes('aac') ? 'aac' : clip.blob.type.includes('ogg') ? 'ogg' : 'webm';
    const path = `${prefix}/${uuid()}.${ext}`;
    await this.blobs.put(path, clip.blob);
    return path;
  }

  private dropVoice(path?: string) {
    if (!path) return;
    // The same recording can be attached to both a chat message and an idea.
    const used = this.state.ideas.some((i) => i.voicePath === path) || this.state.chat_messages.some((c) => c.voicePath === path);
    if (used) return;
    void this.blobs.delete(path).catch(() => {});
    void this.backend.removeVoice(path).catch(() => {});
  }

  // --- XP --------------------------------------------------------------------
  private award(eventType: XpEvent['eventType'], xpAmount: number, description: string, sourceKey: string, memberName: string = this.member) {
    if (this.state.xp_ledger.some((x) => x.sourceKey === sourceKey)) return;
    this.put('xp_ledger', { id: uuid(), eventType, xpAmount, description, sourceKey, memberName, createdAt: this.iso() });
  }
  private revoke(sourceKey: string) {
    const ev = this.state.xp_ledger.find((x) => x.sourceKey === sourceKey);
    if (ev) this.remove('xp_ledger', ev.id);
  }
  adjustXp = (amount: number, reason: string) => {
    if (!amount) return;
    this.award('manual_adjustment', amount, `تعديل يدوي ${amount > 0 ? '+' : ''}${amount}: ${reason}`, `manual:${uuid()}`);
  };
  setExactXp = (exact: number, reason: string) => {
    this.adjustXp(exact - this.state.xp_ledger.reduce((a, x) => a + x.xpAmount, 0), reason);
  };
  deleteXpEvent = (id: string) => this.remove('xp_ledger', id);
  resetAllXp = () => {
    this.state.xp_ledger.forEach((x) => this.remove('xp_ledger', x.id));
    this.updateSettings({ streakOverride: undefined });
  };

  // --- settings --------------------------------------------------------------
  settings = () => this.state.team_settings[0] ?? DEFAULT_SETTINGS;
  updateSettings = (change: Partial<Models['team_settings']>) =>
    this.put('team_settings', { ...this.settings(), ...change, id: SETTINGS_ID, updatedAt: this.iso() });
  resetWeek = () => this.updateSettings({ lastResetDate: this.iso() });

  // --- ideas -----------------------------------------------------------------
  addIdea = async (d: Partial<Idea>, voice?: VoiceClip): Promise<Idea> => {
    const newPath = await this.stashVoice('ideas', voice);
    const ideaType = d.ideaType || resolveIdeaType(d);
    const at = this.iso();
    const idea: Idea = {
      id: uuid(), title: d.title?.trim() || 'فكرة جديدة', ideaType, category: resolveDbCategory({ ...d, ideaType }),
      status: d.status || 'inbox', sourceUrl: d.sourceUrl || '', notes: d.notes || '',
      creatorName: d.creatorName || this.member, assigneeName: d.assigneeName, totalPriorityScore: null,
      voicePath: newPath ?? d.voicePath, voiceDuration: voice?.duration ?? d.voiceDuration, createdAt: at, updatedAt: at,
    };
    this.put('ideas', idea, { voicePath: newPath });
    this.award('idea_created', 5, `تسجيل فكرة جديدة: ${idea.title}`, `idea_created:${idea.id}`, idea.creatorName);
    return idea;
  };

  /** voice: a clip replaces the recording, null removes it, undefined leaves it. */
  updateIdea = async (idea: Idea, voice?: VoiceClip | null) => {
    const old = this.state.ideas.find((i) => i.id === idea.id);
    const newPath = voice ? await this.stashVoice('ideas', voice) : undefined;
    const ideaType = resolveIdeaType(idea);
    const next: Idea = { ...idea, ideaType, category: resolveDbCategory({ ...idea, ideaType }), updatedAt: this.iso() };
    if (voice === null) { next.voicePath = undefined; next.voiceDuration = undefined; }
    if (voice) { next.voicePath = newPath; next.voiceDuration = voice.duration; }
    this.put('ideas', next, { voicePath: newPath });
    if (old?.voicePath && old.voicePath !== next.voicePath) this.dropVoice(old.voicePath);
    this.stageRewards(old?.status, next);
  };

  rateIdea = (id: string, r: { goalFit: number; customerValue: number; reach: number; ease: number }) => {
    const score = calculatePriorityScore(r);
    this.patch('ideas', id, {
      goalFitScore: r.goalFit, customerValueScore: r.customerValue, reachScore: r.reach, easeScore: r.ease, totalPriorityScore: score,
    });
    this.award('idea_rated', 5, `تقييم أولوية فكرة (درجة ${score ?? 0})`, `idea_rated:${id}`);
  };

  private stageRewards(from: IdeaStatus | undefined, idea: Idea) {
    if (from === idea.status) return;
    if (idea.status === 'filmed') this.award('video_filmed', 20, `تصوير فيديو: ${idea.title}`, `video_filmed:${idea.id}`);
    if (idea.status === 'published') this.award('video_published', 20, `نشر فيديو: ${idea.title}`, `video_published:${idea.id}`);
  }

  setIdeaStatus = (id: string, status: IdeaStatus) => {
    const idea = this.state.ideas.find((i) => i.id === id);
    if (!idea || idea.status === status) return;
    this.patch('ideas', id, { status });
    this.stageRewards(idea.status, { ...idea, status });
  };
  planIdea = (id: string, date: string | undefined) => this.patch('ideas', id, { plannedPublishDate: date || undefined });

  private advanceIdea(id: string | undefined, status: IdeaStatus) {
    const idea = this.state.ideas.find((i) => i.id === id);
    if (idea && isEarlier(idea.status, status)) this.setIdeaStatus(idea.id, status);
  }

  deleteIdea = (id: string) => this.patch('ideas', id, { isDeleted: true, deletedAt: this.iso() });
  restoreIdea = (id: string) => this.patch('ideas', id, { isDeleted: false, deletedAt: undefined });
  purgeIdea = (id: string) => {
    const path = this.state.ideas.find((i) => i.id === id)?.voicePath;
    this.remove('ideas', id);
    this.dropVoice(path);
  };

  // --- scripts ---------------------------------------------------------------
  /** Opens the idea's script, creating one only if it has none. */
  openScriptForIdea = (ideaId: string): string | undefined => {
    const idea = this.state.ideas.find((i) => i.id === ideaId);
    if (!idea) return undefined;
    const existing = this.state.scripts
      .filter((s) => s.ideaId === ideaId && !s.isDeleted)
      .sort((a, b) => b.wordCount - a.wordCount || stamp(b) - stamp(a))[0];
    if (existing) return existing.id;
    const at = this.iso();
    const script: Script = {
      id: uuid(), ideaId, title: `سكريبت: ${idea.title}`, framework: 'AIDA', openLoopsLevel: 'off',
      sections: getInitialSectionsForFramework('AIDA'), openLoops: [], status: 'writing', authorName: this.member,
      estimatedDurationSeconds: 0, wordCount: 0, createdAt: at, updatedAt: at,
    };
    this.put('scripts', script);
    this.advanceIdea(ideaId, 'scripting');
    return script.id;
  };

  /** Called on every keystroke: saved on the device at once, sent after a short pause. */
  saveScript = (s: Script) => this.put('scripts', { ...s, updatedAt: this.iso() }, { delay: 1200 });

  setScriptStatus = (id: string, status: ScriptStatus) => {
    const s = this.state.scripts.find((x) => x.id === id);
    if (!s || s.status === status) return;
    this.patch('scripts', id, { status, ...(status === 'ready_to_film' ? { reviewerName: this.member } : {}) });
    if (status === 'review_ready')
      this.award('script_completed', 15, `إرسال للمراجعة: ${scriptName(s.title)}`, `script_completed:${id}`, s.authorName);
    if (status === 'ready_to_film') {
      this.award('script_approved', 25, `اعتماد للتصوير: ${scriptName(s.title)}`, `script_approved:${id}`);
      this.advanceIdea(s.ideaId, 'ready_to_film');
    }
  };
  deleteScript = (id: string) => this.patch('scripts', id, { isDeleted: true, deletedAt: this.iso() });
  restoreScript = (id: string) => this.patch('scripts', id, { isDeleted: false, deletedAt: undefined });
  purgeScript = (id: string) => this.remove('scripts', id);

  // --- tasks -----------------------------------------------------------------
  addTask = (d: Omit<OperationalTask, 'id' | 'createdAt' | 'updatedAt'>) => {
    const at = this.iso();
    const targetWeek = d.targetWeek || (d.category === 'project' ? getWeekKey(this.now()) : undefined);
    this.put('tasks', { ...d, id: uuid(), targetWeek, createdAt: at, updatedAt: at });
  };

  setTaskStatus = (id: string, status: TaskStatus) => {
    const t = this.state.tasks.find((x) => x.id === id);
    if (!t) return;
    const daily = t.category === 'daily_recurring';
    const today = formatLocalDate(this.now());
    const source = daily ? `task_completed:${id}:${today}` : `task_completed:${id}`;
    const late = !daily && (t.targetWeek || getWeekKey(new Date(t.createdAt))) < getWeekKey(this.now());
    this.patch('tasks', id, {
      status, isDelayed: status === 'done' ? late : false, completedAt: status === 'done' ? this.iso() : undefined,
    });
    if (status === 'done') {
      const base = t.xpReward || 15;
      const xp = late ? Math.max(5, Math.round(base * 0.5)) : base;
      this.award('task_completed', xp, `${late ? 'مهمة متأخرة (نص النقط)' : 'إتمام مهمة'}: ${t.title}`, source,
        t.assigneeName === 'كلاهما' ? this.member : t.assigneeName);
    } else {
      this.revoke(source); // un-ticking takes the points back
    }
  };
  deleteTask = (id: string) => this.patch('tasks', id, { isDeleted: true, deletedAt: this.iso() });
  restoreTask = (id: string) => this.patch('tasks', id, { isDeleted: false, deletedAt: undefined });
  purgeTask = (id: string) => this.remove('tasks', id);

  emptyTrash = () => {
    this.state.scripts.filter((s) => s.isDeleted).forEach((s) => this.purgeScript(s.id));
    this.state.ideas.filter((i) => i.isDeleted).forEach((i) => this.purgeIdea(i.id));
    this.state.tasks.filter((t) => t.isDeleted).forEach((t) => this.purgeTask(t.id));
  };

  // --- chat ------------------------------------------------------------------
  addChat = async (d: { text?: string; voice?: VoiceClip }) => {
    const voicePath = await this.stashVoice('chat', d.voice);
    const at = this.iso();
    this.put('chat_messages', {
      id: uuid(), sender: this.member, text: d.text, voicePath, voiceDuration: d.voice?.duration, createdAt: at, updatedAt: at,
    }, { voicePath });
  };
  deleteChat = (id: string) => {
    const path = this.state.chat_messages.find((c) => c.id === id)?.voicePath;
    this.remove('chat_messages', id);
    this.dropVoice(path);
  };
  chatToIdea = async (m: ChatThought) => {
    const title = m.text || 'فكرة من تسجيل صوتي';
    await this.addIdea({ title, voicePath: m.voicePath, voiceDuration: m.voiceDuration, creatorName: m.sender });
    this.patch('chat_messages', m.id, { convertedTo: { type: 'idea', title: title.slice(0, 30) } });
  };
  chatToTask = (m: ChatThought) => {
    const title = m.text || 'مهمة من تسجيل صوتي';
    this.addTask({ title, category: 'project', status: 'todo', assigneeName: m.sender, priority: 'high', xpReward: 15 });
    this.patch('chat_messages', m.id, { convertedTo: { type: 'task', title: title.slice(0, 30) } });
  };

  // --- outcomes --------------------------------------------------------------
  addOutcome = (d: Omit<BusinessOutcome, 'id' | 'recordedAt'>) => {
    const o: BusinessOutcome = { ...d, id: uuid(), recordedAt: this.iso() };
    this.put('business_outcomes', o);
    this.award('outcome_recorded', 15,
      `توثيق نتائج فيديو: ${o.ordersAttributed} طلب (${o.revenueAttributed.toLocaleString()} ج.م)`, `outcome_recorded:${o.id}`);
    const script = this.state.scripts.find((s) => s.id === o.scriptId);
    if (script) {
      if (script.status !== 'published') this.patch('scripts', script.id, { status: 'published' });
      this.advanceIdea(script.ideaId, 'published');
    }
  };
  updateOutcome = (o: BusinessOutcome) => this.put('business_outcomes', o);
  deleteOutcome = (id: string) => this.remove('business_outcomes', id);
  resetOutcomes = () => this.state.business_outcomes.forEach((o) => this.remove('business_outcomes', o.id));

  // --- backup ----------------------------------------------------------------
  exportBackup = () => ({
    version: 3, brand: 'FALCON HQ', exportedAt: this.iso(),
    tables: Object.fromEntries(TABLES.map((t) => [t, (this.state[t] as any[]).map((m) => (toRow[t] as any)(m))])) as Record<TableName, Row[]>,
  });

  /** Adds back what is missing. Never overwrites or deletes anything that exists now. */
  importRows = (tables: Partial<Record<TableName, Row[]>>): number => {
    let added = 0;
    for (const t of TABLES) {
      const have = new Set((this.state[t] as any[]).map((m) => m.id));
      for (const row of Array.isArray(tables[t]) ? tables[t]! : []) {
        if (!row?.id || have.has(row.id)) continue;
        if (t === 'xp_ledger' && row.source_key && this.state.xp_ledger.some((x) => x.sourceKey === row.source_key)) continue;
        const model: any = fromRow[t](row);
        // Links to records that no longer exist anywhere would be refused by the database.
        if (t === 'scripts' && !this.state.ideas.some((i) => i.id === model.ideaId)) model.ideaId = undefined;
        if (t === 'business_outcomes' && !this.state.scripts.some((s) => s.id === model.scriptId)) model.scriptId = undefined;
        if ('updatedAt' in model) model.updatedAt = this.iso();
        this.put(t, model);
        added++;
      }
    }
    return added;
  };
}
