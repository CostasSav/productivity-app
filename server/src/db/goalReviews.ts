import type { Goal } from '../types';
import { DEFAULT_GOAL_SETTINGS, GoalError, forEachActivity, updateGoal, type ActivityData, type ActivityKind, type GoalSettings } from './goals';

// Weekly goal review. From the review day (Sunday unless changed in settings) a review is
// due until it is finished or skipped; a missed week is never stacked up, the next due day
// simply replaces it. Each finished review stores, per active goal, a check (on track /
// slipping / stuck), "what moved" in the user's words, an optional next step (created as a
// task linked to the goal) and any status change decided there. Those entries are the goal
// journal; their text is kept plain so a future Coach can read it.
// Writing a review is not activity: it never moves "last activity".

export type ReviewCheck = 'on_track' | 'slipping' | 'stuck';
export type ReviewAction = 'paused' | 'dropped' | 'achieved' | 'extended';
export const REVIEW_CHECKS: ReviewCheck[] = ['on_track', 'slipping', 'stuck'];
const REVIEW_ACTIONS: ReviewAction[] = ['paused', 'dropped', 'achieved', 'extended'];

export interface ActivityCounts { tasks: number; habits: number; milestones: number }

export interface GoalReviewEntry {
  goalId: number;
  check: ReviewCheck;
  moved: string | null;
  nextStep: string | null;
  nextTaskId: number | null;     // the task created from nextStep
  action: ReviewAction | null;
  newTargetDate: string | null;  // set when action is 'extended'
  activity: ActivityCounts;      // the goal's activity in the 7 days before the review
}

export interface GoalReview {
  id: number;
  dueDay: string;   // YYYY-MM-DD: the review day this review answers
  at: string;       // ISO: when it was finished or skipped
  skipped: boolean;
  entries: GoalReviewEntry[];
}

export interface ReviewData extends ActivityData {
  goalReviews: GoalReview[];
  _goalReviewSeq: number;
}

export interface ReviewState {
  today: string;
  dueDay: string;
  pending: boolean;
  /** Active goals, in their order, with what happened over the last 7 days. */
  goals: { goalId: number; recent: ActivityCounts; overdue: boolean }[];
}

const MAX_TEXT = 2000;
const MAX_STEP = 200;
const DAY_MS = 86400000;
const bad = (message: string): never => { throw new GoalError(400, message); };
const addDays = (day: string, n: number) => new Date(Date.parse(day + 'T00:00:00Z') + n * DAY_MS).toISOString().slice(0, 10);
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && addDays(v, 0) === v;

export function backfillGoalReviews(raw: Partial<ReviewData>): void {
  if (!Array.isArray(raw.goalReviews)) raw.goalReviews = [];
  if (raw._goalReviewSeq === undefined) raw._goalReviewSeq = 0;
}

/** The latest day on or before `today` that falls on the review weekday (0 = Sunday). */
export function reviewDueDay(today: string, reviewDay: number): string {
  const weekday = new Date(today + 'T00:00:00Z').getUTCDay();
  return addDays(today, -((weekday - reviewDay + 7) % 7));
}

const activeGoals = (data: ReviewData): Goal[] =>
  data.goals.filter(g => g.status === 'active').sort((a, b) => a.order - b.order || a.id - b.id);

/** Activity per goal over the 7 days ending today. */
function recentActivity(data: ReviewData, today: string, dayOf: (value: unknown) => string | null): Map<number, ActivityCounts> {
  const from = addDays(today, -6);
  const counts = new Map<number, ActivityCounts>();
  forEachActivity(data, today, dayOf, (goalId, day, kind: ActivityKind) => {
    if (day < from) return;
    const c = counts.get(goalId) ?? { tasks: 0, habits: 0, milestones: 0 };
    c[kind] += 1;
    counts.set(goalId, c);
  });
  return counts;
}

export function reviewState(data: ReviewData, today: string, dayOf: (value: unknown) => string | null): ReviewState {
  const settings: GoalSettings = data.goalSettings ?? DEFAULT_GOAL_SETTINGS;
  const dueDay = reviewDueDay(today, settings.reviewDay);
  const goals = activeGoals(data);
  const recent = recentActivity(data, today, dayOf);
  // Done once anything was finished or skipped on or after the due day: also covers a
  // review done a few days ago when the review day is then moved.
  const done = data.goalReviews.some(r => (dayOf(r.at) ?? '') >= dueDay);
  return {
    today, dueDay,
    pending: goals.length > 0 && !done,
    goals: goals.map(g => ({
      goalId: g.id,
      recent: recent.get(g.id) ?? { tasks: 0, habits: 0, milestones: 0 },
      overdue: !!g.targetDate && g.targetDate < today,
    })),
  };
}

