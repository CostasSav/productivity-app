import { useMemo, useState } from 'react';
import type { Goal, GoalActivity, GoalStatus, Habit, PlanningSummary, Section, Task } from '../types';
import {
  useGoals, useGoalActivity, useGoalReviews, useUpdateGoal, useDeleteGoal, useAddMilestone, useUpdateMilestone, useDeleteMilestone, useReorderMilestones,
} from '../hooks/useGoals';
import { useTasksContext } from '../context/TasksContext';
import { useSections } from '../hooks/useSections';
import { useHabits } from '../hooks/useHabits';
import { usePlanningsList, useUpdatePlanning } from '../hooks/usePlannings';
import { GoalForm } from '../components/goals/GoalForm';
import { ActivityBars } from '../components/goals/ActivityBars';
import { AttentionBadge } from '../components/goals/AttentionBadge';
import { GoalJournal } from '../components/goals/GoalJournal';
import { TaskForm } from '../components/tasks/TaskForm';
import { SectionBadge } from '../components/sections/SectionBadge';
import { Modal } from '../components/ui/Modal';
import { Spinner } from '../components/ui/Spinner';
import { GOAL_STATUS_LABEL, directLinkCount, formatGoalDate, goalJournal, lastActivityText, linkedItems } from '../utils/goals';

interface GoalDetailProps {
  id: number;
  onBack: () => void;
  onOpenSection: (id: number) => void;
  onOpenPlanning: (id: number) => void;
}

const STATUSES: GoalStatus[] = ['active', 'paused', 'achieved', 'dropped'];
const card = 'rounded border border-gray-200 dark:border-zinc-800/60 bg-white dark:bg-[#09090b]';
const h2 = 'text-sm font-semibold text-gray-900 dark:text-gray-100';
const subtle = 'text-xs text-gray-500 dark:text-zinc-400';
const iconBtn = 'p-2 rounded text-gray-400 hover:text-gray-700 dark:text-zinc-500 dark:hover:text-zinc-200 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500';
const secondaryBtn = 'inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded border border-gray-200 dark:border-zinc-700 text-sm text-gray-700 dark:text-zinc-200 hover:bg-gray-50 dark:hover:bg-white/[0.06] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500';

const X = () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} aria-hidden><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>;
const Arrow = ({ up }: { up?: boolean }) => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} aria-hidden><path strokeLinecap="round" strokeLinejoin="round" d={up ? 'M5 15l7-7 7 7' : 'M19 9l-7 7-7-7'} /></svg>;

// ── Milestones ────────────────────────────────────────────────────────────────

