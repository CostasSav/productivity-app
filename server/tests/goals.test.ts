import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import * as g from '../src/db/goals';

const AT = '2026-12-17T10:00:00.000Z';
const LATER = '2026-12-18T09:00:00.000Z';
const fixture = (): g.GoalData => ({
  goals: [], _goalSeq: 0,
  tasks: [{ id: 1, status: 'todo', updated_at: AT, goal_id: null }],
  sections: [{ id: 1, goal_id: null }],
  habits: [{ id: 1, goalId: null }],
  plannings: [{ id: 1, goalId: null }],
});
const fails = (fn: () => unknown, status: number) =>
  assert.throws(fn, (e: unknown) => e instanceof g.GoalError && e.status === status);

test('create: defaults, trimmed text, year from the target date', () => {
  const data = fixture();
  const goal = g.createGoal(data, { title: '  Become good at robotics ', why: '  I want to build things  ', description: '' }, AT);
  assert.deepEqual(goal, {
    id: 1, title: 'Become good at robotics', why: 'I want to build things', description: null, targetDate: null,
    year: 2026, status: 'active', color: '#14b8a6', icon: '🎯', milestones: [], order: 0,
    statusChangedAt: AT, createdAt: AT, updatedAt: AT,
  });
  const second = g.createGoal(data, { title: 'Run a marathon', targetDate: '2027-10-01', color: '#3B82F6', icon: '🏃' }, AT);
  assert.equal(second.year, 2027);
  assert.equal(second.color, '#3b82f6');
  assert.equal(second.order, 1);
  assert.equal(data._goalSeq, 2);
});

test('validation of goal fields', () => {
  const data = fixture();
  fails(() => g.createGoal(data, { title: ' ' }, AT), 400);
  fails(() => g.createGoal(data, { title: 'x'.repeat(201) }, AT), 400);
  fails(() => g.createGoal(data, { title: 'ok', targetDate: '2027-02-30' }, AT), 400);
  fails(() => g.createGoal(data, { title: 'ok', year: 1999 }, AT), 400);
  fails(() => g.createGoal(data, { title: 'ok', status: 'done' }, AT), 400);
  fails(() => g.createGoal(data, { title: 'ok', color: 'red' }, AT), 400);
  fails(() => g.createGoal(data, { title: 'ok', icon: '' }, AT), 400);
  fails(() => g.createGoal(data, { title: 'ok', why: 'x'.repeat(5001) }, AT), 400);
  assert.equal(data.goals.length, 0);
  fails(() => g.updateGoal(data, 9, { title: 'x' }, AT), 404);
});

test('update: status change is dated, other edits keep it', () => {
  const data = fixture();
  const goal = g.createGoal(data, { title: 'Robotics' }, AT);
  g.updateGoal(data, goal.id, { why: 'Because', targetDate: '2027-06-30' }, LATER);
  assert.equal(goal.statusChangedAt, AT);
  assert.equal(goal.updatedAt, LATER);
  g.updateGoal(data, goal.id, { status: 'paused' }, LATER);
  assert.equal(goal.status, 'paused');
  assert.equal(goal.statusChangedAt, LATER);
  // A rejected update changes nothing.
  fails(() => g.updateGoal(data, goal.id, { title: 'New', status: 'nope' }, AT), 400);
  assert.equal(goal.title, 'Robotics');
});

test('goalRef: null or an existing goal', () => {
  const data = fixture();
  g.createGoal(data, { title: 'Robotics' }, AT);
  assert.equal(g.goalRef(data, null), null);
  assert.equal(g.goalRef(data, 1), 1);
  fails(() => g.goalRef(data, 2), 404);
  fails(() => g.goalRef(data, '1'), 400);
});

