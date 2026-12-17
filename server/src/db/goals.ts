import type { Goal, GoalMilestone, GoalStatus } from '../types';

// Long-term goals. A goal sits above sections: sections, habits, tasks and plannings
// each link to at most one goal (a nullable goal id on the item), and a task without
// its own link counts for its section's goal (resolved on the client).
// Milestones live inside their goal; their array order is the display order.
// Deleting a goal unlinks its items and never deletes them.

export class GoalError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

type Linked<K extends string> = { [key in K]?: number | null };

export interface GoalData {
  goals: Goal[];
  _goalSeq: number;
  tasks: (Linked<'goal_id'> & { id: number; status: string; updated_at: string; completed_at?: string | null })[];
  sections: (Linked<'goal_id'> & { id: number })[];
  habits: (Linked<'goalId'> & { id: number })[];
  plannings: (Linked<'goalId'> & { id: number })[];
}

export const GOAL_STATUSES: GoalStatus[] = ['active', 'paused', 'achieved', 'dropped'];
const MAX_TITLE = 200;
const MAX_TEXT = 5000;
const MAX_ICON = 16;
const MAX_MILESTONES = 50;
const DEFAULT_COLOR = '#14b8a6';
const DEFAULT_ICON = '🎯';

const bad = (message: string): never => { throw new GoalError(400, message); };
const missing = (what: string): never => { throw new GoalError(404, `${what} not found`); };

function title(value: unknown, field = 'title'): string {
  if (typeof value !== 'string' || !value.trim()) return bad(`${field} is required`);
  const trimmed = value.trim();
  if (trimmed.length > MAX_TITLE) bad(`${field} must be at most ${MAX_TITLE} characters`);
  return trimmed;
}

/** Optional free text: empty becomes null. */
function longText(value: unknown, field: string): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') return bad(`${field} must be a string`);
  const trimmed = value.trim();
  if (trimmed.length > MAX_TEXT) bad(`${field} must be at most ${MAX_TEXT} characters`);
  return trimmed || null;
}

function day(value: unknown, field: string): string | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)
    || new Date(value + 'T00:00:00Z').toISOString().slice(0, 10) !== value) return bad(`${field} must be a YYYY-MM-DD date`);
  return value;
}

function year(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 2000 || value > 2100) return bad('year must be a year between 2000 and 2100');
  return value;
}

function status(value: unknown): GoalStatus {
  return GOAL_STATUSES.includes(value as GoalStatus) ? value as GoalStatus : bad(`status must be one of: ${GOAL_STATUSES.join(', ')}`);
}

function color(value: unknown): string {
  if (typeof value !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(value)) return bad('color must be a #rrggbb colour');
  return value.toLowerCase();
}

function icon(value: unknown): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > MAX_ICON) return bad('icon must be a short text, such as an emoji');
  return value.trim();
}

function ids(value: unknown, field: string): number[] {
  if (!Array.isArray(value) || value.some(id => typeof id !== 'number' || !Number.isSafeInteger(id))) return bad(`${field} must be a list of ids`);
  if (new Set(value).size !== value.length) bad(`${field} must not repeat an id`);
  return value as number[];
}

function find(data: GoalData, id: number): Goal {
  return data.goals.find(g => g.id === id) ?? missing('Goal');
}

function findMilestone(goal: Goal, id: number): GoalMilestone {
  return goal.milestones.find(m => m.id === id) ?? missing('Milestone');
}

/**
 * The value stored in an item's goal field: null, or the id of an existing goal.
 * Used by the task, section, habit and planning writes.
 */
export function goalRef(data: Pick<GoalData, 'goals'>, value: unknown): number | null {
  if (value === null) return null;
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) return bad('goal must be a goal id or null');
  if (!data.goals.some(g => g.id === value)) missing('Goal');
  return value;
}

/**
 * Adds the goal collections and the goal fields on linked items. Tasks also get
 * `completed_at`: done tasks from before it existed take their last update time.
 */
