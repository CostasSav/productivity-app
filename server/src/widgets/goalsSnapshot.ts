import { goalActivity } from '../db/goals';
import { reviewState, type ReviewData } from '../db/goalReviews';
import { habitLogCalendarDate, widgetCalendarDate } from './snapshot';

// Read-only goals snapshot for the Scriptable widget (GET /api/widgets/goals, read token).
// Only what a Home Screen needs: titles, icons, quiet flags, the next milestone. Never the
// "why", descriptions or review answers, which are private reflection.

export const GOAL_ITEM_LIMIT = 5;
export type GoalAttention = 'ok' | 'quiet' | 'neglected';

export interface GoalItem {
  id: number;
  title: string;
  icon: string;
  color: string;
  attention: GoalAttention;
  daysQuiet: number;
  lastActivityDay: string | null;
  recent: number;                 // things done for it in the last 7 days
  nextMilestone: string | null;
  milestones: { done: number; total: number };
}

export interface GoalsSnapshot {
  schemaVersion: 1;
  date: string;
  timeZone: string;
  generatedAt: string;
  total: number;          // active goals
  needAttention: number;  // active goals flagged quiet or neglected
  reviewDue: boolean;
  truncated: boolean;
  items: GoalItem[];      // most neglected first, at most GOAL_ITEM_LIMIT
}

const RANK: Record<GoalAttention, number> = { neglected: 0, quiet: 1, ok: 2 };
const text = (value: unknown, max: number) => typeof value === 'string' ? value.replace(/[\r\n\t]+/g, ' ').slice(0, max) : '';
const color = (value: unknown) => typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value) ? value.toLowerCase() : '#14b8a6';

export function buildGoalsWidgetSnapshot(data: ReviewData, timeZone: string, now = new Date()): GoalsSnapshot {
  const today = widgetCalendarDate(now.toISOString(), timeZone)!;
  const dayOf = (value: unknown) => habitLogCalendarDate(value, timeZone);
  const activity = new Map(goalActivity(data, today, dayOf).map(a => [a.goalId, a]));
  const review = reviewState(data, today, dayOf);
  const recent = new Map(review.goals.map(g => [g.goalId, g.recent.tasks + g.recent.habits + g.recent.milestones]));

  const items: (GoalItem & { order: number })[] = data.goals
    .filter(g => g.status === 'active' && Number.isSafeInteger(g.id) && g.id > 0)
    .map(g => {
      const a = activity.get(g.id);
      const next = g.milestones.find(m => !m.completedAt);
      return {
        id: g.id, title: text(g.title, 120) || 'Untitled goal', icon: text(g.icon, 16), color: color(g.color),
        attention: a?.attention ?? 'ok', daysQuiet: a?.daysQuiet ?? 0, lastActivityDay: a?.lastActivityDay ?? null,
        recent: recent.get(g.id) ?? 0,
        nextMilestone: next ? text(next.title, 120) : null,
        milestones: { done: g.milestones.filter(m => m.completedAt).length, total: g.milestones.length },
        order: g.order,
      };
    })
    .sort((a, b) => RANK[a.attention] - RANK[b.attention] || b.daysQuiet - a.daysQuiet || a.order - b.order || a.id - b.id);

  return {
    schemaVersion: 1, date: today, timeZone, generatedAt: now.toISOString(),
    total: items.length,
    needAttention: items.filter(i => i.attention !== 'ok').length,
    reviewDue: review.pending,
    truncated: items.length > GOAL_ITEM_LIMIT,
    items: items.slice(0, GOAL_ITEM_LIMIT).map(({ order: _order, ...item }) => item),
  };
}
