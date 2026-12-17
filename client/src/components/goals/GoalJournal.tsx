import { useState } from 'react';
import type { Goal, ReviewCheck, Task } from '../../types';
import { CheckIcon } from './WeeklyReview';
import { REVIEW_CHECKS, REVIEW_CHECK_LABEL, formatGoalDate, movedPrefill, type JournalEntry } from '../../utils/goals';

const CHECK_DOT: Record<ReviewCheck, string> = { on_track: 'bg-emerald-500', slipping: 'bg-amber-500', stuck: 'bg-red-500' };
const CHECK_BADGE: Record<ReviewCheck, string> = {
  on_track: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-900/60',
  slipping: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-900/60',
  stuck: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/60',
};
// Row of each answer in the trend: on track at the top.
const ROW: Record<ReviewCheck, number> = { on_track: 0, slipping: 1, stuck: 2 };
const shortDate = (day: string) => new Date(day + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

export function CheckBadge({ check }: { check: ReviewCheck }) {
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-xs font-medium whitespace-nowrap ${CHECK_BADGE[check]}`}>
      <CheckIcon check={check} className="w-3.5 h-3.5" />{REVIEW_CHECK_LABEL[check]}
    </span>
  );
}

/** The last check-ins as a line over three levels; the journal below is its text version. */
function CheckinTrend({ entries }: { entries: JournalEntry[] }) {
  const points = entries.slice(0, 12).reverse(); // oldest first
  const [active, setActive] = useState<number | null>(null);
  if (points.length < 2) return null;
  const x = (i: number) => (points.length === 1 ? 50 : (i / (points.length - 1)) * 100);
  const y = (c: ReviewCheck) => ROW[c] * 50; // 0, 50, 100 (%)

  return (
    <div className="flex gap-3" onMouseLeave={() => setActive(null)}>
      <div aria-hidden className="flex flex-col justify-between py-0 h-24 text-xs text-gray-500 dark:text-zinc-400 -my-2">
        {REVIEW_CHECKS.map(c => <span key={c} className="flex items-center gap-1 whitespace-nowrap"><CheckIcon check={c} className="w-3.5 h-3.5" />{REVIEW_CHECK_LABEL[c]}</span>)}
      </div>
      <div className="flex-1 min-w-0">
        <div aria-hidden className="relative h-20 mx-2">
          {/* Recessive guides for the three levels */}
          {[0, 50, 100].map(top => <span key={top} className="absolute left-0 right-0 border-t border-dashed border-gray-200 dark:border-zinc-800" style={{ top: `${top}%` }} />)}
          <svg className="absolute inset-0 w-full h-full overflow-visible text-gray-400 dark:text-zinc-500" viewBox="0 0 100 100" preserveAspectRatio="none">
            <polyline fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round"
              points={points.map((p, i) => `${x(i)},${y(p.check)}`).join(' ')} />
          </svg>
          {points.map((p, i) => (
            <span key={p.dueDay + i} onMouseEnter={() => setActive(i)}
              className="absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center"
              style={{ left: `${x(i)}%`, top: `${y(p.check)}%` }}>
              <span className={`block rounded-full ring-2 ring-white dark:ring-[#09090b] ${CHECK_DOT[p.check]} ${active === i ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5'}`} />
            </span>
          ))}
          {active !== null && (
            <span className="pointer-events-none absolute z-10 -translate-y-full px-2 py-1 rounded-md text-xs whitespace-nowrap shadow-lg bg-gray-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
              style={{ left: `clamp(0%, ${x(active)}% - 3.5rem, calc(100% - 7rem))`, top: `calc(${y(points[active].check)}% - 10px)` }}>
              <span className="block text-[11px] opacity-75">{formatGoalDate(points[active].dueDay)}</span>
              <span className="font-semibold">{REVIEW_CHECK_LABEL[points[active].check]}</span>
            </span>
          )}
        </div>
        <div aria-hidden className="flex justify-between mt-2 text-[11px] text-gray-400 dark:text-zinc-500 tabular-nums">
          <span>{shortDate(points[0].dueDay)}</span><span>{shortDate(points[points.length - 1].dueDay)}</span>
        </div>
      </div>
    </div>
  );
}

