export type TaskStatus = 'todo' | 'in_progress' | 'done';
export type Priority = 'low' | 'medium' | 'high';
export type RecurrenceType = 'daily' | 'weekly' | 'monthly';

export interface SubTask {
  id: number;
  title: string;
  status: 'todo' | 'done';
}

export interface Section {
  id: number;
  name: string;
  color: string; // hex color, e.g. '#6366f1'
  created_at: string;
  updated_at?: string | null;  // ISO timestamp; enables conflict detection with external bridges
  source?: string | null;      // e.g. "vault:wiki/projects/<page>.md"; null = app-native
  goal_id?: number | null;     // the long-term goal this section serves
}

export interface Task {
  // Absent means legacy/ambiguous; never infer an unissued recurrence from status.
  recurrenceIssued?: boolean;
  id: number;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: Priority;
  deadline: string | null;
  note_id: number | null;
  section_id: number | null;
  recurrence: RecurrenceType | null;
  recurrence_day: number | null;
  recurrence_time: string | null;
  subtasks: SubTask[];
  pinnedToday: boolean;
  pinnedAt: string | null;
  goal_id?: number | null;      // its own goal; null = its section's goal, if any
  completed_at?: string | null; // when it was last marked done; null while not done
  created_at: string;
  updated_at: string;
}

export interface PomodoroSession {
  id: number;
  taskId: number | null;
  taskTitle: string;
  startedAt: string;  // ISO timestamp
  completedAt: string; // ISO timestamp
  type: 'work' | 'break';
}

export type HabitFrequency = 'daily' | 'weekly' | 'weekly_count';

export interface Habit {
  id: number;
  name: string;
  description: string | null;
  sectionId: number | null;
  color: string;
  icon: string;
  frequency: HabitFrequency;
  targetDays: number[]; // day-of-week numbers 0-6; used by 'weekly' mode
  targetCount: number | null; // used by 'weekly_count' mode
  order: number;
  goalId?: number | null;
  createdAt: string;
  archivedAt: string | null;
}

export interface HabitLog {
  id: number;
  habitId: number;
  completedAt: string;
  note: string | null;
}

export interface GratitudeEntry {
  id: number;
  date: string;             // YYYY-MM-DD, one per day max
  items: string[];          // exactly 3 strings
  mood: number | null;      // 1-5, recorded after ritual
  completedAt: string;      // ISO timestamp
  durationSeconds: number;
  streak: number;           // consecutive-day streak, stored at save time
}

export interface GratitudeSettings {
  reminderEnabled: boolean;
  reminderTime: string;       // "HH:MM"
  onboardingComplete: boolean;
  totalEntries: number;
  longestStreak: number;
  currentStreak: number;
}