export function backfillGoalData(raw: Partial<GoalData>): void {
  if (!Array.isArray(raw.goals)) raw.goals = [];
  if (raw._goalSeq === undefined) raw._goalSeq = 0;
  for (const t of raw.tasks ?? []) {
    t.goal_id ??= null;
    if (t.completed_at === undefined) t.completed_at = t.status === 'done' ? t.updated_at ?? null : null;
  }
  for (const s of raw.sections ?? []) s.goal_id ??= null;
  for (const h of raw.habits ?? []) h.goalId ??= null;
  for (const p of raw.plannings ?? []) p.goalId ??= null;
}

export function listGoals(data: GoalData): Goal[] {
  return [...data.goals].sort((a, b) => a.order - b.order || a.id - b.id);
}

/** { title, why?, description?, targetDate?, year?, status?, color?, icon? } */
export function createGoal(data: GoalData, body: Record<string, unknown>, at: string): Goal {
  const targetDate = day(body.targetDate, 'targetDate');
  const goal: Goal = {
    id: data._goalSeq + 1,
    title: title(body.title),
    why: longText(body.why, 'why'),
    description: longText(body.description, 'description'),
    targetDate,
    // The year a goal belongs to: given, else the target date's, else the current one.
    year: body.year !== undefined ? year(body.year) : Number((targetDate ?? at).slice(0, 4)),
    status: body.status !== undefined ? status(body.status) : 'active',
    color: body.color !== undefined ? color(body.color) : DEFAULT_COLOR,
    icon: body.icon !== undefined ? icon(body.icon) : DEFAULT_ICON,
    milestones: [],
    order: data.goals.reduce((max, g) => Math.max(max, g.order), -1) + 1,
    statusChangedAt: at,
    createdAt: at,
    updatedAt: at,
  };
  data._goalSeq = goal.id;
  data.goals.push(goal);
  return goal;
}

/** Any of { title, why, description, targetDate, year, status, color, icon }. */
export function updateGoal(data: GoalData, id: number, body: Record<string, unknown>, at: string): Goal {
  const goal = find(data, id);
  const next: Goal = { ...goal };
  if (body.title !== undefined) next.title = title(body.title);
  if (body.why !== undefined) next.why = longText(body.why, 'why');
  if (body.description !== undefined) next.description = longText(body.description, 'description');
  if (body.targetDate !== undefined) next.targetDate = day(body.targetDate, 'targetDate');
  if (body.year !== undefined) next.year = year(body.year);
  if (body.status !== undefined) next.status = status(body.status);
  if (body.color !== undefined) next.color = color(body.color);
  if (body.icon !== undefined) next.icon = icon(body.icon);
  if (next.status !== goal.status) next.statusChangedAt = at;
  next.updatedAt = at;
  Object.assign(goal, next);
  return goal;
}

/** Removes the goal and unlinks everything that pointed to it. */
export function deleteGoal(data: GoalData, id: number): void {
  find(data, id);
  data.goals = data.goals.filter(g => g.id !== id);
  for (const t of data.tasks) if (t.goal_id === id) t.goal_id = null;
  for (const s of data.sections) if (s.goal_id === id) s.goal_id = null;
  for (const h of data.habits) if (h.goalId === id) h.goalId = null;
  for (const p of data.plannings) if (p.goalId === id) p.goalId = null;
}

/** { ids }: the goals in their new order; goals left out keep their place after them. */
export function reorderGoals(data: GoalData, body: Record<string, unknown>): void {
  const order = ids(body.ids, 'ids');
  order.forEach(id => find(data, id));
  const rest = listGoals(data).filter(g => !order.includes(g.id));
  [...order.map(id => find(data, id)), ...rest].forEach((g, i) => { g.order = i; });
}

// ── Milestones ────────────────────────────────────────────────────────────────

/** { title, targetDate? }: appended at the end. */
export function addMilestone(data: GoalData, goalId: number, body: Record<string, unknown>, at: string): Goal {
  const goal = find(data, goalId);
  if (goal.milestones.length >= MAX_MILESTONES) bad(`a goal can have at most ${MAX_MILESTONES} milestones`);
  goal.milestones.push({
    id: goal.milestones.reduce((max, m) => Math.max(max, m.id), 0) + 1,
    title: title(body.title),
    targetDate: day(body.targetDate, 'targetDate'),
    completedAt: null,
  });
  goal.updatedAt = at;
  return goal;
}

