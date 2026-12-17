import { Task } from '../types';
interface TodayProps { onFocusTask?: (task: Task) => void; onNavigateGratitude?: () => void; onNavigateGrocery?: () => void; onNavigateSleep?: () => void; onOpenGoal?: (id: number) => void; onOpenGoals?: (createYear?: number) => void; }
export declare function Today(props: TodayProps): JSX.Element;