function Milestones({ goal }: { goal: Goal }) {
  const add = useAddMilestone();
  const update = useUpdateMilestone();
  const remove = useDeleteMilestone();
  const reorder = useReorderMilestones();
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!title.trim()) return;
    setError(null);
    try {
      await add.mutateAsync({ goalId: goal.id, title: title.trim(), targetDate: date || null });
      setTitle('');
      setDate('');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not add the milestone'); }
  };
  const move = (index: number, by: number) => {
    const ids = goal.milestones.map(m => m.id);
    [ids[index], ids[index + by]] = [ids[index + by], ids[index]];
    reorder.mutate({ goalId: goal.id, ids });
  };

  return (
    <section className={`${card} p-4 sm:p-5`} aria-labelledby="milestones-title">
      <h2 id="milestones-title" className={h2}>Milestones</h2>
      <p className={`${subtle} mt-0.5 mb-3`}>Steps that show you're getting there. Each one you tick keeps its date.</p>
      {goal.milestones.length > 0 && (
        <ul className="mb-3 divide-y divide-gray-100 dark:divide-zinc-800/60">
          {goal.milestones.map((m, i) => (
            <li key={m.id} className="flex items-center gap-1 py-1">
              <label className="flex-shrink-0 flex items-center justify-center w-10 h-10 cursor-pointer">
                <input type="checkbox" checked={!!m.completedAt} aria-label={`Done: ${m.title}`}
                  onChange={e => update.mutate({ goalId: goal.id, milestoneId: m.id, data: { done: e.target.checked } })}
                  className="w-4 h-4 accent-teal-600 cursor-pointer" />
              </label>
              <span className="flex-1 min-w-0">
                <span className={`block text-sm break-words ${m.completedAt ? 'line-through text-gray-400 dark:text-zinc-500' : 'text-gray-800 dark:text-gray-100'}`}>{m.title}</span>
                {(m.completedAt || m.targetDate) && (
                  <span className={`${subtle} tabular-nums`}>
                    {m.completedAt ? `Done ${formatGoalDate(m.completedAt.slice(0, 10))}` : `By ${formatGoalDate(m.targetDate!)}`}
                  </span>
                )}
              </span>
              <button className={iconBtn} disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${m.title} up`}><Arrow up /></button>
              <button className={iconBtn} disabled={i === goal.milestones.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${m.title} down`}><Arrow /></button>
              <button className={`${iconBtn} hover:!text-red-600`} onClick={() => remove.mutate({ goalId: goal.id, milestoneId: m.id })} aria-label={`Delete ${m.title}`}><X /></button>
            </li>
          ))}
        </ul>
      )}
      <form className="flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); void submit(); }}>
        <input value={title} onChange={e => setTitle(e.target.value)} maxLength={200} placeholder="New milestone…" aria-label="New milestone"
          className="flex-1 min-w-[12rem] border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white dark:bg-zinc-900 dark:border-zinc-700 dark:text-gray-100" />
        <input type="date" value={date} onChange={e => setDate(e.target.value)} aria-label="Milestone target date (optional)"
          className="border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white dark:bg-zinc-900 dark:border-zinc-700 dark:text-gray-100 [color-scheme:light] dark:[color-scheme:dark]" />
        <button type="submit" disabled={!title.trim() || add.isPending}
          className="px-4 py-2 min-h-[40px] rounded bg-teal-600 text-white text-sm font-medium hover:bg-teal-700 disabled:opacity-50 cursor-pointer">Add</button>
      </form>
      {error && <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">{error}</p>}
    </section>
  );
}

// ── Linking ───────────────────────────────────────────────────────────────────

type LinkKind = 'section' | 'habit' | 'planning' | 'task';
const KIND_LABEL: Record<LinkKind, string> = { section: 'Sections', habit: 'Habits', planning: 'Plannings', task: 'Tasks' };

interface Candidate { kind: LinkKind; id: number; label: string; detail?: string; currentGoal?: Goal }

