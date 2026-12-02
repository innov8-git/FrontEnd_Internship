import { useId } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Card, StatusBadge, toast } from '@/shared/components/ui';
import { TASK_STATUS, paths } from '@/shared/constants';
import {
  CheckCircle2,
  Clock,
  Hourglass,
  Lock,
  MessageSquare,
  UserCheck,
  Users,
} from '@/shared/icons';
import { cn } from '@/shared/utils/cn';
import { getErrorMessage } from '@/shared/utils/errors';
import { formatDate, pluralize } from '@/shared/utils/helpers';
import { useAssignTask } from '../hooks/useAssignTask';
import {
  WORKABLE_TASK_STATUSES,
  formatEffort,
  getMemberActiveTask,
  getMissingPrerequisites,
  taskLabel,
} from '../utils/taskActions';
import { TaskActions } from './TaskActions';

const TITLE_LINK_CLASSES =
  'rounded-sm text-slate-900 transition-colors duration-150 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2';

function LockedReason({ progress }) {
  if (progress?.unlockMode === 'TEAM_CONCURRENCY') {
    const limit = Number(progress.teamConcurrencyLimit) || 1;
    const cap = Number(progress.teamUnapprovedCap) || limit * 2;
    const unapproved = Number(progress.unapprovedCount) || 0;
    if (unapproved >= cap) {
      return <span>Unlocks once a submitted task is approved by your trainer</span>;
    }
    return <span>Unlocks automatically as soon as an active team task is submitted</span>;
  }

  const missing = getMissingPrerequisites(progress);
  if (!missing.length) {
    return <span>Unlocks when the earlier tasks are approved</span>;
  }
  const [first, ...rest] = missing;
  const title = first.title || 'the previous task';
  return (
    <span>
      Complete{' '}
      {first.progressId ? (
        <Link to={paths.task(first.progressId)} className="link">
          “{title}”
        </Link>
      ) : (
        <span className="font-medium text-slate-700">“{title}”</span>
      )}
      {rest.length ? ` and ${pluralize(rest.length, 'other task')}` : ''} first
    </span>
  );
}

function StatusNote({ progress }) {
  const iconClass = 'h-4 w-4 shrink-0';
  switch (progress.status) {
    case TASK_STATUS.LOCKED:
      return (
        <p className="flex items-start gap-1.5 text-slate-600">
          <Lock className={cn(iconClass, 'mt-0.5 text-slate-400')} aria-hidden="true" />
          <LockedReason progress={progress} />
        </p>
      );
    case TASK_STATUS.SUBMITTED:
      return (
        <p className="flex items-center gap-1.5">
          <Hourglass className={cn(iconClass, 'text-violet-500')} aria-hidden="true" />
          Waiting for review
        </p>
      );
    case TASK_STATUS.CHANGES_REQUESTED:
      return (
        <p className="flex items-center gap-1.5 text-orange-700">
          <MessageSquare className={iconClass} aria-hidden="true" />
          Your trainer asked for changes
        </p>
      );
    case TASK_STATUS.APPROVED:
      return (
        <p className="flex items-center gap-1.5">
          <CheckCircle2 className={cn(iconClass, 'text-emerald-600')} aria-hidden="true" />
          {progress.approvedAt ? `Approved ${formatDate(progress.approvedAt)}` : 'Approved'}
        </p>
      );
    default:
      return null;
  }
}

/**
 * One task on the board or in the list (GP5).
 * For team boards: shows Assignee badge, optional Team Leader assign/reassign select,
 * and enforces the 1-active-task-per-member Start guard.
 */
