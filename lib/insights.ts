import { formatLocalDate, getWeekSaturday } from './taskWeekUtils';
import { BusinessOutcome, Idea, IdeaType, Script, TeamQuest, XpEvent, resolveIdeaType } from './types';

const DAY = 86_400_000;
const time = (iso?: string) => (iso ? new Date(iso).getTime() : 0);

/** Points of the current week (Saturday start), or since a manual reset inside it. */
export function weekPoints(events: XpEvent[], lastReset: string | undefined, now = new Date()) {
  const start = getWeekSaturday(now);
  const from = Math.max(start.getTime(), time(lastReset));
  const prev = new Date(start);
  prev.setDate(prev.getDate() - 7);
  const inRange = (a: number, b: number) => events.filter((e) => time(e.createdAt) >= a && time(e.createdAt) < b);
  const sum = (list: XpEvent[]) => list.reduce((n, e) => n + e.xpAmount, 0);
  const current = inRange(from, Infinity);
  const byMember: Record<string, number> = {};
  for (const e of current) if (e.memberName) byMember[e.memberName] = (byMember[e.memberName] ?? 0) + e.xpAmount;
  return { current: sum(current), previous: sum(inRange(prev.getTime(), start.getTime())), byMember };
}

/** Active days in a row. One quiet day in between does not break it. */
export function streak(events: XpEvent[], now = new Date()): number {
  const days = new Set(events.filter((e) => e.eventType !== 'manual_adjustment' && e.xpAmount > 0).map((e) => formatLocalDate(new Date(e.createdAt))));
  const cursor = new Date(now);
  cursor.setHours(12, 0, 0, 0);
  let count = 0;
  let quiet = days.has(formatLocalDate(cursor)) ? 0 : -1; // today is not over yet
  while (quiet < 2) {
    if (days.has(formatLocalDate(cursor))) { count++; quiet = 0; } else quiet++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return count;
}

export function weeklyRevenue(outcomes: BusinessOutcome[], weeks = 7, now = new Date()): number[] {
  const start = getWeekSaturday(now).getTime();
  const out = Array<number>(weeks).fill(0);
  for (const o of outcomes) {
    const back = Math.max(0, Math.ceil((start - time(o.recordedAt)) / (7 * DAY)));
    if (back < weeks) out[weeks - 1 - back] += o.revenueAttributed;
  }
  return out;
}

export function weeklyQuests(events: XpEvent[], now = new Date()): TeamQuest[] {
  const start = getWeekSaturday(now).getTime();
  const count = (type: XpEvent['eventType']) => events.filter((e) => e.eventType === type && time(e.createdAt) >= start).length;
  return [
    { id: 'approve', title: 'اعتماد 3 سكريبتات للتصوير', targetCount: 3, currentCount: count('script_approved'), rewardXp: 0, unit: 'سكريبتات' },
    { id: 'publish', title: 'نشر فيديوهين', targetCount: 2, currentCount: count('video_published'), rewardXp: 0, unit: 'فيديوهات' },
  ];
}

export interface GroupResult { key: string; videos: number; orders: number; revenue: number; perVideo: number }

function group(outcomes: BusinessOutcome[], keyOf: (o: BusinessOutcome) => string | undefined): GroupResult[] {
  const map = new Map<string, GroupResult>();
  for (const o of outcomes) {
    const key = keyOf(o);
    if (!key) continue;
    const g = map.get(key) ?? { key, videos: 0, orders: 0, revenue: 0, perVideo: 0 };
    g.videos++; g.orders += o.ordersAttributed; g.revenue += o.revenueAttributed;
    g.perVideo = g.revenue / g.videos;
    map.set(key, g);
  }
  return [...map.values()].sort((a, b) => b.perVideo - a.perVideo);
}

export const MIN_VIDEOS = 3; // below this a difference is luck, not a lesson

export function learn(outcomes: BusinessOutcome[], scripts: Script[], ideas: Idea[]) {
  const script = new Map(scripts.map((s) => [s.id, s]));
  const idea = new Map(ideas.map((i) => [i.id, i]));
  const byFramework = group(outcomes, (o) => script.get(o.scriptId ?? '')?.framework);
  const byType = group(outcomes, (o) => {
    const i = idea.get(script.get(o.scriptId ?? '')?.ideaId ?? '');
    return i && resolveIdeaType(i);
  });
  const hooks = [...outcomes]
    .sort((a, b) => b.revenueAttributed - a.revenueAttributed)
    .map((o) => ({ outcome: o, hook: script.get(o.scriptId ?? '')?.sections[0]?.content?.trim() ?? '' }))
    .filter((h) => h.hook && h.outcome.ordersAttributed > 0)
    .slice(0, 3);
  const enough = (g: GroupResult[]) => g.filter((x) => x.videos >= MIN_VIDEOS);
  return { byFramework, byType, hooks, bestFramework: enough(byFramework).length > 1 ? enough(byFramework)[0] : undefined };
}

/**
 * What to work on next: the team's own rating, nudged by at most 15% either way
 * by how that kind of idea has actually sold.
 */
export function nextIdeas(ideas: Idea[], outcomes: BusinessOutcome[], scripts: Script[]): { idea: Idea; score: number }[] {
  const { byType } = learn(outcomes, scripts, ideas);
  const solid = byType.filter((g) => g.videos >= MIN_VIDEOS);
  const avg = solid.reduce((a, g) => a + g.perVideo, 0) / (solid.length || 1);
  const factor = (t: IdeaType) => {
    const g = solid.find((x) => x.key === t);
    return !g || solid.length < 2 || !avg ? 1 : Math.min(1.15, Math.max(0.85, g.perVideo / avg));
  };
  return ideas
    .filter((i) => !i.isDeleted && ['inbox', 'evaluating', 'action_plan'].includes(i.status) && i.totalPriorityScore)
    .map((idea) => ({ idea, score: Math.min(100, Math.round(idea.totalPriorityScore! * factor(resolveIdeaType(idea)))) }))
    .sort((a, b) => b.score - a.score);
}