function actionText(e: JournalEntry): string | null {
  if (e.action === 'paused') return 'Paused at this review';
  if (e.action === 'dropped') return 'Dropped at this review';
  if (e.action === 'achieved') return 'Marked achieved at this review';
  if (e.action === 'extended' && e.newTargetDate) return `Target moved to ${formatGoalDate(e.newTargetDate)}`;
  return null;
}

const JOURNAL_PAGE = 8;

/** Weekly check-ins for one goal: the trend, then each week's answers, newest first. */
export function GoalJournal({ goal, entries, tasks, card }: { goal: Goal; entries: JournalEntry[]; tasks: Task[]; card: string }) {
  const [shown, setShown] = useState(JOURNAL_PAGE);
  const counts = REVIEW_CHECKS.map(c => [c, entries.filter(e => e.check === c).length] as const);
  return (
    <section className={`${card} p-4 sm:p-5`} aria-labelledby="journal-title">
      <h2 id="journal-title" className="text-sm font-semibold text-gray-900 dark:text-gray-100">Weekly check-ins</h2>
      {entries.length === 0 ? (
        <p className="mt-1 text-xs text-gray-500 dark:text-zinc-400">
          Nothing yet. Your weekly review answers for “{goal.title}” will collect here, so you can look back on how it went.
        </p>
      ) : (
        <>
          <p className="mt-1 text-xs text-gray-500 dark:text-zinc-400 tabular-nums">
            {entries.length} check-in{entries.length === 1 ? '' : 's'}: {counts.filter(([, n]) => n > 0).map(([c, n]) => `${n} ${REVIEW_CHECK_LABEL[c].toLowerCase()}`).join(', ')}
          </p>
          <div className="mt-4"><CheckinTrend entries={entries} /></div>
          <ol className="mt-4 divide-y divide-gray-100 dark:divide-zinc-800/60">
            {entries.slice(0, shown).map(e => {
              const task = e.nextTaskId != null ? tasks.find(t => t.id === e.nextTaskId) : undefined;
              const activity = movedPrefill(e.activity);
              const action = actionText(e);
              return (
                <li key={`${e.dueDay}-${e.at}`} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-sm font-medium text-gray-900 dark:text-gray-100 tabular-nums">{formatGoalDate(e.dueDay)}</span>
                    <CheckBadge check={e.check} />
                  </div>
                  {e.moved && <p className="mt-1.5 text-sm text-gray-700 dark:text-zinc-300 whitespace-pre-line break-words">{e.moved}</p>}
                  {/* Left out when the answer is just the pre-filled count. */}
                  {e.moved !== activity && (
                    <p className="mt-1 text-xs text-gray-500 dark:text-zinc-400">{activity ? `That week: ${activity}` : 'Nothing done that week'}</p>
                  )}
                  {e.nextStep && (
                    <p className="mt-1 text-xs text-gray-600 dark:text-zinc-300">
                      Next step: <span className={task?.status === 'done' ? 'line-through text-gray-400 dark:text-zinc-500' : ''}>{e.nextStep}</span>
                      {task?.status === 'done' && <span className="text-gray-500 dark:text-zinc-400"> (done)</span>}
                    </p>
                  )}
                  {action && <p className="mt-1 text-xs font-medium text-gray-600 dark:text-zinc-300">{action}</p>}
                </li>
              );
            })}
          </ol>
          {entries.length > shown && (
            <button onClick={() => setShown(n => n + JOURNAL_PAGE)}
              className="mt-3 min-h-[36px] text-sm text-teal-700 dark:text-teal-400 hover:underline cursor-pointer">
              Show older check-ins ({entries.length - shown})
            </button>
          )}
        </>
      )}
    </section>
  );
}
