import { useEffect, useMemo, useState } from 'react';
import type { Goal, GoalActivity } from '../types';
import { useGoals, useCreateGoal, useReorderGoals, useGoalActivity } from '../hooks/useGoals';
import { useTasksContext } from '../context/TasksContext';
import { useSections } from '../hooks/useSections';
import { useHabits } from '../hooks/useHabits';
import { usePlanningsList } from '../hooks/usePlannings';
import { GoalForm } from '../components/goals/GoalForm';
import { ActivityBars } from '../components/goals/ActivityBars';
import { AttentionBadge } from '../components/goals/AttentionBadge';
import { Spinner } from '../components/ui/Spinner';
import {
  ACTIVE_GOAL_SOFT_LIMIT, GOAL_STATUS_LABEL, formatGoalDate, lastActivityText, linkedItems, milestoneProgress, splitGoals, type LinkedItems,
} from '../utils/goals';

interface GoalsProps {
  onOpen: (id: number) => void;
  /** Open the new-goal form at once, preset to this year (from the new-year card on Today). */
  createYear?: number | null;
  onCreateHandled?: () => void;
}

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/** "2 sections · 1 habit · 5 open tasks", or a nudge when nothing is linked yet. */
function linkSummary(items: LinkedItems<unknown>): string {
  const openTasks = [...items.directTasks, ...items.sectionTasks].filter(t => t.status !== 'done').length;
  const parts = [
    items.sections.length && plural(items.sections.length, 'section'),
    items.habits.length && plural(items.habits.length, 'habit'),
    items.plannings.length && plural(items.plannings.length, 'planning'),
    openTasks && plural(openTasks, 'open task'),
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : 'Nothing linked yet';
}

function GoalCard({ goal, items, activity, today, onOpen, drag }: {
  goal: Goal; items: LinkedItems<unknown>; activity?: GoalActivity; today?: string; onOpen: () => void;
  drag?: { onDragStart: () => void; onDragOver: () => void; onDrop: () => void; onDragEnd: () => void; isDragging: boolean; isOver: boolean };
}) {
  const { done, total } = milestoneProgress(goal);
  const closed = goal.status === 'achieved' || goal.status === 'dropped';
  return (
    <li
      draggable={!!drag}
      onDragStart={drag?.onDragStart}
      onDragOver={drag && (e => { e.preventDefault(); drag.onDragOver(); })}
      onDrop={drag && (e => { e.preventDefault(); drag.onDrop(); })}
      onDragEnd={drag?.onDragEnd}
      className={`list-none transition-[opacity,transform] duration-200 ${drag?.isDragging ? 'opacity-40 scale-[0.98]' : ''}`}
    >
      <button onClick={onOpen}
        className={`w-full text-left flex gap-4 p-4 sm:p-5 rounded border bg-white dark:bg-[#09090b] cursor-pointer transition-colors
          focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500
          ${drag?.isOver ? 'ring-2 ring-teal-400 border-teal-300' : 'border-gray-200 dark:border-zinc-800/60 hover:bg-gray-50 dark:hover:bg-[#0e0e10]'}
          ${closed ? 'opacity-75' : ''}`}>
        <span aria-hidden className="flex-shrink-0 w-11 h-11 rounded-full flex items-center justify-center text-2xl"
          style={{ backgroundColor: goal.color + '1f' }}>{goal.icon}</span>
        <span className="flex-1 min-w-0">
          <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="font-semibold text-gray-900 dark:text-gray-100 break-words">{goal.title}</span>
            {goal.status !== 'active' && (
              <span className="text-xs font-medium text-gray-500 dark:text-zinc-400">{GOAL_STATUS_LABEL[goal.status]}</span>
            )}
            <AttentionBadge activity={activity} size="xs" />
          </span>
          {goal.why && <span className="block mt-1 text-sm text-gray-600 dark:text-zinc-400 line-clamp-2">{goal.why}</span>}
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-xs text-gray-500 dark:text-zinc-400">
            {goal.targetDate && <span className="tabular-nums">By {formatGoalDate(goal.targetDate)}</span>}
            <span>{linkSummary(items)}</span>
            {!closed && activity && <span>{lastActivityText(activity, today)}</span>}
          </span>
          {total > 0 && (
            <span className="flex items-center gap-2 mt-2.5">
              <span className="flex-1 max-w-48 h-1.5 rounded-full bg-gray-100 dark:bg-zinc-800 overflow-hidden" aria-hidden>
                <span className="block h-full rounded-full" style={{ width: `${(done / total) * 100}%`, backgroundColor: goal.color }} />
              </span>
              <span className="text-xs text-gray-500 dark:text-zinc-400 tabular-nums">{done}/{total} milestones</span>
            </span>
          )}
        </span>
        {!closed && activity && today && (
          <span className="hidden sm:block self-end flex-shrink-0 w-[124px]">
            <ActivityBars weeks={activity.weeks} today={today} color={goal.color} count={12} compact />
            <span className="block mt-1 text-[11px] text-right text-gray-400 dark:text-zinc-500">12 weeks</span>
          </span>
        )}
      </button>
    </li>
  );
}

export function Goals({ onOpen, createYear, onCreateHandled }: GoalsProps) {
  const { goals, isLoading, isError } = useGoals();
  const { activity, byGoal } = useGoalActivity();
  const { tasks } = useTasksContext();
  const { sections } = useSections();
  const { habits } = useHabits();
  const { data: plannings = [] } = usePlanningsList();
  const createGoal = useCreateGoal();
  const reorderGoals = useReorderGoals();
  const [creating, setCreating] = useState(false);
  const [formYear, setFormYear] = useState<number | undefined>(undefined);
  useEffect(() => {
    if (createYear) { setFormYear(createYear); setCreating(true); onCreateHandled?.(); }
  }, [createYear, onCreateHandled]);
  const [showArchive, setShowArchive] = useState(false);
  const [dragId, setDragId] = useState<number | null>(null);
  const [overId, setOverId] = useState<number | null>(null);

  const { open, archive } = useMemo(() => splitGoals(goals), [goals]);
  const activeCount = goals.filter(g => g.status === 'active').length;
  const archivedCount = archive.reduce((n, y) => n + y.goals.length, 0);
  const itemsFor = (goal: Goal) => linkedItems(goal.id, { tasks, sections, habits, plannings });

  const drop = (targetId: number) => {
    if (dragId !== null && dragId !== targetId) {
      const ids = open.map(g => g.id).filter(id => id !== dragId);
      ids.splice(ids.indexOf(targetId), 0, dragId);
      reorderGoals.mutate(ids);
    }
    setDragId(null);
    setOverId(null);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between gap-4 mb-2">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Goals</h1>
        <button onClick={() => setCreating(true)}
          className="flex items-center gap-2 px-4 py-2 min-h-[44px] bg-teal-600 text-white text-sm font-medium rounded hover:bg-teal-700 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} aria-hidden><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" /></svg>
          New goal
        </button>
      </div>
      <p className="text-sm text-gray-500 dark:text-zinc-400 mb-6">The few big things you want this year, and what moves them forward.</p>

      {activeCount > ACTIVE_GOAL_SOFT_LIMIT && (
        <p className="mb-4 text-sm rounded border border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800/50 dark:bg-amber-900/20 dark:text-amber-200 px-3 py-2">
          {activeCount} active goals. Pausing a few keeps the rest from getting lost.
        </p>
      )}

      {isLoading && <div className="flex justify-center py-12"><Spinner /></div>}
      {isError && <p role="alert" className="text-sm text-red-600 dark:text-red-400">Couldn't load your goals. Check the connection and try again.</p>}

      {!isLoading && !isError && open.length === 0 && (
        <div className="text-center py-12 px-6 rounded border border-dashed border-gray-300 dark:border-zinc-700">
          <p className="text-4xl mb-3" aria-hidden>🎯</p>
          <h2 className="font-semibold text-gray-900 dark:text-gray-100">Set your first goal</h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-zinc-400 max-w-sm mx-auto">
            Pick something you want to get good at or finish this year. Then link the sections, habits and tasks that move it forward.
          </p>
          <button onClick={() => setCreating(true)}
            className="mt-5 px-4 py-2 min-h-[44px] bg-teal-600 text-white text-sm font-medium rounded hover:bg-teal-700 cursor-pointer">
            New goal
          </button>
        </div>
      )}

      {open.length > 0 && (
        <ul className="space-y-3">
          {open.map(goal => (
            <GoalCard key={goal.id} goal={goal} items={itemsFor(goal)} activity={byGoal.get(goal.id)} today={activity?.today} onOpen={() => onOpen(goal.id)}
              drag={open.length > 1 ? {
                onDragStart: () => setDragId(goal.id),
                onDragOver: () => { if (goal.id !== dragId) setOverId(goal.id); },
                onDrop: () => drop(goal.id),
                onDragEnd: () => { setDragId(null); setOverId(null); },
                isDragging: dragId === goal.id,
                isOver: overId === goal.id && dragId !== goal.id,
              } : undefined} />
          ))}
        </ul>
      )}

      {archivedCount > 0 && (
        <section className="mt-10 pt-6 border-t border-gray-200 dark:border-zinc-800/60">
          <button onClick={() => setShowArchive(s => !s)} aria-expanded={showArchive}
            className="flex items-center gap-2 min-h-[44px] text-sm text-gray-500 hover:text-gray-700 dark:text-zinc-400 dark:hover:text-zinc-200 cursor-pointer">
            <svg className={`w-4 h-4 transition-transform duration-200 ${showArchive ? 'rotate-90' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
            Archive ({archivedCount}): achieved and dropped goals
          </button>
          {showArchive && archive.map(({ year, goals: yearGoals }) => (
            <div key={year} className="mt-4">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-400 dark:text-zinc-500 mb-2">{year}</h2>
              <ul className="space-y-2">
                {yearGoals.map(goal => <GoalCard key={goal.id} goal={goal} items={itemsFor(goal)} onOpen={() => onOpen(goal.id)} />)}
              </ul>
            </div>
          ))}
        </section>
      )}

      {creating && (
        <GoalForm activeCount={activeCount} defaultYear={formYear} onClose={() => { setCreating(false); setFormYear(undefined); }}
          onSave={async data => { const goal = await createGoal.mutateAsync(data); if (goal) onOpen(goal.id); }} />
      )}
    </div>
  );
}
