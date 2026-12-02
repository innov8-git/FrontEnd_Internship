import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
  SkeletonCard,
  StatusBadge,
  StatusBanner,
  toast,
} from '@/shared/components/ui';
import { Building2, Lock, SlidersHorizontal, Users } from '@/shared/icons';
import {
  DEFAULT_GROUP_DISCOUNT_PERCENT,
  ROUTES,
  TEAM_MAX_MEMBERS,
  TEAM_MIN_MEMBERS,
  TEAM_STATUS,
} from '@/shared/constants';
import { useAuth, useDocumentTitle } from '@/shared/hooks';
import { queryKeys } from '@/services/queryKeys';
import { cn } from '@/shared/utils/cn';
import { getErrorMessage, getErrorStatus } from '@/shared/utils/errors';
import { formatDate } from '@/shared/utils/helpers';
import { InvitePanel } from '../components/InvitePanel';
import { MemberStatusTable } from '../components/MemberStatusTable';
import { NextStepCard } from '../components/NextStepCard';
import { RepoUrlForm } from '../components/RepoUrlForm';
import { TeamActiveBanner } from '../components/TeamActiveBanner';
import { TeamPlanSummary } from '../components/TeamPlanSummary';
import { TeamPricingNotice } from '../components/TeamPricingNotice';
import { TeamProgressCard } from '../components/TeamProgressCard';
import { useTeam, useTeamProgress, useTeamReadiness } from '../hooks/useTeam';
import { useUpdateTeamSize, useUpdateTeamTaskLimit } from '../hooks/useTeamMutations';
import {
  canManageTeamInvites,
  findMyMember,
  getTeamTargetSize,
  isTeamLeader,
  isTeamPaid,
  seatsLeft,
  seatsUsed,
} from '../utils/teamUtils';

const BREADCRUMB_ROOT = { label: 'Dashboard', to: ROUTES.DASHBOARD };
const SIZE_OPTIONS = Array.from(
  { length: TEAM_MAX_MEMBERS - TEAM_MIN_MEMBERS + 1 },
  (_, idx) => TEAM_MIN_MEMBERS + idx,
);

function TeamDashboardSkeleton() {
  return (
    <div className="space-y-6">
      <PageHeader breadcrumbs={[BREADCRUMB_ROOT, { label: 'Team' }]} eyebrow="Team" title="Team" />
      <p role="status" className="sr-only">
        Loading your team…
      </p>
      <Skeleton className="h-24 w-full" rounded="lg" />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <SkeletonCard lines={6} />
        </div>
        <div className="space-y-6">
          <SkeletonCard lines={4} />
          <SkeletonCard lines={3} />
        </div>
      </div>
    </div>
  );
}

function TeamUnavailable({ error, onRetry }) {
  const status = getErrorStatus(error);
  const homeAction = (
    <Button as={Link} to={ROUTES.DASHBOARD}>
      Go to dashboard
    </Button>
  );

  let content;
  if (status === 403) {
    content = (
      <EmptyState
        titleAs="h2"
        variant="locked"
        icon={Lock}
        title="You're not a member of this team"
        description="Only the team leader and invited members can see this page. If you were invited, open the link in your invite email first."
        action={homeAction}
      />
    );
  } else if (status === 404) {
    content = (
      <EmptyState
        titleAs="h2"
        icon={Users}
        title="Team not found"
        description="This team doesn't exist any more, or the link is incomplete."
        action={homeAction}
      />
    );
  } else {
    content = <ErrorState error={error} onRetry={onRetry} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader breadcrumbs={[BREADCRUMB_ROOT, { label: 'Team' }]} title="Team" />
      {content}
    </div>
  );
}

function TeamFullNote({ targetSize, isPaid }) {
  return (
    <Card>
      <div className="flex items-start gap-3">
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600"
          aria-hidden="true"
        >
          <Users className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900">All {targetSize} seats allocated</h2>
          <p className="mt-1 text-sm text-slate-600">
            {isPaid
              ? 'All paid seats are taken or have pending invites. Cancel a pending invite to free a seat for another classmate.'
              : 'All seats for your chosen team size are used. Increase team size below or cancel a pending invite.'}
          </p>
        </div>
      </div>
    </Card>
  );
}