function LinkModal({ goal, candidates, onLink, onClose }: {
  goal: Goal; candidates: Candidate[]; onLink: (c: Candidate) => Promise<unknown>; onClose: () => void;
}) {
  const [kind, setKind] = useState<LinkKind>('section');
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const q = query.trim().toLowerCase();
  const shown = candidates.filter(c => c.kind === kind && (!q || c.label.toLowerCase().includes(q))).slice(0, 50);

  return (
    <Modal title={`Link to ${goal.title}`} onClose={onClose}
      footer={<button onClick={onClose} className="px-4 py-3 min-h-[44px] rounded bg-teal-600 text-white hover:bg-teal-700 cursor-pointer">Done</button>}>
      <div role="tablist" aria-label="What to link" className="flex flex-wrap gap-1 mb-3">
        {(Object.keys(KIND_LABEL) as LinkKind[]).map(k => (
          <button key={k} role="tab" aria-selected={kind === k} onClick={() => setKind(k)}
            className={`px-3 py-2 min-h-[40px] rounded text-sm font-medium cursor-pointer transition-colors ${kind === k ? 'bg-teal-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700'}`}>
            {KIND_LABEL[k]}
          </button>
        ))}
      </div>
      <input value={query} onChange={e => setQuery(e.target.value)} placeholder={`Search ${KIND_LABEL[kind].toLowerCase()}…`} aria-label="Search"
        className="w-full mb-2 border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white dark:bg-gray-700 dark:border-gray-600 dark:text-gray-100" />
      {kind === 'section' && <p className={`${subtle} mb-2`}>Tasks in a linked section count for this goal unless they have a goal of their own.</p>}
      {error && <p role="alert" className="mb-2 text-sm text-red-600 dark:text-red-400">{error}</p>}
      {shown.length === 0 ? (
        <p className="py-6 text-center text-sm text-gray-500 dark:text-zinc-400">Nothing left to link here.</p>
      ) : (
        <ul className="divide-y divide-gray-100 dark:divide-zinc-700/60">
          {shown.map(c => (
            <li key={`${c.kind}-${c.id}`}>
              <button onClick={() => { setError(null); onLink(c).catch(e => setError(e instanceof Error ? e.message : 'Could not link it')); }}
                className="w-full flex items-center gap-3 px-2 py-2.5 min-h-[44px] text-left rounded hover:bg-gray-50 dark:hover:bg-white/[0.06] cursor-pointer">
                <span className="flex-1 min-w-0">
                  <span className="block text-sm text-gray-800 dark:text-gray-100 truncate">{c.label}</span>
                  {(c.detail || c.currentGoal) && (
                    <span className={`${subtle} block truncate`}>
                      {[c.detail, c.currentGoal && `now under ${c.currentGoal.icon} ${c.currentGoal.title}`].filter(Boolean).join(' · ')}
                    </span>
                  )}
                </span>
                <span className="text-sm font-medium text-teal-700 dark:text-teal-400 flex-shrink-0">{c.currentGoal ? 'Move here' : 'Link'}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

function LinkedRow({ children, onUnlink, label }: { children: React.ReactNode; onUnlink?: () => void; label: string }) {
  return (
    <li className="flex items-center gap-2 py-1 min-h-[44px]">
      <span className="flex-1 min-w-0 flex items-center gap-2">{children}</span>
      {onUnlink && <button className={iconBtn} onClick={onUnlink} aria-label={`Unlink ${label}`} title="Unlink"><X /></button>}
    </li>
  );
}

function TaskRow({ task, sectionsById, onToggle, onUnlink }: {
  task: Task; sectionsById: Map<number, Section>; onToggle: () => void; onUnlink?: () => void;
}) {
  const section = task.section_id != null ? sectionsById.get(task.section_id) : undefined;
  return (
    <LinkedRow label={task.title} onUnlink={onUnlink}>
      <label className="flex-shrink-0 flex items-center justify-center w-8 h-8 cursor-pointer">
        <input type="checkbox" checked={task.status === 'done'} onChange={onToggle} aria-label={`Done: ${task.title}`} className="w-4 h-4 accent-teal-600 cursor-pointer" />
      </label>
      <span className={`text-sm truncate ${task.status === 'done' ? 'line-through text-gray-400 dark:text-zinc-500' : 'text-gray-800 dark:text-gray-100'}`}>{task.title}</span>
      {section && <span className="hidden sm:inline-flex flex-shrink-0"><SectionBadge section={section} /></span>}
    </LinkedRow>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

const countText = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** A year of weekly activity, so progress is visible even when no milestone has moved. */
function Activity({ goal, activity, today }: { goal: Goal; activity?: GoalActivity; today?: string }) {
  if (!activity || !today) return null;
  const { tasks, habits, milestones } = activity.counts;
  return (
    <section className={`${card} p-4 sm:p-5`} aria-labelledby="activity-title">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="activity-title" className={h2}>Activity</h2>
        <span className={subtle}>{lastActivityText(activity, today)}</span>
      </div>
      <p className={`${subtle} mt-1 tabular-nums`}>
        {countText(tasks, 'task', 'tasks')} done · {countText(habits, 'habit check-in', 'habit check-ins')} · {countText(milestones, 'milestone', 'milestones')} reached
      </p>
      <div className="mt-8">
        <ActivityBars weeks={activity.weeks} today={today} color={goal.color} count={52} />
      </div>
    </section>
  );
}

export function GoalDetail({ id, onBack, onOpenSection, onOpenPlanning }: GoalDetailProps) {
  const { goals, isLoading } = useGoals();
  const { activity: activityData, byGoal } = useGoalActivity();
  const { data: reviews = [] } = useGoalReviews();
  const journal = useMemo(() => goalJournal(id, reviews), [id, reviews]);
  const goal = goals.find(g => g.id === id);
  const { tasks, createTask, updateTask } = useTasksContext();
  const { sections, createSection, updateSection } = useSections();
  const { habits, updateHabit } = useHabits();
  const { data: plannings = [] } = usePlanningsList();
  const updatePlanning = useUpdatePlanning();
  const updateGoal = useUpdateGoal();
  const deleteGoal = useDeleteGoal();
  const [editing, setEditing] = useState(false);
  const [addingTask, setAddingTask] = useState(false);
  const [linking, setLinking] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showDone, setShowDone] = useState(false);

  const goalsById = useMemo(() => new Map(goals.map(g => [g.id, g])), [goals]);
  const sectionsById = useMemo(() => new Map(sections.map(s => [s.id, s])), [sections]);
  const items = useMemo(() => linkedItems<PlanningSummary>(id, { tasks, sections, habits, plannings }), [id, tasks, sections, habits, plannings]);

  if (isLoading) return <div className="flex justify-center py-12"><Spinner /></div>;
  if (!goal) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8 text-sm text-gray-600 dark:text-zinc-400">
        This goal no longer exists. <button onClick={onBack} className="text-teal-700 dark:text-teal-400 underline cursor-pointer">Back to goals</button>
      </div>
    );
  }

  const link = {
    section: (s: Pick<Section, 'id'>, goalId: number | null) => updateSection(s.id, { goal_id: goalId }),
    habit: (h: Pick<Habit, 'id'>, goalId: number | null) => updateHabit(h.id, { goalId }),
    planning: (p: Pick<PlanningSummary, 'id'>, goalId: number | null) => updatePlanning.mutateAsync({ id: p.id, data: { goalId } }),
    task: (t: Pick<Task, 'id'>, goalId: number | null) => updateTask(t.id, { goal_id: goalId }),
  };
  const other = (goalId: number | null | undefined) => (goalId != null && goalId !== id ? goalsById.get(goalId) : undefined);
  const candidates: Candidate[] = [
    ...sections.filter(s => s.goal_id !== id).map(s => ({ kind: 'section' as const, id: s.id, label: s.name, currentGoal: other(s.goal_id) })),
    ...habits.filter(h => h.goalId !== id && !h.archivedAt).map(h => ({ kind: 'habit' as const, id: h.id, label: `${h.icon} ${h.name}`, currentGoal: other(h.goalId) })),
    ...plannings.filter(p => p.goalId !== id).map(p => ({ kind: 'planning' as const, id: p.id, label: p.name, currentGoal: other(p.goalId) })),
    ...tasks.filter(t => t.goal_id !== id && t.status !== 'done').map(t => ({
      kind: 'task' as const, id: t.id, label: t.title,
      detail: t.section_id == null ? undefined
        : `${sectionsById.get(t.section_id)?.name ?? ''}${t.goal_id == null && sectionsById.get(t.section_id)?.goal_id === id ? ', already counts through its section' : ''}`,
      currentGoal: other(t.goal_id),
    })),
  ];

  const toggleTask = (t: Task) => updateTask(t.id, { status: t.status === 'done' ? 'todo' : 'done' });
  const openDirect = items.directTasks.filter(t => t.status !== 'done');
  const openThroughSections = items.sectionTasks.filter(t => t.status !== 'done');
  const doneTasks = [...items.directTasks, ...items.sectionTasks].filter(t => t.status === 'done');
  const nothingLinked = directLinkCount(items) === 0 && items.sectionTasks.length === 0;

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 md:py-8 space-y-4">
      <button onClick={onBack} className="inline-flex items-center gap-1 min-h-[40px] text-sm text-gray-500 hover:text-teal-700 dark:text-zinc-400 dark:hover:text-teal-400 cursor-pointer">
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} aria-hidden><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
        All goals
      </button>

      {/* Header */}
      <header className="flex flex-wrap items-start gap-4">
        <span aria-hidden className="flex-shrink-0 w-14 h-14 rounded-full flex items-center justify-center text-3xl" style={{ backgroundColor: goal.color + '1f' }}>{goal.icon}</span>
        <div className="flex-1 min-w-[12rem]">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white break-words">{goal.title}</h1>
          <p className={`${subtle} mt-1 tabular-nums`}>
            {goal.year}{goal.targetDate && ` · Target ${formatGoalDate(goal.targetDate)}`}
          </p>
          {byGoal.get(goal.id)?.attention && byGoal.get(goal.id)?.attention !== 'ok' && (
            <p className="mt-2 flex flex-wrap items-center gap-2">
              <AttentionBadge activity={byGoal.get(goal.id)} />
              <span className={subtle}>Nothing done on this goal lately. Pick one small step below.</span>
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="goal-status">Status</label>
          <select id="goal-status" value={goal.status} onChange={e => updateGoal.mutate({ id: goal.id, data: { status: e.target.value as GoalStatus } })}
            className="border rounded px-3 py-2 min-h-[40px] text-sm bg-white dark:bg-zinc-900 dark:border-zinc-700 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-teal-500">
            {STATUSES.map(s => <option key={s} value={s}>{GOAL_STATUS_LABEL[s]}</option>)}
          </select>
          <button onClick={() => setEditing(true)} className={secondaryBtn}>Edit</button>
          <button onClick={() => setConfirmDelete(true)} aria-label="Delete goal" title="Delete goal" className={`${iconBtn} hover:!text-red-600`}>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} aria-hidden><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
          </button>
        </div>
      </header>

      {/* Why it matters: the first thing to read when coming back to a quiet goal */}
      <section className={`${card} p-4 sm:p-5`} style={{ backgroundColor: goal.color + '0d', borderColor: goal.color + '40' }} aria-labelledby="why-title">
        <h2 id="why-title" className={`${subtle} font-semibold uppercase tracking-wide`}>Why it matters</h2>
        {goal.why
          ? <p className="mt-1.5 text-gray-800 dark:text-gray-100 whitespace-pre-line">{goal.why}</p>
          : <button onClick={() => setEditing(true)} className="mt-1.5 text-sm text-teal-700 dark:text-teal-400 hover:underline cursor-pointer">Write down why this goal matters to you</button>}
        {goal.description && (
          <>
            <h2 className={`${subtle} font-semibold uppercase tracking-wide mt-4`}>What "good" looks like</h2>
            <p className="mt-1.5 text-sm text-gray-700 dark:text-zinc-300 whitespace-pre-line">{goal.description}</p>
          </>
        )}
      </section>

      <Activity goal={goal} activity={byGoal.get(goal.id)} today={activityData?.today} />

      <Milestones goal={goal} />

      {/* Linked items */}
      <section className={`${card} p-4 sm:p-5`} aria-labelledby="linked-title">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
          <h2 id="linked-title" className={h2}>What moves it forward</h2>
          <div className="flex gap-2">
            <button onClick={() => setAddingTask(true)} className={secondaryBtn}>+ Task</button>
            <button onClick={() => setLinking(true)} className={secondaryBtn}>Link existing…</button>
          </div>
        </div>
        {nothingLinked && (
          <p className="text-sm text-gray-500 dark:text-zinc-400 py-3">
            Nothing linked yet. Link a section, habit or planning that serves this goal, or add its first task.
          </p>
        )}

        {items.sections.length > 0 && (
          <div className="mt-3">
            <h3 className={`${subtle} font-semibold`}>Sections</h3>
            <ul>{items.sections.map(s => (
              <LinkedRow key={s.id} label={s.name} onUnlink={() => link.section(s, null)}>
                <button onClick={() => onOpenSection(s.id)} className="cursor-pointer hover:opacity-80"><SectionBadge section={s} /></button>
              </LinkedRow>
            ))}</ul>
          </div>
        )}
        {items.habits.length > 0 && (
          <div className="mt-3">
            <h3 className={`${subtle} font-semibold`}>Habits</h3>
            <ul>{items.habits.map(h => (
              <LinkedRow key={h.id} label={h.name} onUnlink={() => link.habit(h, null)}>
                <span aria-hidden>{h.icon}</span><span className="text-sm text-gray-800 dark:text-gray-100 truncate">{h.name}</span>
              </LinkedRow>
            ))}</ul>
          </div>
        )}
        {items.plannings.length > 0 && (
          <div className="mt-3">
            <h3 className={`${subtle} font-semibold`}>Plannings</h3>
            <ul>{items.plannings.map(p => (
              <LinkedRow key={p.id} label={p.name} onUnlink={() => link.planning(p, null)}>
                <button onClick={() => onOpenPlanning(p.id)} className="text-sm text-gray-800 dark:text-gray-100 hover:text-teal-700 dark:hover:text-teal-400 truncate cursor-pointer">{p.name}</button>
              </LinkedRow>
            ))}</ul>
          </div>
        )}
        {openDirect.length > 0 && (
          <div className="mt-3">
            <h3 className={`${subtle} font-semibold`}>Tasks</h3>
            <ul>{openDirect.map(t => <TaskRow key={t.id} task={t} sectionsById={sectionsById} onToggle={() => toggleTask(t)} onUnlink={() => link.task(t, null)} />)}</ul>
          </div>
        )}
        {openThroughSections.length > 0 && (
          <div className="mt-3">
            <h3 className={`${subtle} font-semibold`}>Tasks in linked sections</h3>
            <ul>{openThroughSections.map(t => <TaskRow key={t.id} task={t} sectionsById={sectionsById} onToggle={() => toggleTask(t)} />)}</ul>
          </div>
        )}
        {doneTasks.length > 0 && (
          <div className="mt-3">
            <button onClick={() => setShowDone(s => !s)} aria-expanded={showDone} className={`${subtle} font-semibold min-h-[40px] cursor-pointer hover:text-gray-800 dark:hover:text-zinc-200`}>
              {showDone ? 'Hide' : 'Show'} {doneTasks.length} done task{doneTasks.length === 1 ? '' : 's'}
            </button>
            {showDone && <ul>{doneTasks.map(t => (
              <TaskRow key={t.id} task={t} sectionsById={sectionsById} onToggle={() => toggleTask(t)}
                onUnlink={t.goal_id === id ? () => link.task(t, null) : undefined} />
            ))}</ul>}
          </div>
        )}
      </section>

      <GoalJournal goal={goal} entries={journal} tasks={tasks} card={card} />

      {editing && <GoalForm initial={goal} activeCount={goals.filter(g => g.status === 'active').length}
        onSave={data => updateGoal.mutateAsync({ id: goal.id, data })} onClose={() => setEditing(false)} />}

      {addingTask && (
        <TaskForm initial={{ goal_id: goal.id }} sections={sections} onCreateSection={createSection}
          onSave={data => createTask({ ...data, goal_id: data.goal_id ?? goal.id })} onClose={() => setAddingTask(false)} />
      )}

      {linking && (
        <LinkModal goal={goal} candidates={candidates} onClose={() => setLinking(false)}
          onLink={c => {
            if (c.kind === 'section') return link.section(c, goal.id);
            if (c.kind === 'habit') return link.habit(c, goal.id);
            if (c.kind === 'planning') return link.planning(c, goal.id);
            return link.task(c, goal.id);
          }} />
      )}

      {confirmDelete && (
        <Modal title="Delete this goal?" onClose={() => setConfirmDelete(false)}
          footer={
            <>
              <button onClick={() => setConfirmDelete(false)} className="px-4 py-3 min-h-[44px] rounded text-gray-600 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200 cursor-pointer">Cancel</button>
              <button onClick={async () => { await deleteGoal.mutateAsync(goal.id); onBack(); }} disabled={deleteGoal.isPending}
                className="px-4 py-3 min-h-[44px] rounded bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer">Delete goal</button>
            </>
          }>
          <p className="text-sm text-gray-700 dark:text-gray-300">
            "{goal.title}" will be deleted with its milestones.
            {directLinkCount(items) > 0 && ` ${directLinkCount(items)} linked item${directLinkCount(items) === 1 ? '' : 's'} will be unlinked, not deleted.`}
          </p>
          <p className="mt-2 text-sm text-gray-500 dark:text-zinc-400">To keep its history, set it to Achieved or Dropped instead.</p>
        </Modal>
      )}
    </div>
  );
}
