import type { ActivityCounts, Goal, GoalActivity, GoalReview, GoalReviewEntry, GoalStatus, Habit, ReviewCheck, Section, Task } from '../types';

// Pure helpers shared by the Goals page, the pickers and the tags.

export const GOAL_STATUS_LABEL: Record<GoalStatus, string> = {
  active: 'Active', paused: 'Paused', achieved: 'Achieved', dropped: 'Dropped',
};

/** Above this many active goals the app warns (it never blocks). */
export const ACTIVE_GOAL_SOFT_LIMIT = 5;

export const GOAL_ICONS = ['🎯', '🤖', '📚', '💪', '🏃', '🧠', '💼', '💰', '🎨', '🎸', '🌍', '🧘', '✍️', '🔬', '🏠', '❤️'];

/** Goals you are working on, or have paused, are the ones items link to and show as tags. */
export const isOpenGoal = (goal: Pick<Goal, 'status'>) => goal.status === 'active' || goal.status === 'paused';

/** A task's goal: its own link, else its section's. */
export function effectiveGoalId(task: Pick<Task, 'goal_id' | 'section_id'>, sectionsById: Map<number, Pick<Section, 'goal_id'>>): number | null {
  if (task.goal_id != null) return task.goal_id;
  return task.section_id != null ? sectionsById.get(task.section_id)?.goal_id ?? null : null;
}

/** The goal a tag should show for an item, or null when none or the goal is closed. */
export function tagGoal(goalId: number | null | undefined, goalsById: Map<number, Goal>): Goal | null {
  const goal = goalId != null ? goalsById.get(goalId) : undefined;
  return goal && isOpenGoal(goal) ? goal : null;
}

export interface LinkedItems<P> {
  sections: Section[];
  habits: Habit[];
  plannings: P[];
  /** Tasks linked directly to the goal. */
  directTasks: Task[];
  /** Tasks that count through a linked section and have no goal of their own. */
  sectionTasks: Task[];
}

export function linkedItems<P extends { goalId?: number | null }>(
  goalId: number,
  all: { tasks: Task[]; sections: Section[]; habits: Habit[]; plannings: P[] },
): LinkedItems<P> {
  const sections = all.sections.filter(s => s.goal_id === goalId);
  const sectionIds = new Set(sections.map(s => s.id));
  return {
    sections,
    habits: all.habits.filter(h => h.goalId === goalId && !h.archivedAt),
    plannings: all.plannings.filter(p => p.goalId === goalId),
    directTasks: all.tasks.filter(t => t.goal_id === goalId),
    sectionTasks: all.tasks.filter(t => t.goal_id == null && t.section_id != null && sectionIds.has(t.section_id)),
  };
}

/** How many items a delete would unlink (tasks counted by their own link only). */
export function directLinkCount(items: LinkedItems<unknown>): number {
  return items.sections.length + items.habits.length + items.plannings.length + items.directTasks.length;
}

/** Open goals first in their custom order, then closed ones newest-year first. */
export function splitGoals(goals: Goal[]): { open: Goal[]; archive: { year: number; goals: Goal[] }[] } {
  const sorted = [...goals].sort((a, b) => a.order - b.order || a.id - b.id);
  const archive = new Map<number, Goal[]>();
  for (const g of sorted.filter(g => !isOpenGoal(g))) archive.set(g.year, [...(archive.get(g.year) ?? []), g]);
  return {
    open: sorted.filter(isOpenGoal),
    archive: [...archive.entries()].sort((a, b) => b[0] - a[0]).map(([year, goals]) => ({ year, goals })),
  };
}

export function milestoneProgress(goal: Pick<Goal, 'milestones'>): { done: number; total: number } {
  return { done: goal.milestones.filter(m => m.completedAt).length, total: goal.milestones.length };
}

export function formatGoalDate(day: string): string {
  return new Date(day + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

// ── Activity (Phase 2) ────────────────────────────────────────────────────────

const DAY_MS = 86400000;
const toDayNumber = (day: string) => Date.parse(day + 'T00:00:00Z') / DAY_MS;
const fromDayNumber = (n: number) => new Date(n * DAY_MS).toISOString().slice(0, 10);

/** Monday of a YYYY-MM-DD day (same rule as the server). */
export function weekOf(day: string): string {
  const n = toDayNumber(day);
  return fromDayNumber(n - ((new Date(n * DAY_MS).getUTCDay() + 6) % 7));
}

/** The Mondays of the `count` weeks ending with the week of `today`, oldest first. */
export function lastWeeks(today: string, count: number): string[] {
  const end = toDayNumber(weekOf(today));
  return Array.from({ length: count }, (_, i) => fromDayNumber(end - (count - 1 - i) * 7));
}

/** "today", "yesterday", "5 days ago", "3 weeks ago", "4 months ago". */
export function relativeDay(day: string, today: string): string {
  const days = Math.round(toDayNumber(today) - toDayNumber(day));
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.floor(days / 7)} weeks ago`;
  return `${Math.floor(days / 30)} months ago`;
}

export function lastActivityText(activity: Pick<GoalActivity, 'lastActivityDay'> | undefined, today: string | undefined): string {
  if (!activity || !today) return '';
  return activity.lastActivityDay ? `Last activity ${relativeDay(activity.lastActivityDay, today)}` : 'No activity yet';
}

/** The words that go with the amber/red marker; never colour alone. */
export function attentionText(activity: Pick<GoalActivity, 'attention' | 'daysQuiet'> | undefined): string | null {
  if (activity?.attention === 'quiet') return `Quiet for ${activity.daysQuiet} days`;
  if (activity?.attention === 'neglected') return `Neglected for ${activity.daysQuiet} days`;
  return null;
}

/** From 20 December to 15 January, the year to set goals for; otherwise null. */
export function newYearGoalYear(now: Date): number | null {
  const month = now.getMonth(), day = now.getDate();
  if (month === 11 && day >= 20) return now.getFullYear() + 1;
  if (month === 0 && day <= 15) return now.getFullYear();
  return null;
}

// ── Weekly review (Phase 3) ──────────────────────────────────────────────────

export const REVIEW_CHECKS: ReviewCheck[] = ['on_track', 'slipping', 'stuck'];
export const REVIEW_CHECK_LABEL: Record<ReviewCheck, string> = { on_track: 'On track', slipping: 'Slipping', stuck: 'Stuck' };
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** The pre-filled answer to "What moved?": "2 tasks done, 3 habit check-ins", or '' for a quiet week. */
export function movedPrefill(recent: ActivityCounts): string {
  const parts = [
    recent.tasks && `${recent.tasks} task${recent.tasks === 1 ? '' : 's'} done`,
    recent.habits && `${recent.habits} habit check-in${recent.habits === 1 ? '' : 's'}`,
    recent.milestones && `${recent.milestones} milestone${recent.milestones === 1 ? '' : 's'} reached`,
  ].filter(Boolean);
  return parts.join(', ');
}

export interface JournalEntry extends GoalReviewEntry { dueDay: string; at: string }

/** A goal's review answers, newest week first (skipped reviews have none). */
export function goalJournal(goalId: number, reviews: GoalReview[]): JournalEntry[] {
  return reviews
    .flatMap(r => r.entries.filter(e => e.goalId === goalId).map(e => ({ ...e, dueDay: r.dueDay, at: r.at })))
    .sort((a, b) => b.dueDay.localeCompare(a.dueDay) || b.at.localeCompare(a.at));
}

/** Rough time for the review card: about 40 seconds a goal, at least a minute. */
export function reviewMinutes(goalCount: number): number {
  return Math.max(1, Math.round(goalCount * 0.7));
}
