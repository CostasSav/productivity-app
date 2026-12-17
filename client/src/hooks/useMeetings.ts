import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import { queryKeys } from '../lib/queryKeys';
import type { MeetingCreate, MeetingUpdate } from '../types';

// One small list for the whole app: the calendar merges it into feed events and
// each note filters its own meetings from it.

export function useMeetings(enabled = true) {
  const query = useQuery({
    queryKey: queryKeys.meetings,
    queryFn: () => api.meetings.list(),
    enabled,
    staleTime: 60000,
  });
  return { meetings: query.data ?? [], isLoading: query.isLoading };
}

function useMeetingMutation<A, R>(fn: (args: A) => Promise<R>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.meetings }),
  });
}

export const useCreateMeeting = () => useMeetingMutation((data: MeetingCreate) => api.meetings.create(data));
export const useUpdateMeeting = () =>
  useMeetingMutation(({ id, data }: { id: number; data: MeetingUpdate }) => api.meetings.update(id, data));
export const useDeleteMeeting = () => useMeetingMutation((id: number) => api.meetings.delete(id));
