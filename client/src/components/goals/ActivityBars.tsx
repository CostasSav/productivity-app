import { useState } from 'react';
import { lastWeeks } from '../../utils/goals';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthOf = (day: string) => Number(day.slice(5, 7)) - 1;
const weekLabel = (monday: string) => `Week of ${Number(monday.slice(8, 10))} ${MONTHS[monthOf(monday)]} ${monday.slice(0, 4)}`;
const doneText = (n: number) => `${n} done`;

interface Props {
  /** Monday (YYYY-MM-DD) -> things done that week. */
  weeks: Record<string, number>;
  today: string;
  color: string;
  /** How many weeks back, ending with this week. */
  count?: number;
  /** Small, label-free version for cards (the parent is a button, so no own interaction). */
  compact?: boolean;
}

/** Weekly activity as one series of columns in the goal colour. */
export function ActivityBars({ weeks, today, color, count = 52, compact = false }: Props) {
  const mondays = lastWeeks(today, count);
  const values = mondays.map(m => weeks[m] ?? 0);
  const total = values.reduce((a, b) => a + b, 0);
  const max = Math.max(1, ...values);
  const [active, setActive] = useState<number | null>(null);
  const summary = `${total} done in the last ${count} weeks`;

  const bars = (
    <span className={`flex items-end gap-[2px] ${compact ? 'h-6' : 'h-24'} border-b border-gray-200 dark:border-zinc-800`}>
      {values.map((v, i) => (
        <span key={mondays[i]} className="relative flex-1 max-w-6 h-full flex items-end"
          onMouseEnter={compact ? undefined : () => setActive(i)}>
          {v > 0 && (
            <span className="block w-full rounded-t-[4px] transition-opacity"
              style={{ height: `${Math.max(8, (v / max) * 100)}%`, backgroundColor: color, opacity: active === null || active === i ? 1 : 0.45 }} />
          )}
        </span>
      ))}
    </span>
  );

  if (compact) {
    return (
      <span className="block">
        <span className="sr-only">{summary}</span>
        <span aria-hidden className="block">{bars}</span>
      </span>
    );
  }

  // Month names under the first week that starts in each month; skip one too close to the left edge.
  const monthMarks = mondays
    .map((m, i) => ({ i, m }))
    .filter(({ i, m }) => i > 0 && monthOf(m) !== monthOf(mondays[i - 1]) && i < count - 1);

  const move = (delta: number) => setActive(a => Math.min(count - 1, Math.max(0, (a ?? count - 1) + delta)));

  return (
    <figure className="m-0">
      <div
        role="group" tabIndex={0}
        aria-label={`Weekly activity chart. ${summary}. Use the arrow keys to read each week.`}
        onMouseLeave={() => setActive(null)}
        onFocus={() => setActive(a => a ?? count - 1)}
        onBlur={() => setActive(null)}
        onKeyDown={e => {
          if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1); }
          else if (e.key === 'ArrowRight') { e.preventDefault(); move(1); }
          else if (e.key === 'Home') { e.preventDefault(); setActive(0); }
          else if (e.key === 'End') { e.preventDefault(); setActive(count - 1); }
        }}
        className="relative rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-4 dark:focus-visible:ring-offset-[#09090b]"
      >
        {bars}
        {active !== null && (
          <div role="status" aria-live="polite"
            className="pointer-events-none absolute -top-2 -translate-y-full z-10 px-2 py-1 rounded-md text-xs whitespace-nowrap shadow-lg bg-gray-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
            style={{ left: `clamp(0%, ${((active + 0.5) / count) * 100}% - 3.5rem, calc(100% - 7rem))` }}>
            <span className="block text-[11px] opacity-75">{weekLabel(mondays[active])}</span>
            <span className="font-semibold tabular-nums">{doneText(values[active])}</span>
          </div>
        )}
      </div>
      <div aria-hidden className="relative h-4 mt-1 text-[11px] text-gray-400 dark:text-zinc-500">
        {monthMarks.map(({ i, m }) => (
          // On narrow screens every other month, so the names don't run together.
          <span key={m} className={`absolute top-0 ${monthOf(m) % 2 ? 'max-sm:hidden' : ''}`} style={{ left: `${(i / count) * 100}%` }}>{MONTHS[monthOf(m)]}</span>
        ))}
      </div>
      <table className="sr-only">
        <caption>Things done per week, last {count} weeks</caption>
        <thead><tr><th scope="col">Week</th><th scope="col">Done</th></tr></thead>
        <tbody>
          {mondays.map((m, i) => <tr key={m}><th scope="row">{weekLabel(m)}</th><td>{values[i]}</td></tr>)}
        </tbody>
      </table>
    </figure>
  );
}
