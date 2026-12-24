import {
  BusinessOutcome, ChatThought, Idea, OperationalTask, PerformanceConfig, Script, XpEvent, resolveDbCategory, resolveIdeaType,
} from '../types';

export const TABLES = [
  'ideas', 'scripts', 'tasks', 'chat_messages', 'business_outcomes', 'xp_ledger', 'team_settings',
] as const;
export type TableName = (typeof TABLES)[number];
export type Row = Record<string, any> & { id: string };

export interface Models {
  ideas: Idea;
  scripts: Script;
  tasks: OperationalTask;
  chat_messages: ChatThought;
  business_outcomes: BusinessOutcome;
  xp_ledger: XpEvent;
  team_settings: PerformanceConfig & { id: string; updatedAt: string };
}

const opt = <T,>(v: T | null | undefined): T | undefined => (v === null || v === undefined ? undefined : v);
const nul = <T,>(v: T | undefined | '' | null): T | null => (v === undefined || v === '' || v === null ? null : v);

export const SETTINGS_ID = 'main';
export const DEFAULT_SETTINGS: Models['team_settings'] = {
  id: SETTINGS_ID, weeklyTargetXp: 120, egpPer10Xp: 20, updatedAt: '1970-01-01T00:00:00.000Z',
};

export const toRow: { [T in TableName]: (m: Models[T]) => Row } = {
  ideas: (i) => ({
    id: i.id, title: i.title, category: resolveDbCategory(i), status: i.status,
    source_url: nul(i.sourceUrl), notes: nul(i.notes), creator_name: i.creatorName, assignee_name: nul(i.assigneeName),
    goal_fit_score: nul(i.goalFitScore), customer_value_score: nul(i.customerValueScore),
    reach_score: nul(i.reachScore), ease_score: nul(i.easeScore), total_priority_score: nul(i.totalPriorityScore),
    voice_note_path: nul(i.voicePath), voice_note_duration: nul(i.voiceDuration),
    planned_publish_date: nul(i.plannedPublishDate),
    is_deleted: !!i.isDeleted, deleted_at: nul(i.deletedAt), created_at: i.createdAt, updated_at: i.updatedAt,
  }),
  scripts: (s) => ({
    id: s.id, idea_id: nul(s.ideaId), title: s.title, framework: s.framework, open_loops_level: s.openLoopsLevel,
    content_json: s.sections, open_loops_json: s.openLoops, status: s.status, author_name: s.authorName,
    reviewer_name: nul(s.reviewerName), estimated_duration_seconds: s.estimatedDurationSeconds, word_count: s.wordCount,
    is_deleted: !!s.isDeleted, deleted_at: nul(s.deletedAt), created_at: s.createdAt, updated_at: s.updatedAt,
  }),
  tasks: (t) => ({
    id: t.id, title: t.title, category: t.category, status: t.status, assignee_name: t.assigneeName, priority: t.priority,
    xp_reward: t.xpReward, notes: nul(t.notes), target_week: nul(t.targetWeek), scheduled_date: nul(t.scheduledDate),
    scheduled_day: nul(t.scheduledDay), is_delayed: !!t.isDelayed, completed_at: nul(t.completedAt),
    is_deleted: !!t.isDeleted, deleted_at: nul(t.deletedAt), created_at: t.createdAt, updated_at: t.updatedAt,
  }),
  chat_messages: (c) => ({
    id: c.id, sender: c.sender, body: nul(c.text), voice_path: nul(c.voicePath), voice_duration: nul(c.voiceDuration),
    converted_to: c.convertedTo ?? null, created_at: c.createdAt, updated_at: c.updatedAt,
  }),
  business_outcomes: (o) => ({
    id: o.id, script_id: nul(o.scriptId), idea_title: o.ideaTitle, published_url: nul(o.publishedUrl),
    orders_attributed: o.ordersAttributed, revenue_attributed: o.revenueAttributed, inquiries_count: o.inquiriesCount,
    confidence_level: o.confidenceLevel, key_learning: o.keyLearning, is_winning_pattern: o.isWinningPattern,
    recorded_at: o.recordedAt,
  }),
  xp_ledger: (x) => ({
    id: x.id, event_type: x.eventType, xp_amount: x.xpAmount, description: x.description,
    source_key: nul(x.sourceKey), member_name: nul(x.memberName), created_at: x.createdAt,
  }),
  team_settings: (s) => ({
    id: SETTINGS_ID, weekly_target_xp: s.weeklyTargetXp, egp_per_10_xp: s.egpPer10Xp,
    last_reset_at: nul(s.lastResetDate), streak_override: nul(s.streakOverride), updated_at: s.updatedAt,
  }),
};