test('delete unlinks every item and keeps the items', () => {
  const data = fixture();
  const keep = g.createGoal(data, { title: 'Keep' }, AT);
  const gone = g.createGoal(data, { title: 'Gone' }, AT);
  data.tasks.push({ id: 2, status: 'todo', updated_at: AT, goal_id: keep.id });
  data.tasks[0].goal_id = gone.id;
  data.sections[0].goal_id = gone.id;
  data.habits[0].goalId = gone.id;
  data.plannings[0].goalId = gone.id;
  g.deleteGoal(data, gone.id);
  assert.deepEqual(data.goals.map(x => x.id), [keep.id]);
  assert.deepEqual(data.tasks.map(t => t.goal_id), [null, keep.id]);
  assert.equal(data.sections[0].goal_id, null);
  assert.equal(data.habits[0].goalId, null);
  assert.equal(data.plannings[0].goalId, null);
  fails(() => g.deleteGoal(data, gone.id), 404);
});

test('reorder goals: listed first, the rest keep their order after', () => {
  const data = fixture();
  for (const title of ['A', 'B', 'C']) g.createGoal(data, { title }, AT);
  g.reorderGoals(data, { ids: [3] });
  assert.deepEqual(g.listGoals(data).map(x => x.title), ['C', 'A', 'B']);
  fails(() => g.reorderGoals(data, { ids: [1, 1] }), 400);
  fails(() => g.reorderGoals(data, { ids: [7] }), 404);
});

test('milestones: add, complete with a date, undo, reorder, delete', () => {
  const data = fixture();
  const goal = g.createGoal(data, { title: 'Robotics' }, AT);
  g.addMilestone(data, goal.id, { title: 'Line-following robot', targetDate: '2027-03-01' }, AT);
  g.addMilestone(data, goal.id, { title: 'ROS course' }, AT);
  assert.deepEqual(goal.milestones.map(m => [m.id, m.title, m.targetDate, m.completedAt]),
    [[1, 'Line-following robot', '2027-03-01', null], [2, 'ROS course', null, null]]);

  g.updateMilestone(data, goal.id, 2, { done: true }, LATER);
  assert.equal(goal.milestones[1].completedAt, LATER);
  // Marking done again keeps the first completion date.
  g.updateMilestone(data, goal.id, 2, { done: true }, '2027-01-01T00:00:00.000Z');
  assert.equal(goal.milestones[1].completedAt, LATER);
  g.updateMilestone(data, goal.id, 2, { done: false }, LATER);
  assert.equal(goal.milestones[1].completedAt, null);
  fails(() => g.updateMilestone(data, goal.id, 2, { done: 'yes' }, LATER), 400);
  fails(() => g.updateMilestone(data, goal.id, 9, { title: 'x' }, LATER), 404);

  g.reorderMilestones(data, goal.id, { ids: [2, 1] }, AT);
  assert.deepEqual(goal.milestones.map(m => m.id), [2, 1]);
  fails(() => g.reorderMilestones(data, goal.id, { ids: [2] }, AT), 400);

  g.deleteMilestone(data, goal.id, 2, LATER);
  assert.deepEqual(goal.milestones.map(m => m.id), [1]);
  // A new milestone never reuses a live id.
  g.addMilestone(data, goal.id, { title: 'Next' }, LATER);
  assert.deepEqual(goal.milestones.map(m => m.id), [1, 2]);
});

test('backfill: goal fields default to null, done tasks get a completion date', () => {
  const raw: Partial<g.GoalData> = {
    tasks: [{ id: 1, status: 'done', updated_at: AT }, { id: 2, status: 'todo', updated_at: AT }],
    sections: [{ id: 1 }], habits: [{ id: 1 }], plannings: [{ id: 1 }],
  };
  g.backfillGoalData(raw);
  assert.deepEqual(raw.goals, []);
  assert.equal(raw._goalSeq, 0);
  assert.deepEqual(raw.tasks!.map(t => [t.goal_id, t.completed_at]), [[null, AT], [null, null]]);
  assert.equal(raw.sections![0].goal_id, null);
  assert.equal(raw.habits![0].goalId, null);
  assert.equal(raw.plannings![0].goalId, null);
});

