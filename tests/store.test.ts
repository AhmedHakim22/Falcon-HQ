import { beforeEach, describe, expect, it } from 'vitest';
import { FalconStore } from '../lib/sync/store';
import { readLegacy } from '../lib/sync/legacy';
import type { MemberName, VoiceClip } from '../lib/types';
import { FakeServer, MemoryBlobs, MemoryKV } from './fakes';

let server: FakeServer; let clock: number;
const now = () => new Date((clock += 1));
const device = (who: MemberName = 'أحمد', kv = new MemoryKV(), blobs = new MemoryBlobs()) =>
  ({ kv, blobs, store: new FalconStore(server, kv, blobs, who, now) });
const clip: VoiceClip = { blob: new Blob(['aaa'], { type: 'audio/mp4' }), duration: 4 };
const at = (iso: string) => { clock = new Date(iso).getTime(); };

beforeEach(() => { server = new FakeServer(); at('2026-12-24T10:00:00'); });

describe('nothing is lost', () => {
  it('an idea saved offline survives refreshes and a restart, then syncs', async () => {
    const a = device(); await a.store.refresh();
    server.online = false;
    const idea = await a.store.addIdea({ title: 'offline' }); await a.store.flush();
    expect(a.store.getState().sync.state).toBe('offline');
    a.store.stop();
    const b = device('أحمد', a.kv, a.blobs); // app reopened
    expect(b.store.getState().ideas[0].title).toBe('offline');
    server.online = true;
    await b.store.refresh();
    expect(b.store.getState().ideas.map((i) => i.id)).toEqual([idea.id]);
    await b.store.flush();
    expect(server.rows('ideas')).toHaveLength(1);
    expect(b.store.getState().sync).toMatchObject({ state: 'saved', pending: 0 });
  });

  it('typing during a slow refresh is not reverted', async () => {
    const { store } = device(); const idea = await store.addIdea({ title: 'x' });
    const id = store.openScriptForIdea(idea.id)!; await store.flush();
    const s = store.getState().scripts[0];
    server.beforeReturn = async () => { store.saveScript({ ...s, title: 'typed' }); await store.flush(); };
    await store.refresh(['scripts']);
    expect(store.getState().scripts.find((x) => x.id === id)!.title).toBe('typed');
  });

  it('an edit made while the previous one is being sent is also sent', async () => {
    const { store } = device(); const idea = await store.addIdea({ title: 'v1' }); await store.flush();
    const send = server.send.bind(server); let once = true;
    server.send = async (op) => { if (once) { once = false; await store.updateIdea({ ...idea, title: 'v3' }); } return send(op); };
    await store.updateIdea({ ...idea, title: 'v2' }); await store.flush();
    expect(server.rows('ideas')[0].title).toBe('v3');
  });

  it('a rejected write is reported, does not block others, and can be retried', async () => {
    const { store } = device(); server.reject = (op) => (op.row?.title === 'bad' ? 'nope' : undefined);
    await store.addIdea({ title: 'bad' }); await store.addIdea({ title: 'good' }); await store.flush();
    expect(server.rows('ideas').map((r) => r.title)).toEqual(['good']);
    expect(store.getState().sync).toMatchObject({ state: 'error', failed: [{ label: 'bad', error: 'nope' }] });
    server.reject = undefined; store.retryFailed(); await store.flush();
    expect(server.rows('ideas')).toHaveLength(2);
  });

  it('a full device is reported instead of silently dropping work', async () => {
    const { store, kv } = device(); kv.full = true; await store.addIdea({ title: 'x' });
    expect(store.getState().sync).toMatchObject({ state: 'error', storageFull: true });
  });

  it('voice notes on ideas reach the partner; replacing one removes the old file', async () => {
    const a = device(); const idea = await a.store.addIdea({ title: 'v' }, clip); await a.store.flush();
    const m = device('معاذ'); await m.store.refresh();
    const got = m.store.getState().ideas[0];
    expect(got).toMatchObject({ voiceDuration: 4 }); expect(got.voicePath).toMatch(/^ideas\/.+\.m4a$/);
    expect(server.voice.has(got.voicePath!)).toBe(true); expect(a.blobs.data.size).toBe(0);
    await a.store.updateIdea({ ...a.store.getState().ideas[0], id: idea.id }, clip); await a.store.flush();
    expect(server.voice.size).toBe(1); expect(server.voice.has(got.voicePath!)).toBe(false);
  });

  it('deleted items show in the partner trash, restore works, purge is final', async () => {
    const a = device(); const i = await a.store.addIdea({ title: 'x' }); a.store.deleteIdea(i.id); await a.store.flush();
    const m = device('معاذ'); await m.store.refresh();
    expect(m.store.getState().ideas[0].isDeleted).toBe(true);
    m.store.restoreIdea(i.id); m.store.deleteIdea(i.id); m.store.emptyTrash(); await m.store.flush(); await a.store.refresh();
    expect(a.store.getState().ideas).toHaveLength(0);
  });

  it('two people chatting at the same moment both keep their messages', async () => {
    const a = device(); const m = device('معاذ');
    await a.store.addChat({ text: '1' }); await m.store.addChat({ text: '2', voice: clip });
    await Promise.all([a.store.flush(), m.store.flush()]); await a.store.refresh();
    expect(a.store.getState().chat_messages.map((c) => c.text)).toEqual(['1', '2']);
  });

  it('a recording shared by a message and an idea outlives either one', async () => {
    const { store } = device(); await store.addChat({ voice: clip }); await store.chatToIdea(store.getState().chat_messages[0]);
    await store.flush(); store.deleteChat(store.getState().chat_messages[0].id); await store.flush();
    expect(server.voice.size).toBe(1);
    const i = store.getState().ideas[0]; store.deleteIdea(i.id); store.purgeIdea(i.id); await store.flush();
    expect(server.voice.size).toBe(0);
  });

  it('restores a backup without touching current data', async () => {
    const a = device(); const i = await a.store.addIdea({ title: 'old' }); a.store.openScriptForIdea(i.id);
    const backup = JSON.parse(JSON.stringify(a.store.exportBackup()));
    await a.store.updateIdea({ ...i, title: 'newer' }); a.store.purgeScript(a.store.getState().scripts[0].id);
    expect(a.store.importRows(backup.tables)).toBe(1);
    expect(a.store.getState().ideas[0].title).toBe('newer'); expect(a.store.getState().scripts).toHaveLength(1);
  });

  it('rescues records the old version kept on one device only', async () => {
    const { store, kv } = device(); await store.refresh();
    kv.setItem('falcon_outcomes_v5', JSON.stringify([{ id: '5f0c3a52-7d8e-4b1a-9c2d-1e2f3a4b5c6d', scriptId: 'custom', ideaTitle: 'v', ordersAttributed: 3, revenueAttributed: 900, recordedAt: '2026-11-01' }]));
    kv.setItem('falcon_xp_events_v5', JSON.stringify([{ id: 'xp_1', eventType: 'idea_created', xpAmount: 5, description: 'd', createdAt: '2026-11-01' }]));
    kv.setItem('falcon_ideas_v5', JSON.stringify([{ id: '11111111-1111-4111-a111-111111111111', title: 'demo' }]));
    expect(store.importRows(readLegacy(kv, () => crypto.randomUUID()))).toBe(2);
    expect(store.importRows(readLegacy(kv, () => crypto.randomUUID()))).toBe(0);
    await store.flush(); expect(server.rows('business_outcomes')[0].script_id).toBeNull();
  });
});

