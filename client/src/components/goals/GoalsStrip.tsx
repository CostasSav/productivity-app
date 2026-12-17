import { useMemo, useState } from 'react';
import { useGoals, useGoalActivity } from '../../hooks/useGoals';
import { AttentionBadge } from './AttentionBadge';
import { lastActivityText, newYearGoalYear, splitGoals } from '../../utils/goals';

const COLLAPSED_KEY = 'today_goals_collapsed';

interface Props {
  onOpenGoal: (id: number) => void;
  /** Open the Goals page; with a year, straight into the new-goal form for that year. */
  onOpenGoals: (createYear?: number) => void;
}

/** Active goals at the top of Today. It can be folded to one line but not hidden: keeping goals in sight is the point. */
export function GoalsStrip({ onOpenGoal, onOpenGoals }: Props) {
  const { goals, isLoading } = useGoals();
  const { activity, byGoal } = useGoalActivity();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSED_KEY) === '1');
  const toggle = () => setCollapsed(c => { localStorage.setItem(COLLAPSED_KEY, c ? '0' : '1'); return !c; });

  const active = useMemo(() => splitGoals(goals).open.filter(g => g.status === 'active'), [goals]);
  const needAttention = active.filter(g => { const a = byGoal.get(g.id)?.attention; return a === 'quiet' || a === 'neglected'; }).length;

  if (isLoading) return null;

  const shell = 'rounded border border-gray-200 bg-white dark:border-zinc-800/60 dark:bg-[#09090b]';

  if (active.length === 0) {
    const hasAny = goals.length > 0;
    return (
      <section aria-label="Goals" className={`${shell} flex flex-wrap items-center justify-between gap-3 px-4 py-3.5`}>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-100">{hasAny ? 'No active goal' : 'Set your first goal'}</h2>
          <p className="mt-0.5 text-sm text-gray-500 dark:text-zinc-400">
            {hasAny ? 'Resume a paused goal or set a new one, so your days keep pointing somewhere.' : 'Something bigger than this week: a skill, a project, a change.'}
          </p>
        </div>
        <button onClick={() => onOpenGoals(hasAny ? undefined : newYearGoalYear(new Date()) ?? new Date().getFullYear())}
          className="flex-shrink-0 min-h-[40px] px-3.5 rounded bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-black">
          {hasAny ? 'Open goals' : 'Set a goal'}
        </button>
      </section>
    );
  }

  const summary = [`${active.length} active`, needAttention > 0 && `${needAttention} need${needAttention === 1 ? 's' : ''} attention`]
    .filter(Boolean).join(' · ');

  return (
    <section aria-labelledby="today-goals-title" className={shell}>
      <div className="flex items-center gap-2 pl-2 pr-2">
        <button onClick={toggle} aria-expanded={!collapsed} aria-controls="today-goals-list"
          className="flex-1 min-w-0 flex items-center gap-2 px-2 py-3 min-h-[44px] text-left rounded cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500">
          <svg aria-hidden viewBox="0 0 20 20" fill="currentColor" className={`w-4 h-4 flex-shrink-0 text-gray-400 dark:text-zinc-500 transition-transform ${collapsed ? '-rotate-90' : ''}`}>
            <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z" clipRule="evenodd" />
          </svg>
          <h2 id="today-goals-title" className="text-sm font-semibold text-gray-800 dark:text-gray-100">Goals</h2>
          <span className="truncate text-xs text-gray-500 dark:text-zinc-400">{summary}</span>
        </button>
        <button onClick={() => onOpenGoals()}
          className="flex-shrink-0 min-h-[36px] px-2.5 rounded text-xs font-medium text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-900/20 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500">
          All goals
        </button>
      </div>

      {!collapsed && (
        <ul id="today-goals-list" className="border-t border-gray-100 dark:border-zinc-800/60">
          {active.map(goal => {
            const a = byGoal.get(goal.id);
            const next = goal.milestones.find(m => !m.completedAt);
            return (
              <li key={goal.id} className="border-b last:border-b-0 border-gray-100 dark:border-zinc-800/60">
                <button onClick={() => onOpenGoal(goal.id)}
                  className="w-full flex items-center gap-3 px-4 py-2.5 min-h-[52px] text-left cursor-pointer hover:bg-gray-50 dark:hover:bg-white/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-500">
                  <span aria-hidden className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-lg" style={{ backgroundColor: goal.color + '1f' }}>{goal.icon}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block truncate text-sm font-medium text-gray-900 dark:text-gray-100">{goal.title}</span>
                    <span className="block truncate text-xs text-gray-500 dark:text-zinc-400">
                      {[next && `Next: ${next.title}`, lastActivityText(a, activity?.today)].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <AttentionBadge activity={a} size="xs" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
