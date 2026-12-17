import assert from 'node:assert/strict';
import { test } from 'node:test';
import { directLinkCount, effectiveGoalId, isOpenGoal, linkedItems, milestoneProgress, splitGoals, tagGoal } from '../src/utils/goals';
import type { Goal, Habit, Section, Task } from '../src/types';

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
