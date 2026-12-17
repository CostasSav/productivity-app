import assert from 'node:assert/strict';
import { test } from 'node:test';
import { attentionText, directLinkCount, goalJournal, movedPrefill, reviewMinutes, effectiveGoalId, isOpenGoal, lastActivityText, lastWeeks, linkedItems, milestoneProgress, newYearGoalYear, relativeDay, splitGoals, tagGoal, weekOf } from '../src/utils/goals';
import type { Goal, GoalReview, Habit, Section, Task } from '../src/types';

// Synthetic data only.
const goal = (id: number, extra: Partial<Goal> = {}): Goal => ({
  id, title: `Goal ${id}`, why: null, description: null, targetDate: null, year: 2026, status: 'active',
  color: '#14b8a6', icon: '🎯', milestones: [], order: id, statusChangedAt: '', createdAt: '', updatedAt: '', ...extra,
});
const section = (id: number, goal_id: number | null): Section => ({ id, name: `S${id}`, color: '#000000', created_at: '', goal_id });
const task = (id: number, extra: Partial<Task> = {}): Task => ({
  id, title: `T${id}`, description: null, status: 'todo', priority: 'medium', deadline: null, note_id: null, section_id: null,
  recurrence: null, recurrence_day: null, recurrence_time: null, subtasks: [], pinnedToday: false, pinnedAt: null,
  goal_id: null, created_at: '', updated_at: '', ...extra,
});
const habit = (id: number, goalId: number | null, archivedAt: string | null = null): Habit => ({
  id, name: `H${id}`, description: null, sectionId: null, color: '#000000', icon: 'x', frequency: 'daily',
  targetDays: [], targetCount: null, order: id, goalId, createdAt: '', archivedAt,
});

test('a task uses its own goal, else its section goal', () => {
  const sections = new Map([[1, section(1, 7)], [2, section(2, null)]]);
  assert.equal(effectiveGoalId(task(1, { goal_id: 3, section_id: 1 }), sections), 3);
  assert.equal(effectiveGoalId(task(1, { section_id: 1 }), sections), 7);
  assert.equal(effectiveGoalId(task(1, { section_id: 2 }), sections), null);
  assert.equal(effectiveGoalId(task(1), sections), null);
});

test('tags show only for active and paused goals', () => {
  const goals = new Map([[1, goal(1)], [2, goal(2, { status: 'paused' })], [3, goal(3, { status: 'achieved' })]]);
  assert.equal(tagGoal(1, goals)?.id, 1);
  assert.equal(tagGoal(2, goals)?.id, 2);
  assert.equal(tagGoal(3, goals), null);
  assert.equal(tagGoal(9, goals), null);
  assert.equal(tagGoal(null, goals), null);
  assert.equal(isOpenGoal({ status: 'dropped' }), false);
});

test('linked items: direct links, tasks through a section, archived habits left out', () => {
  const items = linkedItems(1, {
    sections: [section(1, 1), section(2, 2)],
    tasks: [task(1, { goal_id: 1 }), task(2, { section_id: 1 }), task(3, { section_id: 1, goal_id: 2 }), task(4, { section_id: 2 })],
    habits: [habit(1, 1), habit(2, 1, '2026-01-01'), habit(3, null)],
    plannings: [{ id: 1, goalId: 1 }, { id: 2, goalId: null }],
  });
  assert.deepEqual(items.sections.map(s => s.id), [1]);
  assert.deepEqual(items.directTasks.map(t => t.id), [1]);
  // Task 3 has its own goal, so its section's goal does not apply.
  assert.deepEqual(items.sectionTasks.map(t => t.id), [2]);
  assert.deepEqual(items.habits.map(h => h.id), [1]);
  assert.deepEqual(items.plannings.map(p => p.id), [1]);
  assert.equal(directLinkCount(items), 4);
});

test('split: open goals in order, archive grouped by year, newest first', () => {
  const { open, archive } = splitGoals([
    goal(1, { order: 2 }), goal(2, { order: 1, status: 'paused' }),
    goal(3, { status: 'achieved', year: 2025 }), goal(4, { status: 'dropped', year: 2026 }), goal(5, { status: 'achieved', year: 2026 }),
  ]);
  assert.deepEqual(open.map(g => g.id), [2, 1]);
  assert.deepEqual(archive.map(a => [a.year, a.goals.map(g => g.id)]), [[2026, [4, 5]], [2025, [3]]]);
});

