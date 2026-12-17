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
  color: string;
  created_at: string;
  updated_at?: string | null;
  source?: string | null;
  goal_id?: number | null;
}

export interface Task {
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
  completed_at?: string | null; // when it was last marked done
  created_at: string;
  updated_at: string;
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

export interface NoteListItem {
  id: number;
  title: string;
  summary: string | null;
  section_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface ExtractedTask {
  title: string;
  priority: Priority;
  deadline: string | null;
  subtasks: string[];
}

export interface SummaryResult {
  summary: string;
  keyPoints: string[];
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
  targetDays: number[]; // used by 'weekly' mode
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
  date: string;
  items: string[];
  mood: number | null;
  completedAt: string;
  durationSeconds: number;
  streak: number;
}

export interface GratitudeSettings {
  reminderEnabled: boolean;
  reminderTime: string;
  onboardingComplete: boolean;
  totalEntries: number;
  longestStreak: number;
  currentStreak: number;
}

export interface SleepEntry {
  id: number;
  date: string;
  bedtime: string;
  wakeTime: string;
  durationMinutes: number;
  quality: number;
  energy: number;
  note: string | null;
  createdAt: string;
}

export interface SleepSettings {
  sleepTarget: number;
  weekStartsOn: 0 | 1;
  aiInsightLastGenerated: string | null;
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

export interface PomodoroSession {
  id: number;
  taskId: number | null;
  taskTitle: string;
  startedAt: string;
  completedAt: string;
  type: 'work' | 'break';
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
  rating: number | null;
  genre: string | null;
  tags: string[];
  synopsis: string | null;
  dnfReason: string | null;
  recommendedBy: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  wantToReadOrder: number;
  createdAt: string;
}

export interface BookWithCounts extends Book {
  notesCount: number;
  quotesCount: number;
  learningsCount: number;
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

export interface BookQuoteWithBook extends BookQuote {
  bookTitle: string;
  bookAuthor: string;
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

export interface OpenLibraryResult {
  title: string;
  author: string;
  coverUrl: string | null;
  openLibraryKey: string | null;
  totalPages: number | null;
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
  targetDate: string | null;  // drives S-n countdown labels
  highlightedWeeks: string[]; // Monday dates
  legend: PlanningLegendEntry[];
  ignoredTaskIds: number[];   // section tasks never to suggest again
  titleColumnWidth: number;   // px, left panel Title column (150-600)
  /** Display order of groups; never rewrites the groups' `order` (the custom order). */
  groupSortMode: GroupSortMode;
  goalId?: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface PlanningGroup {
  id: number;
  planningId: number;
  taskId: number | null;      // parent task the group was imported from
  name: string;
  order: number;              // shares one ordering space with root-level items
  collapsed: boolean;
  /** Stored value; a group whose linked task exists reads the task's priority instead. */
  priority: Priority | null;
}

export interface PlanningSegment {
  id: string;
  start: string;              // Monday
  end: string;                // Monday, inclusive
  color: string;
}

export interface PlanningItem {
  id: number;
  planningId: number;
  groupId: number | null;     // null = root level
  taskId: number | null;      // parent task when subtaskId is set; null when dangling
  subtaskId: number | null;
  title: string;              // fallback snapshot for linked items
  owner: string | null;
  progress: number;           // 0-100, only used when unlinked
  progressBeforeDone: number | null; // standalone: progress restored when unchecked
  order: number;
  segments: PlanningSegment[];
}

export interface PlanningSummary extends Planning {
  itemCount: number;
}

export interface PlanningDetail extends Planning {
  groups: PlanningGroup[];
  items: PlanningItem[];
}

export type PlanningUpdate = Partial<Pick<Planning, 'name' | 'sectionId' | 'startDate' | 'weekCount' | 'targetDate' | 'highlightedWeeks' | 'legend' | 'titleColumnWidth' | 'groupSortMode' | 'goalId'>>;
export type GroupSortMode = 'custom' | 'deadline' | 'priority';
export type PlanningGroupUpdate = Partial<Pick<PlanningGroup, 'name' | 'order' | 'collapsed' | 'priority'>>;
export type PlanningItemUpdate = Partial<Pick<PlanningItem, 'groupId' | 'taskId' | 'subtaskId' | 'title' | 'owner' | 'progress' | 'progressBeforeDone' | 'order' | 'segments'>>;

/** A task deadline moved by a segment change, reported by the same request. */
export interface DeadlineSync {
  taskId: number;
  from: string | null;
  to: string;
}
export interface PlanningSegmentResult {
  item: PlanningItem;
  deadlineSync: DeadlineSync | null;
}
export type PlanningSegmentInput = Partial<PlanningSegment> & Pick<PlanningSegment, 'start' | 'end'>;
export type PlanningGroupDeleteMode = 'deleteItems' | 'moveToRoot';
export interface PlanningImportEntry {
  taskId: number;
  groupId: number | null;     // ignored for tasks with subtasks (they become their own group)
}
export interface PlanningImportResult {
  planning: PlanningDetail;
  skipped: number[];          // task ids that were already present
}
export interface PlanningReorder {
  groups?: { id: number; order: number }[];
  items?: { id: number; order: number; groupId: number | null }[];
}

// ── External calendars (read-only, from published .ics feeds) ─────────────────
export type CalendarFeedStatus = 'pending' | 'ok' | 'timeout' | 'http_error' | 'parse_error' | 'disabled';
export interface CalendarFeedInfo { id: string; label: string; color: string; lastSuccessAt: string | null; status: CalendarFeedStatus }
/**
 * start/end are UTC ISO strings; all-day events use UTC midnights of their dates with an exclusive end.
 * `meeting` and `sourceTitle` are added on the client when app data (a note link, a custom title,
 * or a time box created in the app) is merged in: see utils/meetings.ts.
 */
export interface CalendarEvent {
  id: string; feedId: string; title: string; start: string; end: string; allDay: boolean;
  meeting?: Meeting;
  /** The feed's own title when a custom title replaces it. */
  sourceTitle?: string;
}
export interface CalendarEventsResponse { enabled: boolean; feeds: CalendarFeedInfo[]; events: CalendarEvent[] }
export interface CalendarRefreshResponse { enabled: boolean; feeds: CalendarFeedInfo[] }

// ── Meetings (time boxes linked to notes) ─────────────────────────────────────
// 'local': a time box created in the app. 'external': app data attached to one occurrence
// of a read-only feed event (a custom title and/or a note link).
export type MeetingKind = 'local' | 'external';
export interface Meeting {
  id: number;
  kind: MeetingKind;
  externalId: string | null;
  feedId: string | null;
  title: string | null;       // local: the title; external: custom title (null = feed title)
  sourceTitle: string | null; // external: the feed title when last linked or renamed
  start: string;
  end: string;
  allDay: boolean;
  noteId: number | null;
  createdAt: string;
  updatedAt: string;
}
export type MeetingCreate =
  | { kind: 'local'; title: string; start: string; end: string; allDay?: boolean; noteId?: number | null }
  | { kind: 'external'; externalId: string; feedId: string; sourceTitle: string; start: string; end: string; allDay: boolean; title?: string | null; noteId?: number | null };
export type MeetingUpdate = Partial<Pick<Meeting, 'title' | 'noteId' | 'start' | 'end' | 'allDay'>>;

// ── Goals ─────────────────────────────────────────────────────────────────────

export type GoalStatus = 'active' | 'paused' | 'achieved' | 'dropped';

export interface GoalMilestone {
  id: number;
  title: string;
  targetDate: string | null;  // YYYY-MM-DD
  completedAt: string | null; // ISO; null = not done
}

export interface Goal {
  id: number;
  title: string;
  why: string | null;
  description: string | null;
  targetDate: string | null;  // YYYY-MM-DD
  year: number;
  status: GoalStatus;
  color: string;
  icon: string;
  milestones: GoalMilestone[];
  order: number;
  statusChangedAt: string;
  createdAt: string;
  updatedAt: string;
}

export type GoalInput = Partial<Pick<Goal, 'title' | 'why' | 'description' | 'targetDate' | 'year' | 'status' | 'color' | 'icon'>>;
export interface MilestoneUpdate { title?: string; targetDate?: string | null; done?: boolean }

export interface GoalSettings { quietDays: number; neglectedDays: number; reviewDay: number /* 0 = Sunday ... 6 = Saturday */ }
export type GoalAttention = 'ok' | 'quiet' | 'neglected';
export interface GoalActivity {
  goalId: number;
  lastActivityDay: string | null;  // YYYY-MM-DD
  daysQuiet: number;               // since the last activity, or since the goal was set or resumed
  attention: GoalAttention | null; // null unless active
  counts: { tasks: number; habits: number; milestones: number };
  weeks: Record<string, number>;   // Monday (YYYY-MM-DD) -> count; empty weeks left out
}
export interface GoalActivityResponse { today: string; settings: GoalSettings; goals: GoalActivity[] }

// Weekly review (Phase 3)
export type ReviewCheck = 'on_track' | 'slipping' | 'stuck';
export type ReviewAction = 'paused' | 'dropped' | 'achieved' | 'extended';
export interface ActivityCounts { tasks: number; habits: number; milestones: number }
export interface GoalReviewEntry {
  goalId: number;
  check: ReviewCheck;
  moved: string | null;
  nextStep: string | null;
  nextTaskId: number | null;
  action: ReviewAction | null;
  newTargetDate: string | null;
  activity: ActivityCounts; // the goal's last 7 days when the review was done
}
export interface GoalReview { id: number; dueDay: string; at: string; skipped: boolean; entries: GoalReviewEntry[] }
export interface GoalReviewState {
  today: string;
  dueDay: string;
  pending: boolean;
  goals: { goalId: number; recent: ActivityCounts; overdue: boolean }[];
}
export interface GoalReviewEntryInput {
  goalId: number;
  check: ReviewCheck;
  moved?: string | null;
  nextStep?: string | null;
  action?: ReviewAction | null;
  newTargetDate?: string | null;
}
