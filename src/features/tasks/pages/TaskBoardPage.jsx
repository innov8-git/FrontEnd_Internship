import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useActiveEnrollment } from '@/features/applications/hooks/useApplications';
import { Badge, Button, EmptyState, ErrorState, PageHeader, Select } from '@/shared/components/ui';
import { ACTIVE_ENROLLMENT_STATUSES, ENROLLMENT_STATUS } from '@/shared/constants';
import { useAuth, useDocumentTitle } from '@/shared/hooks';
import { Filter, Users } from '@/shared/icons';
import { cn } from '@/shared/utils/cn';
import { isErrorCode } from '@/shared/utils/errors';
import { TaskBoard, TaskList } from '../components/TaskBoard';
import { TaskFilters } from '../components/TaskFilters';
import {
  InactiveEnrollmentState,
  NoEnrollmentState,
  NoTasksState,
  PaymentLockedState,
  TaskBoardSkeleton,
  TeamNotStartedState,
} from '../components/TaskStates';
import { TaskSummary } from '../components/TaskSummary';
import { TASK_VIEWS, useTaskBoardView } from '../hooks/useTaskBoardView';
import { useTasksWithContext } from '../hooks/useTasks';
import {
  STATUS_FILTER_ALL,
  countByStatus,
  getEnrollmentLabel,
  getStatusFilterLabel,
  isStatusFilter,
  isTeamEnrollment,
} from '../utils/taskActions';

const OWNER_FILTERS = [
  { value: 'all', label: 'All team tasks' },
  { value: 'mine', label: 'Assigned to me' },
  { value: 'unassigned', label: 'Unassigned' },
];

function EnrollmentSwitcher({ enrollments, value, onChange }) {
  if (enrollments.length < 2) return null;
  return (
    <Select
      size="sm"
      aria-label="Choose internship"
      value={value ?? ''}
      onChange={(event) => onChange(event.target.value)}
      options={enrollments.map((item) => ({ value: item._id, label: getEnrollmentLabel(item) }))}
      className="w-full sm:w-72"
    />
  );
}

/**
 * /tasks (GP5): the tasks of the active enrollment with a summary strip, status filter,
 * team parallel-slot pill & assignee filter (All / My task / Unassigned), and board/list layout.
 */
