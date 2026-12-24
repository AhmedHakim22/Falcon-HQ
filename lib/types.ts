export type IdeaCategory = 'content' | 'marketing' | 'product' | 'sales' | 'bizdev';

export type IdeaType = 'content' | 'product' | 'problem';

export function resolveIdeaType(idea?: { category?: string; ideaType?: string } | null): IdeaType {
  if (!idea) return 'content';
  if (idea.ideaType === 'product' || idea.category === 'product') return 'product';
  if (idea.ideaType === 'problem' || idea.category === 'problem' || idea.category === 'bizdev') return 'problem';
  return 'content';
}

export function resolveDbCategory(idea?: { category?: string; ideaType?: string } | null): IdeaCategory {
  if (!idea) return 'content';
  if (idea.ideaType === 'product' || idea.category === 'product') return 'product';
  if (idea.ideaType === 'problem' || idea.category === 'problem' || idea.category === 'bizdev') return 'bizdev';
  if (idea.category === 'sales') return 'sales';
  if (idea.category === 'marketing') return 'marketing';
  return 'content';
}

export type IdeaStatus = 
  | 'inbox' 
  | 'evaluating' 
  | 'scripting' 
  | 'action_plan' 
  | 'ready_to_film' 
  | 'filmed' 
  | 'published' 
  | 'archived';

export type ScriptFramework = 'AIDA' | 'PASTOR' | 'StoryArc' | 'THEDOC' | 'Freeform';

export type OpenLoopsLevel = 'off' | 'light' | 'full';

export type ScriptStatus = 'draft' | 'writing' | 'review_ready' | 'ready_to_film' | 'published';

export type AttributionConfidence = 'high' | 'medium' | 'low';

export interface Idea {
  id: string;
  title: string;
  category: IdeaCategory;
  ideaType?: IdeaType; // 'content' (محتوى) | 'product' (منتج) | 'problem' (حل مشكلة)
  status: IdeaStatus;
  sourceUrl?: string;
  notes?: string;
  creatorName: string;
  assigneeName?: string;
  voicePath?: string; // object name inside the private voice-notes bucket
  voiceDuration?: number;
  plannedPublishDate?: string; // YYYY-MM-DD
  
  // Priority Ratings (1-5)
  goalFitScore?: number;
  customerValueScore?: number;
  reachScore?: number;
  easeScore?: number;
  totalPriorityScore?: number | null; // NULL if unrated
  
  isDeleted?: boolean;
  deletedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FrameworkSection {
  id: string;
  key: string;
  label: string;
  prompt: string;
  content: string;
}

export interface OpenLoopItem {
  id: string;
  loopHook: string;
  loopPayoff: string;
}

export interface Script {
  id: string;
  ideaId?: string;
  title: string;
  framework: ScriptFramework;
  openLoopsLevel: OpenLoopsLevel;
  sections: FrameworkSection[];
  openLoops: OpenLoopItem[];
  status: ScriptStatus;
  authorName: string;
  reviewerName?: string;
  estimatedDurationSeconds: number;
  wordCount: number;
  isDeleted?: boolean;
  deletedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BusinessOutcome {
  id: string;
  scriptId?: string;
  ideaTitle: string;
  publishedUrl?: string;
  ordersAttributed: number;
  revenueAttributed: number;
  inquiriesCount: number;
  confidenceLevel: AttributionConfidence;
  keyLearning: string;
  isWinningPattern: boolean;
  recordedAt: string;
}

export interface XpEvent {
  id: string;
  eventType: 
    | 'idea_created' 
    | 'idea_rated' 
    | 'script_completed' 
    | 'script_approved' 
    | 'video_filmed' 
    | 'video_published' 
    | 'outcome_recorded'
    | 'task_completed'
    | 'manual_adjustment';
  xpAmount: number;
  description: string;
  sourceKey?: string; // unique per real achievement, so it is paid once
  memberName?: string;
  createdAt: string;
}

export interface TeamQuest {
  id: string;
  title: string;
  targetCount: number;
  currentCount: number;
  rewardXp: number;
  unit: string;
}

// -----------------------------------------------------------------------------
// OPERATIONAL TASKS & KANBAN (Points 3, 11, 14)
// -----------------------------------------------------------------------------
export type TaskCategory = 'daily_recurring' | 'project';
export type TaskStatus = 'todo' | 'in_progress' | 'done';

export interface OperationalTask {
  id: string;
  title: string;
  category: TaskCategory;
  status: TaskStatus;
  assigneeName: 'أحمد' | 'معاذ' | 'كلاهما';
  priority: 'high' | 'medium' | 'low';
  xpReward: number;
  notes?: string;
  targetWeek?: string; // Week start date key e.g. "2026-10-17"
  scheduledDate?: string; // Specific date YYYY-MM-DD
  scheduledDay?: string; // e.g. "السبت", "الأحد", etc.
  isRolledOver?: boolean; // Automatically rolled over from past unfinished week
  originalWeek?: string; // The week in which the task was initially scheduled
  isDelayed?: boolean; // Finished after scheduled week
  isDeleted?: boolean;
  deletedAt?: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

// -----------------------------------------------------------------------------
// CHAT SCRATCHPAD & VOICE MEMOS (Points 9, 10 - Chat Style)
// -----------------------------------------------------------------------------
export interface ChatThought {
  id: string;
  sender: 'أحمد' | 'معاذ';
  text?: string;
  voicePath?: string;
  voiceDuration?: number;
  convertedTo?: {
    type: 'idea' | 'task' | 'script';
    title: string;
  };
  createdAt: string;
  updatedAt: string;
}

// -----------------------------------------------------------------------------
// PERFORMANCE & BONUS TARGETS (Point 11)
// -----------------------------------------------------------------------------
export interface PerformanceConfig {
  weeklyTargetXp: number;
  egpPer10Xp: number;
  lastResetDate?: string;
  streakOverride?: number; // undefined = computed from real activity
}

export type MemberName = 'أحمد' | 'معاذ';

export interface VoiceClip {
  blob: Blob;
  duration: number;
}