// Through the real database (a child process with DATA_DIR on synthetic data).
function databaseCase(t: TestContext, body: string) {
  const dir = fs.mkdtempSync(path.join(tmpdir(), 'workspace-goals-tests-'));
  t.after(() => {
    assert.equal(path.dirname(dir), path.resolve(tmpdir()));
    assert.ok(path.basename(dir).startsWith('workspace-goals-tests-'));
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const file = path.join(dir, 'db.json');
  fs.writeFileSync(file, JSON.stringify({ tasks: [], notes: [], _taskSeq: 0, _noteSeq: 0 }));
  const source = `const assert=require('node:assert/strict'); const fs=require('node:fs');
    const file=${JSON.stringify(file)}; const {db}=require(${JSON.stringify(path.resolve(__dirname, '../src/db/database.ts'))});
    const {GoalError}=require(${JSON.stringify(path.resolve(__dirname, '../src/db/goals.ts'))});
    const fresh=()=>JSON.parse(fs.readFileSync(file,'utf8'));
    const task=(extra={})=>db.createTask({title:'synthetic',status:'todo',priority:'medium',deadline:'2026-12-17',recurrence:null,description:null,note_id:null,section_id:null,recurrence_day:null,recurrence_time:null,subtasks:[],pinnedToday:false,pinnedAt:null,...extra});
    const habit=(extra={})=>db.createHabit({name:'synthetic',description:null,sectionId:null,color:'#123456',icon:'star',frequency:'daily',targetDays:[],targetCount:null,...extra});
    const missing=fn=>assert.throws(fn,e=>e instanceof GoalError&&e.status===404);
    ${body}`;
  const result = spawnSync(process.execPath, [require.resolve('tsx/cli'), '-e', source],
    { env: { ...process.env, DATA_DIR: dir, WIDGET_TIME_ZONE: 'Europe/Paris' }, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
}

test('links: tasks, sections, habits and plannings take an existing goal; deleting it unlinks them', t => databaseCase(t, `
  const goal=db.createGoal({title:'Robotics'});
  const a=task({goal_id:goal.id}); assert.equal(a.goal_id,goal.id);
  missing(()=>task({goal_id:99}));
  const b=task(); assert.equal(b.goal_id,null);
  assert.equal(db.updateTask(b.id,{goal_id:goal.id}).task.goal_id,goal.id);
  missing(()=>db.updateTask(b.id,{goal_id:99})); assert.equal(db.getTask(b.id).goal_id,goal.id);
  const s=db.createSection({name:'Electronics',color:'#123456'}); assert.equal(s.goal_id,null);
  assert.equal(db.updateSection(s.id,{goal_id:goal.id}).goal_id,goal.id);
  missing(()=>db.updateSection(s.id,{goal_id:99}));
  const h=habit({goalId:goal.id}); assert.equal(h.goalId,goal.id);
  assert.equal(db.updateHabit(h.id,{goalId:null}).goalId,null);
  missing(()=>db.updateHabit(h.id,{goalId:99}));
  const p=db.createPlanning({name:'Robot build',startDate:'2026-12-14',weekCount:4}).id;
  assert.equal(db.updatePlanning(p,{goalId:goal.id}).goalId,goal.id);
  missing(()=>db.updatePlanning(p,{goalId:99,name:'Renamed'})); assert.equal(fresh().plannings[0].name,'Robot build');
  db.deleteGoal(goal.id);
  const d=fresh();
  assert.equal(d.goals.length,0);
  assert.deepEqual(d.tasks.map(t=>t.goal_id),[null,null]);
  assert.equal(d.sections[0].goal_id,null); assert.equal(d.plannings[0].goalId,null);
`));

test('tasks record when they were completed; reopening clears it; a repeat starts empty', t => databaseCase(t, `
  const a=task(); assert.equal(a.completed_at,null);
  const done=db.updateTask(a.id,{status:'done'}).task; assert.ok(Date.parse(done.completed_at)>0);
  assert.equal(db.updateTask(a.id,{title:'renamed'}).task.completed_at,done.completed_at);
  assert.equal(db.updateTask(a.id,{status:'in_progress'}).task.completed_at,null);
  const goal=db.createGoal({title:'Robotics'});
  const r=task({recurrence:'daily',goal_id:goal.id});
  const result=db.updateTask(r.id,{status:'done'});
  assert.ok(result.task.completed_at); assert.equal(result.nextTask.completed_at,null);
  assert.equal(result.nextTask.goal_id,goal.id);
`));
