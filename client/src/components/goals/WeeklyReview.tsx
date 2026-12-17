import { useId, useMemo, useState } from 'react';
import type { Goal, GoalReview, GoalReviewState, ReviewAction, ReviewCheck } from '../../types';
import { useSubmitGoalReview } from '../../hooks/useGoals';
import { Modal } from '../ui/Modal';
import { REVIEW_CHECKS, REVIEW_CHECK_LABEL, formatGoalDate, movedPrefill } from '../../utils/goals';

interface Draft {
  check: ReviewCheck | null;
  moved: string;
  nextStep: string;
  action: ReviewAction | null;
  newTargetDate: string;
}

const CHECK_STYLE: Record<ReviewCheck, string> = {
  on_track: 'peer-checked:border-emerald-500 peer-checked:bg-emerald-50 peer-checked:text-emerald-800 dark:peer-checked:bg-emerald-950/40 dark:peer-checked:text-emerald-200',
  slipping: 'peer-checked:border-amber-500 peer-checked:bg-amber-50 peer-checked:text-amber-800 dark:peer-checked:bg-amber-950/40 dark:peer-checked:text-amber-200',
  stuck: 'peer-checked:border-red-500 peer-checked:bg-red-50 peer-checked:text-red-800 dark:peer-checked:bg-red-950/40 dark:peer-checked:text-red-200',
};

/** Icon for each check: the label always goes with it, never colour alone. */
export function CheckIcon({ check, className = 'w-4 h-4' }: { check: ReviewCheck; className?: string }) {
  const common = { 'aria-hidden': true, viewBox: '0 0 20 20', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, className };
  if (check === 'on_track') return <svg {...common}><path d="M4 10.5l3.5 3.5L16 6" /></svg>;
  if (check === 'slipping') return <svg {...common}><path d="M3 6l5 5 3-3 6 6" /><path d="M17 9v5h-5" /></svg>;
  return <svg {...common}><circle cx="10" cy="10" r="7" /><path d="M6.5 13.5l7-7" /></svg>;
}

const input = 'w-full border rounded px-3 py-2 text-sm bg-white dark:bg-zinc-900 border-gray-300 dark:border-zinc-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-teal-500';
const label = 'block text-sm font-medium text-gray-800 dark:text-gray-100';
const hint = 'text-xs text-gray-500 dark:text-zinc-400';
const btn = 'min-h-[40px] px-4 rounded text-sm font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 disabled:opacity-50 disabled:cursor-not-allowed';

