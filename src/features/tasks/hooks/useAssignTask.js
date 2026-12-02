import { useMutation, useQueryClient } from '@tanstack/react-query';
import { assignTask } from '@/services/taskService';
import { queryKeys } from '@/services/queryKeys';

/**
 * Team leader (or admin) assigns or unassigns an unlocked team task (PATCH /tasks/:id/assign).
 * mutate({ progressId, assignedToId }) -> TaskProgress
 */
export function useAssignTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ progressId, assignedToId }) => assignTask(progressId, assignedToId),
    onSuccess: (_data, variables) => {
      if (variables?.progressId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.tasks.content(variables.progressId) });
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.enrollments.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.teams.all });
    },
  });
}

export default useAssignTask;