/** Any of { title, targetDate, done }. Marking done records when; undoing clears it. */
export function updateMilestone(data: GoalData, goalId: number, milestoneId: number, body: Record<string, unknown>, at: string): Goal {
  const goal = find(data, goalId);
  const milestone = findMilestone(goal, milestoneId);
  const next: GoalMilestone = { ...milestone };
  if (body.title !== undefined) next.title = title(body.title);
  if (body.targetDate !== undefined) next.targetDate = day(body.targetDate, 'targetDate');
  if (body.done !== undefined) {
    if (typeof body.done !== 'boolean') bad('done must be true or false');
    if (body.done && !milestone.completedAt) next.completedAt = at;
    if (!body.done) next.completedAt = null;
  }
  Object.assign(milestone, next);
  goal.updatedAt = at;
  return goal;
}

export function deleteMilestone(data: GoalData, goalId: number, milestoneId: number, at: string): Goal {
  const goal = find(data, goalId);
  findMilestone(goal, milestoneId);
  goal.milestones = goal.milestones.filter(m => m.id !== milestoneId);
  goal.updatedAt = at;
  return goal;
}

/** { ids }: every milestone of the goal, in the new order. */
export function reorderMilestones(data: GoalData, goalId: number, body: Record<string, unknown>, at: string): Goal {
  const goal = find(data, goalId);
  const order = ids(body.ids, 'ids');
  if (order.length !== goal.milestones.length) bad('ids must list every milestone of the goal');
  goal.milestones = order.map(id => findMilestone(goal, id));
  goal.updatedAt = at;
  return goal;
}

// ── Activity (Phase 2) ────────────────────────────────────────────────────────
// Activity is evidence of progress: a linked task marked done, a linked habit
// logged, a milestone ticked. Reviews and edits never count.

export interface GoalSettings {
  quietDays: number;      // no activity for this long: the goal is "quiet" (amber)
  neglectedDays: number;  // ...and for this long: "neglected" (red)
  reviewDay: number;      // weekly review is due from this weekday: 0 = Sunday ... 6 = Saturday
}
export const DEFAULT_GOAL_SETTINGS: GoalSettings = { quietDays: 14, neglectedDays: 30, reviewDay: 0 };

export type GoalAttention = 'ok' | 'quiet' | 'neglected';

export interface GoalActivity {
  goalId: number;
  /** Calendar day (in the app's time zone) of the latest activity, or null. */
  lastActivityDay: string | null;
  /** Days since the latest activity, or since the goal was set or resumed if later. */
  daysQuiet: number;
  /** Only active goals are flagged; null otherwise. */
  attention: GoalAttention | null;
  counts: { tasks: number; habits: number; milestones: number };
  /** Activity count per week, keyed by the week's Monday (YYYY-MM-DD); weeks without activity are left out. */
  weeks: Record<string, number>;
}

export interface ActivityData extends GoalData {
  habitLogs: { habitId: number; completedAt: string }[];
  goalSettings?: GoalSettings;
}

export function backfillGoalSettings(raw: { goalSettings?: GoalSettings }): void {
  raw.goalSettings = { ...DEFAULT_GOAL_SETTINGS, ...raw.goalSettings };
}

/** { quietDays?, neglectedDays?, reviewDay? }: whole days, 1-365, neglected after quiet; reviewDay 0-6 (Sunday first). */
export function updateGoalSettings(data: { goalSettings?: GoalSettings }, body: Record<string, unknown>): GoalSettings {
  const days = (value: unknown, field: string) =>
    typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 365 ? value : bad(`${field} must be a whole number of days from 1 to 365`);
  const next = { ...(data.goalSettings ?? DEFAULT_GOAL_SETTINGS) };
  if (body.quietDays !== undefined) next.quietDays = days(body.quietDays, 'quietDays');
  if (body.neglectedDays !== undefined) next.neglectedDays = days(body.neglectedDays, 'neglectedDays');
  if (body.reviewDay !== undefined) {
    const d = body.reviewDay;
    next.reviewDay = typeof d === 'number' && Number.isInteger(d) && d >= 0 && d <= 6 ? d : bad('reviewDay must be a weekday from 0 (Sunday) to 6 (Saturday)');
  }
  if (next.neglectedDays <= next.quietDays) bad(`"Neglected" (${next.neglectedDays} days) must be longer than "Quiet" (${next.quietDays} days)`);
  data.goalSettings = next;
  return next;
}