export default function TaskBoardPage() {
  useDocumentTitle('Tasks');
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [ownerFilter, setOwnerFilter] = useState('all');
  const { view, setView, canShowBoard } = useTaskBoardView();
  const {
    enrollment,
    enrollments,
    isLoading: enrollmentsLoading,
    isError: enrollmentsError,
    error: enrollmentsErrorValue,
    refetch: refetchEnrollments,
    setActiveEnrollmentId,
  } = useActiveEnrollment();

  const isActive = Boolean(enrollment) && ACTIVE_ENROLLMENT_STATUSES.includes(enrollment.status);
  const isTeam = isTeamEnrollment(enrollment);
  const tasksQuery = useTasksWithContext(enrollment?._id, { enabled: isActive });
  const tasks = useMemo(() => tasksQuery.data?.tasks ?? [], [tasksQuery.data?.tasks]);
  const teamContext = tasksQuery.data?.teamContext ?? null;
  const currentUserId = user?._id ?? null;

  const statusParam = searchParams.get('status');
  const status = isStatusFilter(statusParam) ? statusParam : STATUS_FILTER_ALL;
  const counts = useMemo(() => countByStatus(tasks), [tasks]);

  const visibleTasks = useMemo(() => {
    let list = status === STATUS_FILTER_ALL ? tasks : tasks.filter((task) => task.status === status);
    if (isTeam && ownerFilter === 'mine' && currentUserId) {
      list = list.filter((task) => task.assignedTo?._id === currentUserId);
    } else if (isTeam && ownerFilter === 'unassigned') {
      list = list.filter((task) => !task.assignedTo?._id);
    }
    return list;
  }, [tasks, status, isTeam, ownerFilter, currentUserId]);

  const setStatus = (next) => {
    setSearchParams(
      (previous) => {
        const params = new URLSearchParams(previous);
        if (!next || next === STATUS_FILTER_ALL) params.delete('status');
        else params.set('status', next);
        return params;
      },
      { replace: true },
    );
  };

  const description = enrollment
    ? [
        isTeam && enrollment.team?.name ? `Team ${enrollment.team.name}` : null,
        getEnrollmentLabel(enrollment),
      ]
        .filter(Boolean)
        .join(' · ')
    : 'Work through your internship tasks, submit your work and follow your trainer’s reviews.';

  let content;
  if (enrollmentsLoading) {
    content = <TaskBoardSkeleton />;
  } else if (enrollmentsError) {
    content = (
      <ErrorState
        error={enrollmentsErrorValue}
        title="Couldn't load your internship"
        onRetry={() => refetchEnrollments()}
      />
    );
  } else if (!enrollment) {
    content = <NoEnrollmentState />;
  } else if (enrollment.status === ENROLLMENT_STATUS.PENDING_PAYMENT) {
    content = <PaymentLockedState enrollment={enrollment} />;
  } else if (!isActive) {
    content = <InactiveEnrollmentState enrollment={enrollment} />;
  } else if (tasksQuery.isLoading) {
    content = <TaskBoardSkeleton />;
  } else if (tasksQuery.isError) {
    content = isErrorCode(tasksQuery.error, 'ENROLLMENT_NOT_ACTIVE') ? (
      <PaymentLockedState enrollment={enrollment} />
    ) : (
      <ErrorState
        error={tasksQuery.error}
        title="Couldn't load your tasks"
        onRetry={() => tasksQuery.refetch()}
      />
    );
  } else if (!tasks.length) {
    content = isTeam ? (
      <TeamNotStartedState teamId={enrollment.teamId ?? enrollment.team?._id} />
    ) : (
      <NoTasksState enrollment={enrollment} />
    );
  } else {
    const showBoard = canShowBoard && view === TASK_VIEWS.BOARD;
    const parallelLimit = teamContext?.parallelLimit ?? null;
    content = (
      <div className="space-y-6">
        <TaskSummary tasks={tasks} currentUserId={currentUserId} />

        {isTeam ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-100 bg-brand-50/50 px-4 py-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-brand-900">
              <Badge variant="brand" icon={Users}>
                {parallelLimit
                  ? `${parallelLimit} parallel task ${parallelLimit === 1 ? 'slot' : 'slots'}`
                  : 'Team task board'}
              </Badge>
              <span>
                1 active task per member · submitting a task unlocks the next locked task automatically.
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by assignee">
              {OWNER_FILTERS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setOwnerFilter(opt.value)}
                  className={cn(
                    'rounded-full px-3 py-1 text-xs font-medium transition-colors',
                    ownerFilter === opt.value
                      ? 'bg-brand-600 text-white'
                      : 'bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-50',
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <TaskFilters
          value={status}
          onChange={setStatus}
          counts={counts}
          total={tasks.length}
          view={view}
          onViewChange={canShowBoard ? setView : undefined}
        />

        <div
          className={cn(
            'transition-opacity duration-150',
            tasksQuery.isFetching && !tasksQuery.isLoading && 'opacity-70',
          )}
        >
          {visibleTasks.length === 0 ? (
            <EmptyState
              titleAs="h2"
              compact
              variant="muted"
              icon={Filter}
              title={`No ${getStatusFilterLabel(status).toLowerCase()} tasks`}
              description="Try another filter to see the rest of your tasks."
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setStatus(STATUS_FILTER_ALL);
                    setOwnerFilter('all');
                  }}
                >
                  Show all tasks
                </Button>
              }
            />
          ) : showBoard ? (
            <TaskBoard
              tasks={visibleTasks}
              allTasks={tasks}
              teamContext={teamContext}
              currentUserId={currentUserId}
            />
          ) : (
            <TaskList
              tasks={visibleTasks}
              allTasks={tasks}
              teamContext={teamContext}
              currentUserId={currentUserId}
            />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tasks"
        description={description}
        actions={
          enrollment ? (
            <EnrollmentSwitcher
              enrollments={enrollments}
              value={enrollment._id}
              onChange={setActiveEnrollmentId}
            />
          ) : null
        }
      />
      {content}
    </div>
  );
}
