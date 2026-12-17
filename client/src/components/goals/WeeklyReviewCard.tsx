import { useState } from 'react';
import type { GoalReview, GoalReviewState } from '../../types';
import { useGoalReviewState, useGoals, useSkipGoalReview } from '../../hooks/useGoals';
import { WeeklyReview } from './WeeklyReview';
import { reviewMinutes } from '../../utils/goals';

/** On Today from the review day until the week's review is finished or skipped. */
export function WeeklyReviewCard() {
  const { data: state } = useGoalReviewState();
  const { goals } = useGoals();
  const skip = useSkipGoalReview();
  // Frozen when the review opens, so a background refetch can't change its steps mid-way.
  const [open, setOpen] = useState<GoalReviewState | null>(null);
  const [finished, setFinished] = useState<GoalReview | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (finished) {
    const steps = finished.entries.filter(e => e.nextTaskId).length;
    return (
      <p role="status" className="flex items-center gap-2 px-4 py-3 rounded border border-gray-200 bg-white dark:border-zinc-800/60 dark:bg-[#09090b] text-sm text-gray-700 dark:text-zinc-200">
        <svg aria-hidden viewBox="0 0 20 20" className="w-4 h-4 flex-shrink-0 text-teal-600 dark:text-teal-400" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 10.5l3.5 3.5L16 6" /></svg>
        <span>Weekly review saved{steps > 0 && ` · ${steps} next step${steps === 1 ? '' : 's'} added to your tasks`}.</span>
        <button onClick={() => setFinished(null)} className="ml-auto text-xs text-gray-500 hover:text-gray-800 dark:text-zinc-400 dark:hover:text-zinc-100 cursor-pointer">Dismiss</button>
      </p>
    );
  }
  if (!state?.pending && !open) return null;
  if (!state) return null;

  const count = state.goals.length;
  const doSkip = async () => {
    try { await skip.mutateAsync(state.dueDay); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not skip'); }
  };

  return (
    <section aria-labelledby="weekly-review-title"
      className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 rounded border border-indigo-200 bg-indigo-50/50 dark:border-indigo-900/50 dark:bg-indigo-950/20">
      <div className="flex-1 min-w-[14rem]">
        <h2 id="weekly-review-title" className="text-sm font-semibold text-gray-900 dark:text-gray-100">Weekly review</h2>
        <p className="mt-0.5 text-sm text-gray-600 dark:text-zinc-300">
          A quick look at your {count} goal{count === 1 ? '' : 's'}: how it's going, what moved, what's next. About {reviewMinutes(count)} min.
        </p>
        {error && <p role="alert" className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>}
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <button onClick={doSkip} disabled={skip.isPending}
          className="min-h-[40px] px-3 rounded text-sm text-gray-600 dark:text-zinc-300 hover:bg-indigo-100/60 dark:hover:bg-white/[0.06] cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500">
          Skip this week
        </button>
        <button onClick={() => setOpen(state)}
          className="min-h-[40px] px-3.5 rounded bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-black">
          Start review
        </button>
      </div>
      {open && (
        <WeeklyReview state={open} goals={goals} onClose={() => setOpen(null)}
          onDone={review => { setOpen(null); setFinished(review); }} />
      )}
    </section>
  );
}