export function listReviews(data: ReviewData): GoalReview[] {
  return [...data.goalReviews].sort((a, b) => (b.dueDay.localeCompare(a.dueDay)) || b.id - a.id);
}

function optionalText(value: unknown, field: string, max: number): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') return bad(`${field} must be text`);
  const trimmed = value.trim();
  if (trimmed.length > max) bad(`${field} must be at most ${max} characters`);
  return trimmed || null;
}

function openReview(state: ReviewState, body: Record<string, unknown>): void {
  if (body.dueDay !== state.dueDay) throw new GoalError(409, 'This review is out of date; reload to see this week\'s review');
  if (!state.pending) throw new GoalError(409, 'This week\'s review is already done');
}

/**
 * { dueDay, entries: [{ goalId, check, moved?, nextStep?, action?, newTargetDate? }] }.
 * Applies every entry or none: status changes and target extensions go to the goal,
 * and a next step becomes a to-do task linked to the goal (`makeTask` creates it).
 */
export function submitReview(data: ReviewData, body: Record<string, unknown>, today: string, at: string,
  dayOf: (value: unknown) => string | null, makeTask: (title: string, goalId: number) => number): GoalReview {
  const state = reviewState(data, today, dayOf);
  openReview(state, body);
  if (!Array.isArray(body.entries) || body.entries.length === 0) bad('entries must list at least one goal');
  const due = new Map(state.goals.map(g => [g.goalId, g]));
  const seen = new Set<number>();

  // Validate everything before changing anything.
  const parsed = (body.entries as unknown[]).map(raw => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return bad('each entry must be an object');
    const e = raw as Record<string, unknown>;
    const goalId = e.goalId;
    if (typeof goalId !== 'number' || !due.has(goalId)) return bad('each entry must name an active goal');
    if (seen.has(goalId)) bad('each goal can appear only once');
    seen.add(goalId);
    if (!REVIEW_CHECKS.includes(e.check as ReviewCheck)) bad('check must be on_track, slipping or stuck');
    const action = e.action === undefined || e.action === null ? null
      : REVIEW_ACTIONS.includes(e.action as ReviewAction) ? e.action as ReviewAction : bad('action must be paused, dropped, achieved or extended');
    let newTargetDate: string | null = null;
    if (action === 'extended') {
      if (!isDay(e.newTargetDate) || e.newTargetDate <= today) bad('the new target date must be a day after today');
      newTargetDate = e.newTargetDate as string;
    }
    return {
      goalId, check: e.check as ReviewCheck, action, newTargetDate,
      moved: optionalText(e.moved, 'moved', MAX_TEXT),
      nextStep: optionalText(e.nextStep, 'nextStep', MAX_STEP),
    };
  });

  const entries: GoalReviewEntry[] = parsed.map(e => {
    const nextTaskId = e.nextStep ? makeTask(e.nextStep, e.goalId) : null;
    if (e.action === 'extended') updateGoal(data, e.goalId, { targetDate: e.newTargetDate }, at);
    else if (e.action) updateGoal(data, e.goalId, { status: e.action }, at);
    return { ...e, nextTaskId, activity: due.get(e.goalId)!.recent };
  });

  data._goalReviewSeq += 1;
  const review: GoalReview = { id: data._goalReviewSeq, dueDay: state.dueDay, at, skipped: false, entries };
  data.goalReviews.push(review);
  return review;
}

/** { dueDay }: puts this week's review away without answers. */
export function skipReview(data: ReviewData, body: Record<string, unknown>, today: string, at: string,
  dayOf: (value: unknown) => string | null): GoalReview {
  openReview(reviewState(data, today, dayOf), body);
  data._goalReviewSeq += 1;
  const review: GoalReview = { id: data._goalReviewSeq, dueDay: body.dueDay as string, at, skipped: true, entries: [] };
  data.goalReviews.push(review);
  return review;
}
