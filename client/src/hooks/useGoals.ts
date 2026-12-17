import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import { queryKeys } from '../lib/queryKeys';
import type { Goal, GoalInput, GoalReviewEntryInput, GoalSettings, MilestoneUpdate } from '../types';

// One small list for the whole app: the Goals page, the goal pickers and the goal tags.

export function useGoals() {
  const query = useQuery({
    queryKey: queryKeys.goals,
    queryFn: () => api.goals.list(),
    staleTime: 60000,
  });
  return { goals: query.data ?? [], isLoading: query.isLoading, isError: query.isError };
}

/** Writes that answer with one goal: put it in the list at once, then resync. */
function useGoalMutation<A>(fn: (args: A) => Promise<Goal | void>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: result => {
      if (result) queryClient.setQueryData<Goal[]>(queryKeys.goals, prev =>
        prev && (prev.some(g => g.id === result.id) ? prev.map(g => (g.id === result.id ? result : g)) : [...prev, result]));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.goals }),
  });
}

export const useCreateGoal = () => useGoalMutation((data: GoalInput) => api.goals.create(data));
export const useUpdateGoal = () => useGoalMutation(({ id, data }: { id: number; data: GoalInput }) => api.goals.update(id, data));
export const useReorderGoals = () => useGoalMutation((ids: number[]) => api.goals.reorder(ids));
export const useAddMilestone = () =>
  useGoalMutation(({ goalId, title, targetDate }: { goalId: number; title: string; targetDate?: string | null }) =>
    api.goals.addMilestone(goalId, { title, targetDate }));
export const useUpdateMilestone = () =>
  useGoalMutation(({ goalId, milestoneId, data }: { goalId: number; milestoneId: number; data: MilestoneUpdate }) =>
    api.goals.updateMilestone(goalId, milestoneId, data));
export const useDeleteMilestone = () =>
  useGoalMutation(({ goalId, milestoneId }: { goalId: number; milestoneId: number }) => api.goals.deleteMilestone(goalId, milestoneId));
export const useReorderMilestones = () =>
  useGoalMutation(({ goalId, ids }: { goalId: number; ids: number[] }) => api.goals.reorderMilestones(goalId, ids));

/** The server unlinks the goal's tasks, sections, habits and plannings. */
export function useDeleteGoal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.goals.delete(id),
    onSettled: () => {
      for (const queryKey of [queryKeys.goals, queryKeys.tasks, queryKeys.sections, queryKeys.habits, queryKeys.plannings]) {
        queryClient.invalidateQueries({ queryKey });
      }
    },
  });
}

// ── Activity and quiet thresholds (Phase 2) ──────────────────────────────────

/** Last activity, quiet flags and weekly counts per goal; refetched when tasks, habit logs or links change. */
export function useGoalActivity() {
  const query = useQuery({
    queryKey: queryKeys.goalActivity,
    queryFn: () => api.goals.activity(),
    staleTime: 60000,
  });
  const byGoal = new Map((query.data?.goals ?? []).map(a => [a.goalId, a]));
  return { activity: query.data, byGoal, isLoading: query.isLoading };
}

export function useGoalSettings() {
  return useQuery({ queryKey: queryKeys.goalSettings, queryFn: () => api.goals.settings() });
}

export function useUpdateGoalSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<GoalSettings>) => api.goals.updateSettings(data),
    onSuccess: settings => queryClient.setQueryData(queryKeys.goalSettings, settings),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.goalActivity });
      queryClient.invalidateQueries({ queryKey: queryKeys.goalReview });
    },
  });
}

// ── Weekly review (Phase 3) ──────────────────────────────────────────────────

/** Whether this week's review is due; always re-read when shown, so last-7-day counts are current. */
export function useGoalReviewState() {
  return useQuery({ queryKey: queryKeys.goalReview, queryFn: () => api.goals.reviewState(), staleTime: 0 });
}

/** Every finished or skipped review, newest week first: the goal journal and check-in trend. */
export function useGoalReviews() {
  return useQuery({ queryKey: queryKeys.goalReviews, queryFn: () => api.goals.reviews() });
}

export function useSubmitGoalReview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { dueDay: string; entries: GoalReviewEntryInput[] }) => api.goals.submitReview(data),
    // A review can change goal statuses and target dates, and next steps become tasks.
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.goals });
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks });
    },
  });
}

export function useSkipGoalReview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dueDay: string) => api.goals.skipReview(dueDay),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.goalReview });
      queryClient.invalidateQueries({ queryKey: queryKeys.goalReviews });
    },
  });
}