function LeaderSizeControl({ teamId, targetSize, usedSeats, disabled = false }) {
  const updateSize = useUpdateTeamSize(teamId);

  const handleSelect = (nextSize) => {
    if (nextSize === targetSize || updateSize.isPending || disabled) return;
    updateSize.mutate(nextSize, {
      onSuccess: () =>
        toast.success('Team size updated', {
          description: `Your team now has ${nextSize} seats (1 leader + ${nextSize - 1} teammates).`,
        }),
      onError: (err) =>
        toast.error("Couldn't update team size", { description: getErrorMessage(err) }),
    });
  };

  return (
    <Card padding="none">
      <CardHeader
        icon={SlidersHorizontal}
        title="Team size"
        description="Adjust how many members (2–5) you are paying for before completing checkout."
      />
      <CardBody className="space-y-3">
        <div className="grid grid-cols-4 gap-2">
          {SIZE_OPTIONS.map((size) => {
            const active = size === targetSize;
            const tooSmall = size < usedSeats;
            return (
              <button
                key={size}
                type="button"
                disabled={disabled || tooSmall || updateSize.isPending}
                onClick={() => handleSelect(size)}
                title={tooSmall ? `Cancel invites or remove members first (${usedSeats} seats used)` : undefined}
                className={cn(
                  'rounded-lg border px-2 py-2 text-sm font-semibold transition-colors',
                  active
                    ? 'border-brand-600 bg-brand-50 text-brand-800'
                    : tooSmall
                      ? 'cursor-not-allowed border-slate-100 bg-slate-50 text-slate-300'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50',
                )}
              >
                {size}
              </button>
            );
          })}
        </div>
        <p className="text-xs text-slate-500">
          {disabled
            ? 'Size is paused while a payment session is active.'
            : `Currently ${usedSeats} of ${targetSize} seats in use. Size locks permanently after payment.`}
        </p>
      </CardBody>
    </Card>
  );
}

function LeaderParallelLimitControl({ teamId, joinedCount, parallelTaskLimit }) {
  const updateLimit = useUpdateTeamTaskLimit(teamId);
  const currentEffective = parallelTaskLimit ?? joinedCount;
  const options = Array.from({ length: Math.max(1, joinedCount) }, (_, idx) => idx + 1);

  const handleSelect = (value) => {
    if (updateLimit.isPending) return;
    const nextValue = value === joinedCount ? null : value;
    if (nextValue === parallelTaskLimit) return;
    updateLimit.mutate(nextValue, {
      onSuccess: (res) =>
        toast.success('Parallel task slots updated', {
          description: `Your team can now work on up to ${res.effectiveParallelLimit} ${
            res.effectiveParallelLimit === 1 ? 'task' : 'tasks'
          } at once.`,
        }),
      onError: (err) =>
        toast.error("Couldn't update parallel task limit", { description: getErrorMessage(err) }),
    });
  };

  return (
    <Card padding="none">
      <CardHeader
        icon={SlidersHorizontal}
        title="Parallel open tasks"
        description={`Defaults to ${joinedCount} (1 per joined member). Lower this only if you want teammates working on fewer tasks at once.`}
      />
      <CardBody className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {options.map((n) => {
            const active = currentEffective === n;
            return (
              <button
                key={n}
                type="button"
                disabled={updateLimit.isPending}
                onClick={() => handleSelect(n)}
                className={cn(
                  'rounded-lg border px-3 py-1.5 text-sm font-semibold transition-colors',
                  active
                    ? 'border-brand-600 bg-brand-50 text-brand-800'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50',
                )}
              >
                {n === joinedCount ? `${n} (Auto)` : n}
              </button>
            );
          })}
        </div>
        <p className="text-xs text-slate-500">
          Each member can hold 1 active task at a time; submitting a task opens the next locked task automatically.
        </p>
      </CardBody>
    </Card>
  );
}

