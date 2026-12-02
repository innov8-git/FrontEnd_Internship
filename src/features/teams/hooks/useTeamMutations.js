import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  acceptInvite,
  cancelInvite,
  createTeam,
  declineInvite,
  inviteMembers,
  removeTeamMember,
  resendInvite,
  transferLeadership,
  updateRepo,
  updateTeamSize,
  updateTeamTaskLimit,
} from '@/services/teamService';
import { queryKeys } from '@/services/queryKeys';

/** Refreshes every team query (mine, detail, readiness, progress, invite) in the background. */
function useInvalidateTeams() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.teams.all });
  };
}

/**
 * Creates the team (with targetSize & college), then sends optional invites.
 * mutate({ name, planId, targetSize, college, emails }) -> { team, invited, inviteError }
 */
export function useCreateTeam() {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateTeams();
  return useMutation({
    mutationFn: async ({ name, planId, targetSize, college, emails = [] }) => {
      const team = await createTeam({ name, planId, targetSize, college });
      if (!emails.length) return { team, invited: [], inviteError: null };
      try {
        const result = await inviteMembers(team._id, emails);
        return { team, invited: result?.items ?? [], inviteError: null };
      } catch (inviteError) {
        return { team, invited: [], inviteError };
      }
    },
    onSuccess: () => {
      invalidate();
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.me });
    },
  });
}

/** mutate(emails[]) -> { items: TeamMember[] } */
export function useInviteMembers(teamId) {
  const invalidate = useInvalidateTeams();
  return useMutation({
    mutationFn: (emails) => inviteMembers(teamId, emails),
    onSuccess: invalidate,
  });
}

/** mutate(inviteId) -> TeamMember (new link, new expiry) */
export function useResendInvite(teamId) {
  const invalidate = useInvalidateTeams();
  return useMutation({
    mutationFn: (inviteId) => resendInvite(teamId, inviteId),
    onSuccess: invalidate,
  });
}

/** mutate(inviteId) -> 204 */
export function useCancelInvite(teamId) {
  const invalidate = useInvalidateTeams();
  return useMutation({
    mutationFn: (inviteId) => cancelInvite(teamId, inviteId),
    onSuccess: invalidate,
  });
}

/** mutate(targetSize) -> Team (leader only, pre-payment) */
export function useUpdateTeamSize(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (targetSize) => updateTeamSize(teamId, targetSize),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.teams.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.enrollments.all });
    },
  });
}

/** mutate(parallelTaskLimit) -> Team + unlockedTaskIds (leader only, active team) */
export function useUpdateTeamTaskLimit(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (parallelTaskLimit) => updateTeamTaskLimit(teamId, parallelTaskLimit),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.teams.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.enrollments.all });
    },
  });
}

/** mutate(newLeaderUserId) -> Team */
export function useTransferLeadership(teamId) {
  const invalidate = useInvalidateTeams();
  return useMutation({
    mutationFn: (userId) => transferLeadership(teamId, userId),
    onSuccess: invalidate,
  });
}

/** mutate(memberId) -> 204 (leader only, pre-payment) */
export function useRemoveTeamMember(teamId) {
  const invalidate = useInvalidateTeams();
  return useMutation({
    mutationFn: (memberId) => removeTeamMember(teamId, memberId),
    onSuccess: invalidate,
  });
}

/** mutate(repoUrl) -> Team (leader only) */
export function useUpdateRepo(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (repoUrl) => updateRepo(teamId, repoUrl),
    onSuccess: (team) => {
      if (team?._id) queryClient.setQueryData(queryKeys.teams.detail(teamId), team);
      queryClient.invalidateQueries({ queryKey: queryKeys.teams.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all });
    },
  });
}

/** mutate({ college?, termsVersion? }) -> Team */
export function useAcceptInvite(token) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload = {}) => acceptInvite(token, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.teams.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.enrollments.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.me });
    },
  });
}

/** mutate() -> { message } */
export function useDeclineInvite(token) {
  const invalidate = useInvalidateTeams();
  return useMutation({
    mutationFn: () => declineInvite(token),
    onSuccess: invalidate,
  });
}
