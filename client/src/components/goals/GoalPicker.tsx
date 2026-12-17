import { useGoals } from '../../hooks/useGoals';
import { GOAL_STATUS_LABEL, isOpenGoal } from '../../utils/goals';

interface GoalPickerProps {
  value: number | null | undefined;
  onChange: (goalId: number | null) => void;
  /** Shown for "no goal of its own", e.g. the goal a task gets from its section. */
  noneLabel?: string;
  id?: string;
  className?: string;
}

/**
 * Native select: reliable on phones and with a keyboard. Lists active and paused goals;
 * a closed goal the item still points to stays listed so the value is never lost silently.
 */
export function GoalPicker({ value, onChange, noneLabel = 'No goal', id, className }: GoalPickerProps) {
  const { goals } = useGoals();
  const options = goals.filter(g => isOpenGoal(g) || g.id === value);
  return (
    <select id={id} value={value ?? ''} onChange={e => onChange(e.target.value ? Number(e.target.value) : null)}
      className={className ?? 'w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white dark:bg-gray-700 dark:border-gray-600 dark:text-gray-100'}>
      <option value="">{noneLabel}</option>
      {options.map(g => (
        <option key={g.id} value={g.id}>
          {g.icon} {g.title}{g.status === 'active' ? '' : ` (${GOAL_STATUS_LABEL[g.status].toLowerCase()})`}
        </option>
      ))}
    </select>
  );
}
