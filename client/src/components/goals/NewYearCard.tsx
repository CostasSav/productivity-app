import { useState } from 'react';
import { useGoals } from '../../hooks/useGoals';
import { newYearGoalYear } from '../../utils/goals';

const dismissedKey = (year: number) => `new_year_goals_dismissed_${year}`;

/** From 20 December to 15 January: an invitation to set the coming year's goals. Dismissed once per year. */
export function NewYearCard({ onSetGoals, now = new Date() }: { onSetGoals: (year: number) => void; now?: Date }) {
  const year = newYearGoalYear(now);
  const { goals, isLoading } = useGoals();
  const [dismissed, setDismissed] = useState(() => year !== null && localStorage.getItem(dismissedKey(year)) === '1');
  if (year === null || dismissed || isLoading) return null;

  const setForYear = goals.filter(g => g.year === year && g.status !== 'dropped').length;
  const dismiss = () => { localStorage.setItem(dismissedKey(year), '1'); setDismissed(true); };

  return (
    <section aria-labelledby="new-year-goals-title"
      className="relative flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 pr-12 rounded border border-teal-200 bg-teal-50/60 dark:border-teal-900/50 dark:bg-teal-950/30">
      <div className="flex-1 min-w-[14rem]">
        <h2 id="new-year-goals-title" className="text-sm font-semibold text-gray-900 dark:text-gray-100">Set your {year} goals</h2>
        <p className="mt-0.5 text-sm text-gray-600 dark:text-zinc-300">
          {setForYear === 0
            ? `What do you want ${year} to be about? Write down a few goals and why they matter.`
            : `${setForYear} goal${setForYear === 1 ? '' : 's'} set for ${year} so far. Anything else worth a year of effort?`}
        </p>
      </div>
      <button onClick={() => onSetGoals(year)}
        className="flex-shrink-0 min-h-[40px] px-3.5 rounded bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-black">
        {setForYear === 0 ? `Set ${year} goals` : 'Add a goal'}
      </button>
      <button onClick={dismiss} aria-label={`Dismiss until next year`} title="Dismiss until next year"
        className="absolute top-2 right-2 p-2 rounded text-gray-400 hover:text-gray-700 dark:text-zinc-500 dark:hover:text-zinc-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500">
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} aria-hidden><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
      </button>
    </section>
  );
}
