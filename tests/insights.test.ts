import { describe, expect, it } from 'vitest';
import { FRAMEWORKS, getInitialSectionsForFramework, moveToFramework } from '../lib/frameworks';
import { learn, nextIdeas, streak, weekPoints, weeklyQuests, weeklyRevenue } from '../lib/insights';
import { todayView } from '../lib/taskWeekUtils';
import type { ScriptFramework } from '../lib/types';

const now = new Date('2026-12-24T12:00:00'); // Thursday; week began Saturday 19 Dec
const ev = (createdAt: string, xpAmount = 10, x: any = {}) => ({ id: createdAt, eventType: 'task_completed', description: '', createdAt, xpAmount, ...x }) as any;
const out = (scriptId: string, revenueAttributed: number, recordedAt = '2026-12-20T12:00:00') => ({ id: Math.random() + '', scriptId, revenueAttributed, ordersAttributed: 1, recordedAt }) as any;

describe('real numbers', () => {
  it('bonus counts this week only, and a manual reset inside it', () => {
    const e = [ev('2026-12-10T12:00:00', 100), ev('2026-12-15T12:00:00', 40), ev('2026-12-19T00:30:00', 5, { memberName: 'أحمد' }), ev('2026-12-23T12:00:00', 7, { memberName: 'معاذ' })];
    expect(weekPoints(e, undefined, now)).toEqual({ current: 12, previous: 40, byMember: { أحمد: 5, معاذ: 7 } });
    expect(weekPoints(e, '2026-12-22T00:00:00', now).current).toBe(7);
  });
  it('streak tolerates one quiet day, not two', () => {
    const d = (n: number) => ev(`2026-12-${n}T12:00:00`);
    expect(streak([], now)).toBe(0);
    expect(streak([d(24), d(23), d(21), d(18)], now)).toBe(3);
    expect(streak([d(23), d(22)], now)).toBe(2);
    expect(streak([d(20)], now)).toBe(0);
  });
  it('weekly revenue and quests', () => {
    expect(weeklyRevenue([out('a', 5), out('a', 3, '2026-12-19T00:00:00'), out('a', 9, '2026-12-18T23:00:00'), out('a', 1, '2025-01-01')], 3, now)).toEqual([0, 9, 8]);
    expect(weeklyQuests([ev('2026-12-20T12:00:00', 25, { eventType: 'script_approved' }), ev('2026-12-01T12:00:00', 25, { eventType: 'script_approved' })], now)[0].currentCount).toBe(1);
  });
  it('daily routine resets the next day; project tasks stay done', () => {
    const t = { category: 'daily_recurring', status: 'done', completedAt: '2026-12-23T23:00:00' };
    expect(todayView(t, now).status).toBe('todo');
    expect(todayView({ ...t, completedAt: '2026-12-24T00:10:00' }, now).status).toBe('done');
    expect(todayView({ ...t, category: 'project' }, now).status).toBe('done');
  });
});

describe('learning', () => {
  const scripts = [{ id: 's1', ideaId: 'i1', framework: 'AIDA', sections: [{ content: 'hook' }] }, { id: 's2', ideaId: 'i2', framework: 'PASTOR', sections: [{ content: '' }] }] as any;
  const idea = (id: string, category: string, score: number | null = 80) => ({ id, category, status: 'inbox', totalPriorityScore: score }) as any;
  const ideas = [idea('i1', 'product'), idea('i2', 'content'), idea('i3', 'content', null)];
  it('does not call a winner from too few videos', () => {
    expect(learn([out('s1', 900), out('s2', 10)], scripts, ideas).bestFramework).toBeUndefined();
    expect(nextIdeas(ideas, [out('s1', 900)], scripts).map((x) => x.score)).toEqual([80, 80]);
  });
  it('ranks by real sales once there is enough data', () => {
    const o = [...Array(3)].flatMap(() => [out('s1', 900), out('s2', 100)]);
    const l = learn(o, scripts, ideas);
    expect(l.bestFramework).toMatchObject({ key: 'AIDA', videos: 3, perVideo: 900 });
    expect(l.hooks[0].hook).toBe('hook');
    expect(nextIdeas(ideas, o, scripts).map((x) => [x.idea.id, x.score])).toEqual([['i1', 92], ['i2', 68]]);
  });
});

it('changing framework keeps every word', () => {
  const all = Object.keys(FRAMEWORKS) as ScriptFramework[];
  for (const a of all) for (const b of all) {
    const from = getInitialSectionsForFramework(a).map((s, i) => ({ ...s, content: `w${i}` }));
    const words = moveToFramework(from, b).map((s) => s.content).join(' ').split(/\s+/).filter(Boolean).sort();
    expect(words, `${a}->${b}`).toEqual(from.map((s) => s.content).sort());
  }
});
