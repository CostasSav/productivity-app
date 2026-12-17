import type { Goal } from '../../types';

/** Small chip naming the goal an item serves. Clickable when onClick is given. */
export function GoalTag({ goal, onClick, inherited = false }: { goal: Pick<Goal, 'title' | 'icon' | 'color'>; onClick?: () => void; inherited?: boolean }) {
  const label = inherited ? `Goal (through its section): ${goal.title}` : `Goal: ${goal.title}`;
  // The goal colour darkened for light mode so the text stays readable on its own tint.
  const className = 'inline-flex items-center gap-1 max-w-[14rem] text-xs px-2 py-0.5 rounded-full font-medium text-[color-mix(in_srgb,var(--goal)_55%,black)] dark:text-[var(--goal)]';
  const style = { backgroundColor: goal.color + '1f', '--goal': goal.color } as React.CSSProperties;
  const content = (
    <>
      <span aria-hidden className="leading-none">{goal.icon}</span>
      <span className="truncate">{goal.title}</span>
    </>
  );
  return onClick ? (
    <button type="button" onClick={onClick} title={label} aria-label={label}
      className={`${className} cursor-pointer hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500`} style={style}>
      {content}
    </button>
  ) : (
    <span title={label} className={className} style={style}>{content}</span>
  );
}
