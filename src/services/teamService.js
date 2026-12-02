import { api } from './api';

/**
 * Teams (SD10, SD11, SD12):
 * - 2 to 5 members including the leader (up to 4 invites)
 * - Same-college requirement (personal emails allowed)
 * - Single consolidated payment upfront by the Team Leader with Admin-configured Group Discount
 */
export const createTeam = ({ name, planId, targetSize, college }) =>
  api.post('/teams', { name, planId, targetSize, college });

export const getMyTeams = () => api.get('/teams/mine');

export const getTeam = (id) => api.get(`/teams/${encodeURIComponent(id)}`);

export const inviteMembers = (teamId, emails) =>
  api.post(`/teams/${encodeURIComponent(teamId)}/invites`, { emails });

export const resendInvite = (teamId, inviteId) =>
  api.post(`/teams/${encodeURIComponent(teamId)}/invites/${encodeURIComponent(inviteId)}/resend`);

export const cancelInvite = (teamId, inviteId) =>
  api.delete(`/teams/${encodeURIComponent(teamId)}/invites/${encodeURIComponent(inviteId)}`);

export const updateTeamSize = (teamId, targetSize) =>
  api.patch(`/teams/${encodeURIComponent(teamId)}/size`, { targetSize });

export const updateTeamTaskLimit = (teamId, parallelTaskLimit) =>
  api.patch(`/teams/${encodeURIComponent(teamId)}/task-limit`, { parallelTaskLimit });

export const transferLeadership = (teamId, userId) =>
  api.patch(`/teams/${encodeURIComponent(teamId)}/leader`, { userId });

export const removeTeamMember = (teamId, memberId) =>
  api.delete(`/teams/${encodeURIComponent(teamId)}/members/${encodeURIComponent(memberId)}`);

export const getInvite = (token) => api.get(`/teams/invites/${encodeURIComponent(token)}`);

export const acceptInvite = (token, payload = {}) =>
  api.post(`/teams/invites/${encodeURIComponent(token)}/accept`, payload);

export const declineInvite = (token) =>
  api.post(`/teams/invites/${encodeURIComponent(token)}/decline`);

export const getReadiness = (teamId) =>
  api.get(`/teams/${encodeURIComponent(teamId)}/readiness`);

export const updateRepo = (teamId, repoUrl) =>
  api.put(`/teams/${encodeURIComponent(teamId)}/repo`, { repoUrl });

export const getTeamProgress = (teamId) =>
  api.get(`/teams/${encodeURIComponent(teamId)}/progress`);