test('milestone progress', () => {
  assert.deepEqual(milestoneProgress(goal(1, { milestones: [
    { id: 1, title: 'a', targetDate: null, completedAt: '2026-12-01T00:00:00Z' },
    { id: 2, title: 'b', targetDate: null, completedAt: null },
  ] })), { done: 1, total: 2 });
});

test('weeks start on Monday; the last N weeks end with this week', () => {
  assert.equal(weekOf('2026-12-17'), '2026-12-14'); // Thursday
  assert.equal(weekOf('2026-12-14'), '2026-12-14'); // Monday
  assert.equal(weekOf('2026-12-20'), '2026-12-14'); // Sunday
  assert.equal(weekOf('2027-01-01'), '2026-12-28'); // across the year
  assert.deepEqual(lastWeeks('2026-12-17', 3), ['2026-11-30', '2026-12-07', '2026-12-14']);
  assert.equal(lastWeeks('2026-12-17', 52).length, 52);
});

test('last activity reads in plain words', () => {
  const today = '2026-12-17';
  assert.equal(relativeDay('2026-12-17', today), 'today');
  assert.equal(relativeDay('2026-12-16', today), 'yesterday');
  assert.equal(relativeDay('2026-12-07', today), '10 days ago');
  assert.equal(relativeDay('2026-11-26', today), '3 weeks ago');
  assert.equal(relativeDay('2026-08-01', today), '4 months ago');
  assert.equal(lastActivityText({ lastActivityDay: null }, today), 'No activity yet');
  assert.equal(lastActivityText({ lastActivityDay: '2026-12-16' }, today), 'Last activity yesterday');
  assert.equal(attentionText({ attention: 'ok', daysQuiet: 3 }), null);
  assert.equal(attentionText({ attention: 'quiet', daysQuiet: 18 }), 'Quiet for 18 days');
  assert.equal(attentionText({ attention: 'neglected', daysQuiet: 40 }), 'Neglected for 40 days');
});

test('new-year card window: 20 December to 15 January', () => {
  assert.equal(newYearGoalYear(new Date(2026, 11, 19)), null);
  assert.equal(newYearGoalYear(new Date(2026, 11, 20)), 2027);
  assert.equal(newYearGoalYear(new Date(2026, 11, 31)), 2027);
  assert.equal(newYearGoalYear(new Date(2027, 0, 1)), 2027);
  assert.equal(newYearGoalYear(new Date(2027, 0, 15)), 2027);
  assert.equal(newYearGoalYear(new Date(2027, 0, 16)), null);
  assert.equal(newYearGoalYear(new Date(2027, 5, 1)), null);
});

test('review: "What moved?" starts from the week\'s activity', () => {
  assert.equal(movedPrefill({ tasks: 2, habits: 3, milestones: 1 }), '2 tasks done, 3 habit check-ins, 1 milestone reached');
  assert.equal(movedPrefill({ tasks: 1, habits: 0, milestones: 0 }), '1 task done');
  assert.equal(movedPrefill({ tasks: 0, habits: 0, milestones: 0 }), '');
  assert.equal(reviewMinutes(1), 1);
  assert.equal(reviewMinutes(5), 4);
});

test('journal: one goal\'s answers, newest week first, skipped weeks left out', () => {
  const entry = (goalId: number, check: 'on_track' | 'slipping' | 'stuck') =>
    ({ goalId, check, moved: null, nextStep: null, nextTaskId: null, action: null, newTargetDate: null, activity: { tasks: 0, habits: 0, milestones: 0 } });
  const reviews: GoalReview[] = [
    { id: 1, dueDay: '2026-11-29', at: '2026-11-29T18:00:00.000Z', skipped: false, entries: [entry(1, 'stuck'), entry(2, 'on_track')] },
    { id: 2, dueDay: '2026-12-06', at: '2026-12-06T18:00:00.000Z', skipped: true, entries: [] },
    { id: 3, dueDay: '2026-12-13', at: '2026-12-14T08:00:00.000Z', skipped: false, entries: [entry(1, 'slipping')] },
  ];
  assert.deepEqual(goalJournal(1, reviews).map(e => [e.dueDay, e.check]), [['2026-12-13', 'slipping'], ['2026-11-29', 'stuck']]);
  assert.deepEqual(goalJournal(3, reviews), []);
});