export function TaskCard({
  progress,
  variant = 'list',
  teamContext = null,
  allTasks = [],
  currentUserId = null,
  className,
}) {
  const titleId = useId();
  const assignTask = useAssignTask();
  if (!progress) return null;

  const task = progress.task ?? {};
  const isLocked = progress.status === TASK_STATUS.LOCKED;
  const isCompact = variant === 'compact';
  const effort = formatEffort(task.estimatedHours);
  const title = task.title || 'Untitled task';

  const isTeamTask = Boolean(progress.teamId || teamContext);
  const assignee = progress.assignedTo;
  const assignedToMe = Boolean(currentUserId && assignee?._id === currentUserId);
  const assignedToOther = Boolean(assignee?._id && currentUserId && assignee._id !== currentUserId);
  const isLeader = Boolean(
    currentUserId && teamContext?.leaderId && teamContext.leaderId === currentUserId,
  );
  const canLeaderAssign =
    isTeamTask &&
    isLeader &&
    WORKABLE_TASK_STATUSES.includes(progress.status) &&
    Array.isArray(teamContext?.members) &&
    teamContext.members.length > 0;

  // Check strict 1-active-task-per-member limit for Start button
  let startDisabledReason = null;
  if (isTeamTask && progress.status === TASK_STATUS.AVAILABLE && currentUserId) {
    if (assignedToOther) {
      startDisabledReason = `Assigned to ${assignee.name || 'another teammate'}.`;
    } else {
      const myActive = getMemberActiveTask(allTasks, currentUserId, progress._id);
      if (myActive) {
        startDisabledReason = `You already have an active task (${taskLabel(myActive.task?.sequence)}). Submit it before starting another.`;
      }
    }
  }

  const handleAssignChange = (event) => {
    const nextAssignee = event.target.value || null;
    assignTask.mutate(
      { progressId: progress._id, assignedToId: nextAssignee },
      {
        onSuccess: () => {
          toast.success(nextAssignee ? 'Task assigned' : 'Task unassigned');
        },
        onError: (err) => {
          toast.error("Couldn't update assignment", { description: getErrorMessage(err) });
        },
      },
    );
  };

  const heading = (
    <h3
      id={titleId}
      className={cn(
        'mt-1.5 break-words font-semibold leading-snug',
        isCompact ? 'text-sm' : 'text-base',
        isLocked ? 'text-slate-600' : 'text-slate-900',
      )}
    >
      {isLocked ? (
        title
      ) : (
        <Link to={paths.task(progress._id)} className={TITLE_LINK_CLASSES}>
          {title}
        </Link>
      )}
    </h3>
  );

  const details = (
    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-slate-500">
      {effort ? (
        <span className="inline-flex items-center gap-1.5">
          <Clock className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <span>
            <span className="sr-only">Estimated effort: </span>~{effort}
          </span>
        </span>
      ) : null}
      <StatusNote progress={progress} />
    </div>
  );

  return (
    <Card
      as="article"
      padding="none"
      aria-labelledby={titleId}
      className={cn(
        'p-4 transition-colors duration-150',
        !isCompact && 'sm:p-5',
        isLocked ? 'bg-slate-50/80 shadow-none' : 'hover:border-slate-300',
        className,
      )}
    >
      <div
        className={cn(
          'flex flex-col gap-4',
          !isCompact && 'sm:flex-row sm:items-center sm:justify-between',
        )}
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {taskLabel(task.sequence)}
            </span>
            <StatusBadge status={progress.status} />
            <Badge variant="neutral" icon={UserCheck}>
              Trainer review
            </Badge>
            {isTeamTask && !isLocked ? (
              assignee?._id ? (
                <Badge variant={assignedToMe ? 'brand' : 'neutral'} icon={Users}>
                  {assignedToMe ? 'Assigned to you' : assignee.name || 'Assigned'}
                </Badge>
              ) : (
                <Badge variant="neutral">Unassigned</Badge>
              )
            ) : null}
          </div>
          {heading}
          {details}

          {canLeaderAssign ? (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <label
                htmlFor={`assign-${progress._id}`}
                className="text-xs font-medium text-slate-500"
              >
                Assign to:
              </label>
              <select
                id={`assign-${progress._id}`}
                value={assignee?._id || ''}
                disabled={assignTask.isPending}
                onChange={handleAssignChange}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              >
                <option value="">Unassigned (anyone free can claim)</option>
                {teamContext.members.map((m) => {
                  const busyTask = getMemberActiveTask(allTasks, m.userId, progress._id);
                  const isCurrent = assignee?._id === m.userId;
                  return (
                    <option
                      key={m.userId}
                      value={m.userId}
                      disabled={Boolean(busyTask) && !isCurrent}
                    >
                      {m.name}
                      {m.userId === currentUserId ? ' (You)' : ''}
                      {busyTask && !isCurrent
                        ? ` — Busy (${taskLabel(busyTask.task?.sequence)})`
                        : ''}
                    </option>
                  );
                })}
              </select>
            </div>
          ) : null}
        </div>

        <TaskActions
          progress={progress}
          size="sm"
          showIcons={!isCompact}
          stretch={isCompact}
          startDisabledReason={startDisabledReason}
          className={cn('shrink-0', isCompact && 'w-full')}
        />
      </div>
    </Card>
  );
}

export default TaskCard;
