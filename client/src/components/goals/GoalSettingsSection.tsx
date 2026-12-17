import { useEffect, useState } from 'react';
import { useGoalSettings, useUpdateGoalSettings } from '../../hooks/useGoals';
import { WEEKDAYS } from '../../utils/goals';

type Field = 'quietDays' | 'neglectedDays';

const ROWS: { field: Field; label: string; hint: string; tone: string }[] = [
  { field: 'quietDays', label: 'Quiet after', hint: 'Amber flag on an active goal with nothing done for this long', tone: 'bg-amber-400' },
  { field: 'neglectedDays', label: 'Neglected after', hint: 'Red flag, for a goal that has been forgotten', tone: 'bg-red-500' },
];

/** The thresholds behind the Quiet and Neglected flags, and the weekly review day (one setting for every goal). */
export function GoalSettingsSection() {
  const { data } = useGoalSettings();
  const update = useUpdateGoalSettings();
  const [draft, setDraft] = useState<Record<Field, string>>({ quietDays: '', neglectedDays: '' });
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (data) setDraft({ quietDays: String(data.quietDays), neglectedDays: String(data.neglectedDays) });
  }, [data]);

  const commit = async (field: Field, raw: string) => {
    if (!data) return;
    const value = Number(raw);
    if (raw === String(data[field])) return;
    if (!Number.isInteger(value) || value < 1 || value > 365) {
      setError('Use a whole number of days between 1 and 365.');
      return;
    }
    try {
      await update.mutateAsync({ [field]: value });
      setError(null);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save');
      setDraft(d => ({ ...d, [field]: String(data[field]) }));
    }
  };

  const changeReviewDay = async (reviewDay: number) => {
    try {
      await update.mutateAsync({ reviewDay });
      setError(null);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save');
    }
  };

  return (
    <section aria-labelledby="goal-settings-title" className="bg-white dark:bg-[#09090b] border border-gray-200 dark:border-zinc-800/60 rounded-xl overflow-hidden mb-6">
      <div className="flex items-baseline justify-between px-5 pt-5 pb-2">
        <h2 id="goal-settings-title" className="text-xs font-semibold text-gray-400 dark:text-zinc-500 uppercase tracking-wide">Goals</h2>
        <span role="status" className="text-xs text-teal-600 dark:text-teal-400">{saved ? 'Saved' : ''}</span>
      </div>
      {ROWS.map(({ field, label, hint, tone }) => (
        <div key={field} className="flex items-center justify-between gap-4 px-5 py-4 border-b border-gray-100 dark:border-zinc-800/60">
          <div className="min-w-0">
            <label htmlFor={`goal-${field}`} className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-200">
              <span aria-hidden className={`w-2 h-2 rounded-full ${tone}`} />{label}
            </label>
            <p className="text-xs text-gray-400 dark:text-zinc-500 mt-0.5">{hint}</p>
          </div>
          <span className="flex items-center gap-2 flex-shrink-0">
            <input id={`goal-${field}`} type="number" inputMode="numeric" min={1} max={365} disabled={!data}
              value={draft[field]}
              onChange={e => setDraft(d => ({ ...d, [field]: e.target.value }))}
              onBlur={e => commit(field, e.currentTarget.value)}
              onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
              aria-describedby={error ? 'goal-settings-error' : undefined}
              className="w-20 text-sm text-right tabular-nums bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded px-2.5 py-1.5 text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-teal-500" />
            <span className="text-sm text-gray-500 dark:text-zinc-400">days</span>
          </span>
        </div>
      ))}
      <div className="flex items-center justify-between gap-4 px-5 py-4">
        <div className="min-w-0">
          <label htmlFor="goal-reviewDay" className="text-sm font-medium text-gray-700 dark:text-gray-200">Weekly review from</label>
          <p className="text-xs text-gray-400 dark:text-zinc-500 mt-0.5">The review card shows on Today from this day until you finish or skip it</p>
        </div>
        <select id="goal-reviewDay" disabled={!data || update.isPending} value={data?.reviewDay ?? 0}
          onChange={e => changeReviewDay(Number(e.target.value))}
          className="flex-shrink-0 text-sm bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded px-2.5 py-1.5 text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-teal-500">
          {WEEKDAYS.map((day, i) => <option key={day} value={i}>{day}</option>)}
        </select>
      </div>
      {error && <p id="goal-settings-error" role="alert" className="px-5 pb-4 -mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>}
    </section>
  );
}