const tomorrow = (today: string) => new Date(Date.parse(today + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10);

/** The weekly review: one active goal per step, then everything is saved at once. */
export function WeeklyReview({ state, goals, onClose, onDone }: {
  state: GoalReviewState; goals: Goal[]; onClose: () => void; onDone: (review: GoalReview) => void;
}) {
  const submit = useSubmitGoalReview();
  const steps = useMemo(() => state.goals
    .map(s => ({ ...s, goal: goals.find(g => g.id === s.goalId) }))
    .filter((s): s is typeof s & { goal: Goal } => !!s.goal), [state.goals, goals]);
  const [drafts, setDrafts] = useState<Record<number, Draft>>(() => Object.fromEntries(steps.map(s => [s.goalId, {
    check: null, moved: movedPrefill(s.recent), nextStep: '', action: null, newTargetDate: '',
  }])));
  const [index, setIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const ids = useId();

  const step = steps[index];
  if (!step) return null;
  const blank = (recent: typeof step.recent): Draft => ({ check: null, moved: movedPrefill(recent), nextStep: '', action: null, newTargetDate: '' });
  const draft = drafts[step.goalId] ?? blank(step.recent);
  const set = (patch: Partial<Draft>) => { setError(null); setDrafts(d => ({ ...d, [step.goalId]: { ...(d[step.goalId] ?? blank(step.recent)), ...patch } })); };
  const last = index === steps.length - 1;
  const recentText = movedPrefill(step.recent);

  const stepError = (d: Draft): string | null => {
    if (!d.check) return 'Choose how this goal is going.';
    if (d.action === 'extended' && !(d.newTargetDate > state.today)) return 'Pick a new target date after today.';
    return null;
  };

  const next = async () => {
    const problem = stepError(draft);
    if (problem) { setError(problem); return; }
    if (!last) { setIndex(i => i + 1); return; }
    const missing = steps.findIndex(s => !drafts[s.goalId]?.check);
    if (missing >= 0) { setIndex(missing); setError('Choose how this goal is going.'); return; }
    try {
      const review = await submit.mutateAsync({
        dueDay: state.dueDay,
        entries: steps.map(s => {
          const d = drafts[s.goalId]!;
          return {
            goalId: s.goalId, check: d.check!, moved: d.moved.trim() || null, nextStep: d.nextStep.trim() || null,
            action: d.action, newTargetDate: d.action === 'extended' ? d.newTargetDate : null,
          };
        }),
      });
      onDone(review);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the review');
    }
  };

  const quickAction = (action: 'paused' | 'dropped', text: string) => (
    <button type="button" aria-pressed={draft.action === action} onClick={() => set({ action: draft.action === action ? null : action })}
      className={`min-h-[36px] px-3 rounded border text-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500
        ${draft.action === action
          ? 'border-gray-800 bg-gray-800 text-white dark:border-zinc-200 dark:bg-zinc-200 dark:text-zinc-900'
          : 'border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-white/[0.06]'}`}>
      {text}
    </button>
  );

  const actionNote = draft.action === 'paused' ? 'This goal will be paused when you finish the review.'
    : draft.action === 'dropped' ? 'This goal will be dropped (it moves to the archive) when you finish.'
    : draft.action === 'achieved' ? 'This goal will be marked achieved when you finish. Well done.'
    : null;

  return (
    <Modal title="Weekly review" onClose={onClose} footer={
      <div className="w-full flex flex-wrap items-center justify-between gap-2">
        <span className={`${hint} tabular-nums`}>Goal {index + 1} of {steps.length}</span>
        <span className="flex gap-2">
          <button type="button" onClick={() => { setError(null); setIndex(i => i - 1); }} disabled={index === 0 || submit.isPending}
            className={`${btn} border border-gray-300 dark:border-zinc-700 text-gray-700 dark:text-zinc-200 hover:bg-gray-50 dark:hover:bg-white/[0.06]`}>
            Back
          </button>
          <button type="button" onClick={next} disabled={submit.isPending} className={`${btn} bg-teal-600 hover:bg-teal-700 text-white`}>
            {submit.isPending ? 'Saving…' : last ? 'Finish review' : 'Next goal'}
          </button>
        </span>
      </div>
    }>
      <div className="space-y-5" key={step.goalId}>
        {/* Progress through the goals */}
        <div aria-hidden className="flex gap-1">
          {steps.map((s, i) => <span key={s.goalId} className={`h-1 flex-1 rounded-full ${i <= index ? 'bg-teal-500' : 'bg-gray-200 dark:bg-zinc-700'}`} />)}
        </div>

        <div className="flex items-start gap-3">
          <span aria-hidden className="flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-xl" style={{ backgroundColor: step.goal.color + '1f' }}>{step.goal.icon}</span>
          <div className="min-w-0">
            <h3 className="font-semibold text-gray-900 dark:text-gray-100 break-words">{step.goal.title}</h3>
            <p className={hint}>{recentText ? `Last 7 days: ${recentText}` : 'Nothing done for it in the last 7 days'}</p>
          </div>
        </div>

        {step.goal.why && (
          <blockquote className="m-0 px-3 py-2 rounded border-l-[3px] text-sm text-gray-700 dark:text-zinc-200 bg-gray-50 dark:bg-white/[0.04]" style={{ borderColor: step.goal.color }}>
            <span className={`${hint} block font-semibold uppercase tracking-wide`}>Why it matters</span>
            {step.goal.why}
          </blockquote>
        )}

        <fieldset>
          <legend className={label}>How is it going?</legend>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {REVIEW_CHECKS.map(c => (
              <label key={c} className="relative cursor-pointer">
                <input type="radio" name={`${ids}-check`} value={c} checked={draft.check === c} onChange={() => set({ check: c })}
                  className="peer sr-only" />
                <span className={`flex flex-col items-center justify-center gap-1 min-h-[64px] px-2 rounded border text-sm font-medium text-center
                  border-gray-300 text-gray-700 dark:border-zinc-700 dark:text-zinc-200 hover:bg-gray-50 dark:hover:bg-white/[0.04]
                  peer-focus-visible:ring-2 peer-focus-visible:ring-teal-500 ${CHECK_STYLE[c]}`}>
                  <CheckIcon check={c} className="w-5 h-5" />
                  {REVIEW_CHECK_LABEL[c]}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor={`${ids}-moved`} className={label}>What moved?</label>
          <textarea id={`${ids}-moved`} rows={2} maxLength={2000} value={draft.moved} onChange={e => set({ moved: e.target.value })}
            placeholder="What you did, learned or got stuck on" className={`${input} mt-1.5 resize-y`} />
        </div>

        <div>
          <label htmlFor={`${ids}-next`} className={label}>Next step <span className="font-normal text-gray-500 dark:text-zinc-400">(optional)</span></label>
          <input id={`${ids}-next`} maxLength={200} value={draft.nextStep} onChange={e => set({ nextStep: e.target.value })}
            placeholder="One small thing for this week" className={`${input} mt-1.5`} />
          <p className={`${hint} mt-1`}>Added to your tasks, linked to this goal.</p>
        </div>

        {step.overdue && step.goal.targetDate ? (
          <fieldset className="rounded border border-amber-200 bg-amber-50/60 dark:border-amber-900/50 dark:bg-amber-950/20 p-3">
            <legend className="sr-only">Target date passed</legend>
            <p className="text-sm font-medium text-amber-900 dark:text-amber-100">The target date ({formatGoalDate(step.goal.targetDate)}) has passed.</p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-sm text-gray-800 dark:text-zinc-100">
              {([[null, 'Decide later'], ['achieved', 'Achieved'], ['extended', 'Extend the date'], ['dropped', 'Drop it']] as const).map(([value, text]) => (
                <label key={text} className="inline-flex items-center gap-2 min-h-[32px] cursor-pointer">
                  <input type="radio" name={`${ids}-overdue`} checked={draft.action === value} onChange={() => set({ action: value })} className="accent-teal-600 w-4 h-4" />
                  {text}
                </label>
              ))}
            </div>
            {draft.action === 'extended' && (
              <div className="mt-2">
                <label htmlFor={`${ids}-date`} className="block text-xs font-medium text-gray-700 dark:text-zinc-300">New target date</label>
                <input id={`${ids}-date`} type="date" min={tomorrow(state.today)} value={draft.newTargetDate} onChange={e => set({ newTargetDate: e.target.value })}
                  className={`${input} mt-1 max-w-[12rem]`} />
              </div>
            )}
          </fieldset>
        ) : (
          <div>
            <p className={hint}>Not the right goal for now?</p>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {quickAction('paused', 'Pause it')}
              {quickAction('dropped', 'Drop it')}
            </div>
          </div>
        )}
        {actionNote && <p className={hint}>{actionNote}</p>}

        {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      </div>
    </Modal>
  );
}