export const fromRow: { [T in TableName]: (r: Row) => Models[T] } = {
  ideas: (r) => ({
    id: r.id, title: r.title, category: r.category, ideaType: resolveIdeaType({ category: r.category }), status: r.status,
    sourceUrl: r.source_url || '', notes: r.notes || '', creatorName: r.creator_name || 'أحمد', assigneeName: opt(r.assignee_name),
    goalFitScore: opt(r.goal_fit_score), customerValueScore: opt(r.customer_value_score),
    reachScore: opt(r.reach_score), easeScore: opt(r.ease_score),
    totalPriorityScore: r.total_priority_score === null || r.total_priority_score === undefined ? null : Number(r.total_priority_score),
    voicePath: opt(r.voice_note_path), voiceDuration: opt(r.voice_note_duration), plannedPublishDate: opt(r.planned_publish_date),
    isDeleted: !!r.is_deleted, deletedAt: opt(r.deleted_at), createdAt: r.created_at, updatedAt: r.updated_at,
  }),
  scripts: (r) => ({
    id: r.id, ideaId: opt(r.idea_id), title: r.title, framework: r.framework, openLoopsLevel: r.open_loops_level || 'off',
    sections: Array.isArray(r.content_json) ? r.content_json : [], openLoops: Array.isArray(r.open_loops_json) ? r.open_loops_json : [],
    status: r.status, authorName: r.author_name || 'أحمد', reviewerName: opt(r.reviewer_name),
    estimatedDurationSeconds: r.estimated_duration_seconds || 0, wordCount: r.word_count || 0,
    isDeleted: !!r.is_deleted, deletedAt: opt(r.deleted_at), createdAt: r.created_at, updatedAt: r.updated_at,
  }),
  tasks: (r) => ({
    id: r.id, title: r.title, category: r.category, status: r.status, assigneeName: r.assignee_name, priority: r.priority,
    xpReward: r.xp_reward, notes: opt(r.notes), targetWeek: opt(r.target_week), scheduledDate: opt(r.scheduled_date),
    scheduledDay: opt(r.scheduled_day), isDelayed: !!r.is_delayed, completedAt: opt(r.completed_at),
    isDeleted: !!r.is_deleted, deletedAt: opt(r.deleted_at), createdAt: r.created_at, updatedAt: r.updated_at,
  }),
  chat_messages: (r) => ({
    id: r.id, sender: r.sender, text: opt(r.body), voicePath: opt(r.voice_path), voiceDuration: opt(r.voice_duration),
    convertedTo: opt(r.converted_to), createdAt: r.created_at, updatedAt: r.updated_at,
  }),
  business_outcomes: (r) => ({
    id: r.id, scriptId: opt(r.script_id), ideaTitle: r.idea_title || '', publishedUrl: r.published_url || '',
    ordersAttributed: r.orders_attributed || 0, revenueAttributed: Number(r.revenue_attributed) || 0,
    inquiriesCount: r.inquiries_count || 0, confidenceLevel: r.confidence_level || 'medium',
    keyLearning: r.key_learning || '', isWinningPattern: !!r.is_winning_pattern, recordedAt: r.recorded_at,
  }),
  xp_ledger: (r) => ({
    id: r.id, eventType: r.event_type, xpAmount: r.xp_amount, description: r.description || '',
    sourceKey: opt(r.source_key), memberName: opt(r.member_name), createdAt: r.created_at,
  }),
  team_settings: (r) => ({
    id: SETTINGS_ID, weeklyTargetXp: r.weekly_target_xp, egpPer10Xp: Number(r.egp_per_10_xp),
    lastResetDate: opt(r.last_reset_at), streakOverride: opt(r.streak_override), updatedAt: r.updated_at,
  }),
};