const DAY_MS = 86400000;
const dayNumber = (day: string) => Date.parse(day + 'T00:00:00Z') / DAY_MS;

/** The Monday of a YYYY-MM-DD day. */
export function weekOf(day: string): string {
  const d = new Date(day + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export type ActivityKind = keyof GoalActivity['counts'];

/**
 * Calls `visit` once per piece of activity up to `today`, with the goal it counts for and its
 * calendar day. A task counts for its own goal, else its section's (the current links).
 */
export function forEachActivity(data: ActivityData, today: string, dayOf: (value: unknown) => string | null,
  visit: (goalId: number, day: string, kind: ActivityKind) => void): void {
  const record = (goalId: number | null | undefined, value: unknown, kind: ActivityKind) => {
    const day = goalId != null ? dayOf(value) : null;
    if (goalId != null && day && day <= today) visit(goalId, day, kind);
  };
  const sectionGoal = new Map(data.sections.map(s => [s.id, s.goal_id ?? null]));
  for (const t of data.tasks as (GoalData['tasks'][number] & { section_id?: number | null })[]) {
    if (t.status !== 'done' || !t.completed_at) continue;
    record(t.goal_id ?? (t.section_id != null ? sectionGoal.get(t.section_id) : null), t.completed_at, 'tasks');
  }
  const habitGoal = new Map(data.habits.map(h => [h.id, h.goalId ?? null]));
  for (const log of data.habitLogs) record(habitGoal.get(log.habitId), log.completedAt, 'habits');
  for (const g of data.goals) for (const m of g.milestones) if (m.completedAt) record(g.id, m.completedAt, 'milestones');
}

/**
 * Activity of every goal, as of `today`. `dayOf` turns a stored timestamp into its
 * calendar day in the app's time zone (null when unreadable, which is then skipped).
 * A task counts for its own goal, else its section's (the current links).
 */
export function goalActivity(data: ActivityData, today: string, dayOf: (value: unknown) => string | null): GoalActivity[] {
  const settings = data.goalSettings ?? DEFAULT_GOAL_SETTINGS;
  const result = new Map<number, GoalActivity>();
  for (const g of data.goals) {
    result.set(g.id, { goalId: g.id, lastActivityDay: null, daysQuiet: 0, attention: null, counts: { tasks: 0, habits: 0, milestones: 0 }, weeks: {} });
  }
  forEachActivity(data, today, dayOf, (goalId, day, kind) => {
    const entry = result.get(goalId);
    if (!entry) return;
    entry.counts[kind] += 1;
    const week = weekOf(day);
    entry.weeks[week] = (entry.weeks[week] ?? 0) + 1;
    if (!entry.lastActivityDay || day > entry.lastActivityDay) entry.lastActivityDay = day;
  });

  for (const g of data.goals) {
    const entry = result.get(g.id)!;
    // A new or just-resumed goal starts its quiet count then, not at its last activity.
    const since = [entry.lastActivityDay, dayOf(g.createdAt), g.status === 'active' ? dayOf(g.statusChangedAt) : null]
      .filter((d): d is string => !!d && d <= today).sort().at(-1) ?? today;
    entry.daysQuiet = Math.max(0, Math.round(dayNumber(today) - dayNumber(since)));
    entry.attention = g.status !== 'active' ? null
      : entry.daysQuiet >= settings.neglectedDays ? 'neglected'
      : entry.daysQuiet >= settings.quietDays ? 'quiet' : 'ok';
  }
  return [...result.values()];
}
