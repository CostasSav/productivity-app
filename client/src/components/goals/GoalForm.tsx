import { useState } from 'react';
import type { Goal, GoalInput } from '../../types';
import { Modal } from '../ui/Modal';
import { ACTIVE_GOAL_SOFT_LIMIT, GOAL_ICONS } from '../../utils/goals';

const PALETTE = ['#14b8a6', '#6366f1', '#8b5cf6', '#ec4899', '#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#64748b'];
const inputCls = 'w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white dark:bg-gray-700 dark:border-gray-600 dark:text-gray-100 dark:placeholder-gray-500';
const labelCls = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1';
const hintCls = 'text-xs text-gray-500 dark:text-gray-400 mb-1.5';

interface GoalFormProps {
  initial?: Goal;
  /** Year preset for a new goal (the new-year card sets next year's goals). */
  defaultYear?: number;
  /** Active goals today, for the soft-limit warning on a new goal. */
  activeCount: number;
  onSave: (data: GoalInput) => Promise<unknown>;
  onClose: () => void;
}

export function GoalForm({ initial, defaultYear, activeCount, onSave, onClose }: GoalFormProps) {
  const thisYear = new Date().getFullYear();
  const [title, setTitle] = useState(initial?.title ?? '');
  const [why, setWhy] = useState(initial?.why ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [targetDate, setTargetDate] = useState(initial?.targetDate ?? '');
  const [year, setYear] = useState(initial?.year ?? defaultYear ?? thisYear);
  const [icon, setIcon] = useState(initial?.icon ?? GOAL_ICONS[0]);
  const [color, setColor] = useState(initial?.color ?? PALETTE[0]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const overLimit = !initial && activeCount >= ACTIVE_GOAL_SOFT_LIMIT;

  const handleSubmit = async () => {
    if (!title.trim()) { setError('Give the goal a title'); return; }
    if (!Number.isInteger(year) || year < 2000 || year > 2100) { setError('Year must be between 2000 and 2100'); return; }
    setSaving(true);
    setError(null);
    try {
      await onSave({ title: title.trim(), why: why.trim() || null, description: description.trim() || null, targetDate: targetDate || null, year, icon, color });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the goal');
      setSaving(false);
    }
  };

  return (
    <Modal
      title={initial ? 'Edit goal' : 'New goal'}
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose} className="px-4 py-3 min-h-[44px] rounded text-gray-600 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200 cursor-pointer">Cancel</button>
          <button onClick={handleSubmit} disabled={saving}
            className="px-4 py-3 min-h-[44px] bg-teal-600 text-white rounded hover:bg-teal-700 disabled:opacity-50 cursor-pointer active:opacity-90">
            {saving ? 'Saving…' : initial ? 'Save changes' : 'Create goal'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <p role="alert" className="text-red-600 dark:text-red-400 text-sm">{error}</p>}
        {overLimit && (
          <p className="text-sm rounded border border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800/50 dark:bg-amber-900/20 dark:text-amber-200 px-3 py-2">
            You already have {activeCount} active goals. Too many at once is how goals get forgotten: you can still add this one, or pause another first.
          </p>
        )}

        <div>
          <label htmlFor="goal-title" className={labelCls}>Goal *</label>
          <input id="goal-title" autoFocus value={title} onChange={e => setTitle(e.target.value)} maxLength={200}
            className={inputCls} placeholder="e.g. Become good at robotics" />
        </div>

        <div>
          <label htmlFor="goal-why" className={labelCls}>Why it matters</label>
          <p className={hintCls}>You'll read this when the goal has gone quiet. Write it for that moment.</p>
          <textarea id="goal-why" value={why} onChange={e => setWhy(e.target.value)} rows={3} maxLength={5000}
            className={inputCls + ' resize-y'} placeholder="What will it change for you?" />
        </div>

        <div>
          <label htmlFor="goal-description" className={labelCls}>What "good" looks like</label>
          <textarea id="goal-description" value={description} onChange={e => setDescription(e.target.value)} rows={2} maxLength={5000}
            className={inputCls + ' resize-y'} placeholder="How will you know you got there?" />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="goal-target" className={labelCls}>Target date</label>
            <input id="goal-target" type="date" value={targetDate}
              onChange={e => { setTargetDate(e.target.value); if (e.target.value && !initial) setYear(Number(e.target.value.slice(0, 4))); }}
              className={inputCls + ' [color-scheme:light] dark:[color-scheme:dark]'} />
          </div>
          <div>
            <label htmlFor="goal-year" className={labelCls}>Year</label>
            <input id="goal-year" type="number" inputMode="numeric" min={2000} max={2100} value={year}
              onChange={e => setYear(Number(e.target.value))} className={inputCls} />
          </div>
        </div>

        <fieldset>
          <legend className={labelCls}>Icon</legend>
          <div className="flex flex-wrap gap-1 p-2 rounded bg-gray-50 dark:bg-gray-900/40">
            {GOAL_ICONS.map(e => (
              <button key={e} type="button" onClick={() => setIcon(e)} aria-label={`Icon ${e}`} aria-pressed={icon === e}
                className={`w-10 h-10 text-xl rounded leading-none cursor-pointer transition-colors ${icon === e ? 'bg-white dark:bg-gray-600 ring-2 ring-teal-500 shadow-sm' : 'hover:bg-white dark:hover:bg-gray-700'}`}>
                {e}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className={labelCls}>Colour</legend>
          <div className="flex flex-wrap gap-2">
            {PALETTE.map(c => (
              <button key={c} type="button" onClick={() => setColor(c)} aria-label={`Colour ${c}`} aria-pressed={color === c}
                className={`w-8 h-8 rounded-full cursor-pointer transition-transform ${color === c ? 'ring-2 ring-offset-2 ring-gray-400 dark:ring-offset-gray-800 scale-110' : ''}`}
                style={{ backgroundColor: c }} />
            ))}
          </div>
        </fieldset>
      </div>
    </Modal>
  );
}