export interface Note {
  id: number;
  title: string;
  content: string;
  summary: string | null;
  section_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface SleepEntry {
  id: number;
  date: string;            // YYYY-MM-DD — morning of wake-up
  bedtime: string;         // HH:MM
  wakeTime: string;        // HH:MM
  durationMinutes: number; // integer
  quality: number;         // 1–5
  energy: number;          // 1–5
  note: string | null;
  createdAt: string;       // ISO timestamp
}

export interface SleepSettings {
  sleepTarget: number;              // hours, default 7.5
  weekStartsOn: 0 | 1;             // 0 = Sunday, 1 = Monday
  aiInsightLastGenerated: string | null; // YYYY-MM-DD
  aiInsightText: string | null;
}

export interface SleepStats {
  averageDuration7d: number | null;
  averageDuration30d: number | null;
  averageQuality7d: number | null;
  currentSleepDebt: number;
  consistencyScore: number;
  weekdayAvgDuration: number | null;
  weekendAvgDuration: number | null;
  longestStreak: number;
  currentStreak: number;
}

export const GROCERY_CATEGORIES = [
  'Produce', 'Meat & Fish', 'Dairy & Eggs', 'Bakery',
  'Frozen', 'Pantry', 'Drinks', 'Snacks',
  'Cleaning', 'Personal Care', 'Other',
] as const;

export type GroceryCategory = typeof GROCERY_CATEGORIES[number];

export interface GroceryItem {
  id: number;
  name: string;
  quantity: number;
  unit: string;
  category: GroceryCategory;
  checked: boolean;
  addedAt: string;
  note: string | null;
  order: number;
}

export interface GroceryStaple {
  id: number;
  name: string;
  quantity: number;
  unit: string;
  category: GroceryCategory;
}

// ── Bibliotheca ───────────────────────────────────────────────────────────────

export type BookStatus = 'reading' | 'finished' | 'want-to-read' | 'dnf';

export interface Book {
  id: number;
  title: string;
  author: string;
  coverUrl: string | null;
  openLibraryKey: string | null;
  totalPages: number | null;
  currentPage: number;
  status: BookStatus;
  rating: number | null; // 0.5–5 in 0.5 increments, null if unrated
  genre: string | null;
  tags: string[];
  synopsis: string | null;
  dnfReason: string | null;
  recommendedBy: string | null;
  startedAt: string | null;  // ISO timestamp
  finishedAt: string | null; // ISO timestamp
  wantToReadOrder: number;
  createdAt: string;
}

export interface BookNote {
  id: number;
  bookId: number;
  content: string;
  pageNumber: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface BookQuote {
  id: number;
  bookId: number;
  text: string;
  pageNumber: number | null;
  createdAt: string;
}

export interface BookLearning {
  id: number;
  bookId: number;
  term: string;
  definition: string;
  pageNumber: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface BibliothecaSettings {
  yearlyGoal: number;
  currentYear: number;
}

export interface BookStats {
  totalFinished: number;
  finishedThisYear: number;
  yearlyGoal: number;
  averageRating: number | null;
  totalPages: number;
  byGenre: { genre: string; count: number }[];
  byYear: { year: number; count: number }[];
  totalQuotes: number;
  totalLearnings: number;
  currentlyReading: Book[];
}

export interface BookWithCounts extends Book {
  notesCount: number;
  quotesCount: number;
  learningsCount: number;
}

// ── Project planning ─────────────────────────────────────────────────────────
// Planning items are "linked but independent": they never modify real tasks.

export interface PlanningLegendEntry {
  color: string;
  label: string;
}

export interface Planning {
  id: number;
  name: string;
  sectionId: number | null;
  startDate: string;          // YYYY-MM-DD, always a Monday
  weekCount: number;
  targetDate: string | null;  // YYYY-MM-DD, drives S-n countdown labels
  highlightedWeeks: string[]; // Monday dates
  legend: PlanningLegendEntry[];
  ignoredTaskIds: number[];   // section tasks never to suggest again
  titleColumnWidth: number;   // px, left panel Title column (150-600)
  /** Display order of groups; never rewrites the groups' `order` (the custom order). */
  groupSortMode: 'custom' | 'deadline' | 'priority';
  goalId?: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface PlanningGroup {
  id: number;
  planningId: number;
  taskId: number | null;      // parent task the group was imported from
  name: string;
  /** Stored value; a group whose linked task exists reads the task's priority instead (this is its snapshot). */
  priority: Priority | null;
  order: number;
  collapsed: boolean;
}

export interface PlanningSegment {
  id: string;     // client-generatable so optimistic drags keep a stable id
  start: string;  // Monday
  end: string;    // Monday, inclusive
  color: string;
}

export interface PlanningItem {
  id: number;
  planningId: number;
  groupId: number | null;    // null = root level
  taskId: number | null;     // link to a real task (parent task for subtask links)
  subtaskId: number | null;  // subtask ids are only unique within their task
  title: string;             // fallback snapshot for linked items
  owner: string | null;
  progress: number;          // 0-100, only used when unlinked
  progressBeforeDone: number | null; // standalone: progress to restore when unchecked
  order: number;
  segments: PlanningSegment[];
}

/** A task deadline moved by a segment change in the same request. */
export interface DeadlineSync {
  taskId: number;
  from: string | null;
  to: string;
}

export interface PlanningSummary extends Planning {
  itemCount: number;
}

export interface PlanningDetail extends Planning {
  groups: PlanningGroup[];
  items: PlanningItem[];
}

// ── Meetings (time boxes linked to notes) ─────────────────────────────────────
// 'local': a time box created in the app. 'external': app-side data attached to
// one occurrence of a read-only calendar feed event (its id is stable per occurrence).

export type MeetingKind = 'local' | 'external';

export interface Meeting {
  id: number;
  kind: MeetingKind;
  externalId: string | null;  // external only: the feed event's occurrence id
  feedId: string | null;      // external only
  title: string | null;       // local: the title; external: custom title (null = feed title)
  sourceTitle: string | null; // external only: feed title when last linked or renamed
  start: string;              // UTC ISO
  end: string;                // UTC ISO
  allDay: boolean;
  noteId: number | null;
  createdAt: string;
  updatedAt: string;
}

// ── Goals (long-term goals that tasks, sections, habits and plannings serve) ──

export type GoalStatus = 'active' | 'paused' | 'achieved' | 'dropped';

export interface GoalMilestone {
  id: number;                 // unique within its goal
  title: string;
  targetDate: string | null;  // YYYY-MM-DD
  completedAt: string | null; // ISO; null = not done
}

export interface Goal {
  id: number;
  title: string;
  why: string | null;          // why it matters, read back when the goal goes quiet
  description: string | null;  // what "good" looks like
  targetDate: string | null;   // YYYY-MM-DD
  year: number;                // the year the goal was set for
  status: GoalStatus;
  color: string;               // #rrggbb
  icon: string;                // emoji
  milestones: GoalMilestone[]; // in display order
  order: number;
  statusChangedAt: string;
  createdAt: string;
  updatedAt: string;
}
