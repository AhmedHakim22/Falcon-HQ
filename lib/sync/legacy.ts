import type { Row, TableName } from './mappers';
import type { KeyValue } from './outbox';

/**
 * The previous version left some records only on the device: sales results the
 * partner never saw, XP that the server rejected, ideas saved while offline.
 * Collect them once so they can be sent, and drop the old unprotected copies.
 */
const OLD = {
  ideas: 'falcon_ideas_v5', scripts: 'falcon_scripts_v5', outcomes: 'falcon_outcomes_v5', xp: 'falcon_xp_events_v5',
  tasks: 'falcon_tasks_v1', chat: 'falcon_chat_thoughts_v1', streak: 'falcon_streak_v5', perf: 'falcon_performance_v1',
  user: 'falcon_active_user_v1',
};
const DEMO = /^(\d)\1{7}-\1{4}-4\1{3}-a\1{3}-\1{12}$|^(a{8}-a{4}-4a{3}-a{4}-a{12})$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function readLegacy(kv: KeyValue, newId: () => string): Partial<Record<TableName, Row[]>> {
  const list = (key: string): any[] => {
    try {
      const v = JSON.parse(kv.getItem(key) || '[]');
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  };
  const real = (x: any) => UUID.test(x?.id) && !DEMO.test(x.id);
  return {
    ideas: list(OLD.ideas).filter(real).map((i) => ({
      id: i.id, title: i.title, category: i.category, status: i.status, source_url: i.sourceUrl, notes: i.notes,
      creator_name: i.creatorName, assignee_name: i.assigneeName, goal_fit_score: i.goalFitScore,
      customer_value_score: i.customerValueScore, reach_score: i.reachScore, ease_score: i.easeScore,
      total_priority_score: i.totalPriorityScore, is_deleted: !!i.isDeleted, deleted_at: i.deletedAt,
      created_at: i.createdAt, updated_at: i.updatedAt,
    })),
    scripts: list(OLD.scripts).filter(real).map((s) => ({
      id: s.id, idea_id: s.ideaId, title: s.title, framework: s.framework, open_loops_level: s.openLoopsLevel,
      content_json: s.sections, open_loops_json: s.openLoops, status: s.status, author_name: s.authorName,
      reviewer_name: s.reviewerName, estimated_duration_seconds: s.estimatedDurationSeconds, word_count: s.wordCount,
      is_deleted: !!s.isDeleted, deleted_at: s.deletedAt, created_at: s.createdAt, updated_at: s.updatedAt,
    })),
    business_outcomes: list(OLD.outcomes).filter(real).map((o) => ({
      id: o.id, script_id: UUID.test(o.scriptId) ? o.scriptId : null, idea_title: o.ideaTitle, published_url: o.publishedUrl,
      orders_attributed: o.ordersAttributed, revenue_attributed: o.revenueAttributed, inquiries_count: o.inquiriesCount,
      confidence_level: o.confidenceLevel, key_learning: o.keyLearning, is_winning_pattern: o.isWinningPattern, recorded_at: o.recordedAt,
    })),
    xp_ledger: list(OLD.xp).filter((x) => x?.id && x.xpAmount).map((x) => ({
      id: newId(), event_type: x.eventType, xp_amount: x.xpAmount, description: x.description,
      source_key: `legacy:${x.id}`, created_at: x.createdAt,
    })),
  };
}

export function clearLegacy(kv: KeyValue) {
  Object.values(OLD).forEach((k) => kv.removeItem(k));
}