/** /team/:id — team dashboard: Pay-First checkout, college badge, invites (pre & post payment), leader controls & progress (SN11). */
export function TeamDashboardPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const teamQuery = useTeam(id);
  const readinessQuery = useTeamReadiness(id);
  const team = teamQuery.data;
  const isActive = team?.status === TEAM_STATUS.ACTIVE;
  const progressQuery = useTeamProgress(id, { enabled: isActive });

  useDocumentTitle(team?.name ? `${team.name} · Team` : 'Team');

  const readinessStatus = readinessQuery.data?.status;
  const teamStatus = team?.status;
  useEffect(() => {
    if (!teamStatus || !readinessStatus || teamStatus === readinessStatus) return;
    queryClient.invalidateQueries({ queryKey: queryKeys.teams.detail(id) });
    queryClient.invalidateQueries({ queryKey: queryKeys.teams.mine });
    if (readinessStatus === TEAM_STATUS.ACTIVE) {
      queryClient.invalidateQueries({ queryKey: queryKeys.enrollments.all });
    }
  }, [id, queryClient, readinessStatus, teamStatus]);

  if (teamQuery.isLoading) return <TeamDashboardSkeleton />;
  if (teamQuery.isError || !team) {
    return <TeamUnavailable error={teamQuery.error} onRetry={() => teamQuery.refetch()} />;
  }

  const isLeader = isTeamLeader(team, user);
  const isDisbanded = team.status === TEAM_STATUS.DISBANDED;
  const paid = isTeamPaid(team, readinessQuery.data);
  const targetSize = getTeamTargetSize(team);
  const readinessMembers = readinessQuery.data?.members;
  const memberSource = readinessMembers ?? team.members ?? [];
  const usedSeats = seatsUsed(memberSource);
  const freeSeats = seatsLeft(memberSource, targetSize);
  const joinedCount = memberSource.filter((m) => m.joined || m.status === 'JOINED').length || 1;
  const canInvite = isLeader && canManageTeamInvites(team);
  const canEditPrePayment = isLeader && !paid && !isDisbanded;
  const me = findMyMember(readinessMembers, user);
  const leaderName = team.leader?.name || 'your team leader';
  const groupDiscountPercent =
    readinessQuery.data?.groupDiscountPercent ??
    team.groupDiscountPercent ??
    DEFAULT_GROUP_DISCOUNT_PERCENT;

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[BREADCRUMB_ROOT, { label: team.name }]}
        eyebrow="Team"
        title={team.name}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <StatusBadge status={team.status} />
            <Badge variant="neutral" icon={Users}>
              {targetSize} seats
            </Badge>
            {team.college ? (
              <Badge variant="neutral" icon={Building2}>
                {team.college}
              </Badge>
            ) : null}
            <span>
              Led by <span className="font-medium text-slate-700">{leaderName}</span>
              {isLeader ? ' (you)' : ''}
            </span>
            {team.createdAt ? <span>Created {formatDate(team.createdAt)}</span> : null}
          </span>
        }
      />

      <TeamPlanSummary plan={team.plan} />

      {isActive ? <TeamActiveBanner /> : null}

      {isDisbanded ? (
        <StatusBanner variant="warning" title="This team was disbanded">
          It can no longer take members or start. Contact support if you have a question about a
          payment.
        </StatusBanner>
      ) : null}

      {!isActive && !isDisbanded && !readinessQuery.isError ? (
        <NextStepCard
          team={team}
          me={me}
          readiness={readinessQuery.data}
          isLoading={readinessQuery.isLoading}
        />
      ) : null}

      {!paid && !isDisbanded && isLeader ? (
        <TeamPricingNotice
          plan={team.plan}
          targetSize={targetSize}
          groupDiscountPercent={groupDiscountPercent}
        />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3 lg:items-start">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <MemberStatusTable
            teamId={team._id}
            members={readinessMembers}
            teamMembers={team.members}
            targetSize={targetSize}
            isPaid={paid}
            currentUserId={user?._id}
            currentUserEmail={user?.email}
            canManageInvites={canInvite}
            canManageRoster={canEditPrePayment}
            canTransferLeader={isLeader && !isDisbanded && !readinessQuery.data?.hasPendingPayment}
            isLoading={readinessQuery.isLoading}
            error={readinessQuery.isError ? readinessQuery.error : null}
            onRetry={() => readinessQuery.refetch()}
          />
          {isActive ? (
            <TeamProgressCard
              data={progressQuery.data}
              isLoading={progressQuery.isLoading}
              error={progressQuery.isError ? progressQuery.error : null}
              onRetry={() => progressQuery.refetch()}
              currentUserId={user?._id}
            />
          ) : null}
        </div>

        <div className="min-w-0 space-y-6">
          {canInvite && freeSeats > 0 ? (
            <InvitePanel
              teamId={team._id}
              members={memberSource}
              targetSize={targetSize}
              college={team.college}
              isPaid={paid}
              ownEmail={user?.email}
            />
          ) : null}
          {canInvite && freeSeats === 0 ? (
            <TeamFullNote targetSize={targetSize} isPaid={paid} />
          ) : null}
          {canEditPrePayment ? (
            <LeaderSizeControl
              teamId={team._id}
              targetSize={targetSize}
              usedSeats={usedSeats}
              disabled={Boolean(readinessQuery.data?.hasPendingPayment || team.hasPendingPayment)}
            />
          ) : null}
          {isLeader && isActive ? (
            <LeaderParallelLimitControl
              teamId={team._id}
              joinedCount={joinedCount}
              parallelTaskLimit={team.parallelTaskLimit}
            />
          ) : null}
          <RepoUrlForm team={team} canEdit={isLeader && !isDisbanded} />
        </div>
      </div>
    </div>
  );
}

export default TeamDashboardPage;
