import type { Goal, GoalStatus, Habit, Section, Task } from '../types';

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