describe('scripts and pipeline', () => {
  it('reopening an idea never creates a second script; new idea stays visible', async () => {
    const { store } = device(); const i = await store.addIdea({ title: 'x' });
    const first = store.openScriptForIdea(i.id); expect(store.openScriptForIdea(i.id)).toBe(first);
    expect(store.getState().scripts).toHaveLength(1);
    expect(store.getState().ideas).toMatchObject([{ id: i.id, status: 'scripting' }]);
  });
  it('approving then recording a result moves the idea forward, never back', async () => {
    const { store } = device(); const i = await store.addIdea({ title: 'x' }); const id = store.openScriptForIdea(i.id)!;
    store.setScriptStatus(id, 'ready_to_film'); expect(store.getState().ideas[0].status).toBe('ready_to_film');
    store.addOutcome({ scriptId: id, ideaTitle: 'x', ordersAttributed: 1, revenueAttributed: 1, inquiriesCount: 0, confidenceLevel: 'high', keyLearning: '', isWinningPattern: true });
    expect(store.getState().ideas[0].status).toBe('published');
    store.setScriptStatus(id, 'ready_to_film'); expect(store.getState().ideas[0].status).toBe('published');
  });
});

describe('points', () => {
  const xp = (s: FalconStore) => s.getState().xp_ledger.reduce((a, x) => a + x.xpAmount, 0);
  const task = { title: 't', status: 'todo', assigneeName: 'معاذ', priority: 'high', xpReward: 20 } as const;
  it('toggling a task cannot farm points; a new day pays again', () => {
    const { store } = device(); store.addTask({ ...task, category: 'daily_recurring' }); const id = store.getState().tasks[0].id;
    for (let i = 0; i < 5; i++) { store.setTaskStatus(id, 'done'); store.setTaskStatus(id, 'todo'); }
    expect(xp(store)).toBe(0); store.setTaskStatus(id, 'done'); store.setTaskStatus(id, 'done'); expect(xp(store)).toBe(20);
    expect(store.getState().xp_ledger[0].memberName).toBe('معاذ');
    at('2026-12-25T10:00:00'); store.setTaskStatus(id, 'done'); expect(xp(store)).toBe(40);
  });
  it('late project task earns half', () => {
    const { store } = device(); store.addTask({ ...task, category: 'project' });
    at('2027-01-05T10:00:00'); store.setTaskStatus(store.getState().tasks[0].id, 'done'); expect(xp(store)).toBe(10);
  });
  it('points reach the server and are paid once across devices', async () => {
    const a = device(); a.store.addTask({ ...task, category: 'project' }); await a.store.flush();
    const m = device('معاذ'); await m.store.refresh(); const id = m.store.getState().tasks[0].id;
    a.store.setTaskStatus(id, 'done'); m.store.setTaskStatus(id, 'done'); await a.store.flush(); await m.store.flush();
    expect(server.rows('xp_ledger')).toHaveLength(1); expect(xp(m.store)).toBe(20);
  });
});
