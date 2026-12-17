import type { GoalActivity } from '../../types';

/** Amber "Quiet" or red "Neglected" marker for an active goal that has gone without activity. Always icon + words, never colour alone. */
export function AttentionBadge({ activity, size = 'sm' }: { activity: Pick<GoalActivity, 'attention' | 'daysQuiet'> | undefined; size?: 'sm' | 'xs' }) {
  if (!activity || (activity.attention !== 'quiet' && activity.attention !== 'neglected')) return null;
  const neglected = activity.attention === 'neglected';
  const word = neglected ? 'Neglected' : 'Quiet';
  const tone = neglected
    ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/60'
    : 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-900/60';
  const text = size === 'xs' ? 'text-[11px] px-1.5 py-px gap-1' : 'text-xs px-2 py-0.5 gap-1';
  return (
    <span className={`inline-flex items-center flex-shrink-0 rounded-full border font-medium whitespace-nowrap ${tone} ${text}`}
      title={`${word}: nothing done for ${activity.daysQuiet} days`}>
      {neglected ? (
        <svg aria-hidden viewBox="0 0 16 16" className="w-3 h-3" fill="currentColor">
          <path d="M8 1.5a1 1 0 0 1 .87.5l6 10.5A1 1 0 0 1 14 14H2a1 1 0 0 1-.87-1.5l6-10.5A1 1 0 0 1 8 1.5Zm0 4a.75.75 0 0 0-.75.75v3a.75.75 0 0 0 1.5 0v-3A.75.75 0 0 0 8 5.5Zm0 6.75a.85.85 0 1 0 0-1.7.85.85 0 0 0 0 1.7Z" />
        </svg>
      ) : (
        <svg aria-hidden viewBox="0 0 16 16" className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
          <circle cx="8" cy="8" r="6.25" /><path d="M8 4.75V8l2.25 1.5" />
        </svg>
      )}
      <span>{word}<span className="tabular-nums"> · {activity.daysQuiet}d</span></span>
    </span>
  );
}
