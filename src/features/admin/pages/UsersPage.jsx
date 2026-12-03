import { useMemo, useState } from 'react';
import { useIsFetching, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  DataTable,
  DropdownMenu,
  PageHeader,
  StatusBadge,
  Tooltip,
} from '@/shared/components/ui';
import {
  Ban,
  CheckCircle2,
  Clock,
  MoreHorizontal,
  RefreshCw,
  Star,
  Trash2,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
} from '@/shared/icons';
import { PAGE_SIZE_OPTIONS, ROLES, TEAM_STATUS, USER_STATUS } from '@/shared/constants';
import { getAdminTeams } from '@/services/adminService';
import { queryKeys } from '@/services/queryKeys';
import { useAuth, useDocumentTitle } from '@/shared/hooks';
import { formatDate } from '@/shared/utils/helpers';
import { cn } from '@/shared/utils/cn';
import { FilterSelect } from '../components/FilterSelect';
import { PersonCell } from '../components/PersonCell';
import { RoleBadges } from '../components/RoleBadges';
import { RoleChangeDialog } from '../components/RoleChangeDialog';
import { UserStatusDialog } from '../components/UserStatusDialog';
import { DeleteUserDialog } from '../components/DeleteUserDialog';
import { ChangeTrainerDialog } from '../components/ChangeTrainerDialog';
import { StudentEnrollmentsDrawer } from '../components/StudentEnrollmentsDrawer';
import { OPTIONS_STALE_MS, ROLE_OPTIONS, USER_STATUS_OPTIONS } from '../constants';
import { fetchAdminUsers } from '../hooks/useAdminUsers';
import { useUrlFilters } from '../hooks/useUrlFilters';

const FILTER_KEYS = ['role', 'status', 'trainerAssignment', 'teamId'];

const TRAINER_ASSIGNMENT_OPTIONS = [
  { value: 'assigned', label: 'Assigned Trainer' },
  { value: 'unassigned', label: 'Unassigned Student' },
];

const actionsButtonId = (userId) => `user-actions-${userId}`;

/**
 * The menu item that opened a dialog no longer exists when the dialog closes, so send focus back to
 * the row's actions button (after the dialog's own focus restore has run).
 */
function focusRowActions(userId) {
  if (!userId || typeof window === 'undefined') return;
  window.requestAnimationFrame(() => document.getElementById(actionsButtonId(userId))?.focus());
}

function EmailVerified({ verified }) {
  return verified ? (
    <span className="inline-flex items-center gap-1.5 text-sm text-slate-700 dark:text-slate-300">
      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
      Verified
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400">
      <Clock className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" aria-hidden="true" />
      Not verified
    </span>
  );
}

/** GP7 user and role management: search, filter by role/status, change roles, suspend or reactivate. */
export function UsersPage() {
  useDocumentTitle('Users');
  const { user: currentUser, updateUser } = useAuth();
  const currentUserId = currentUser?._id;
  const { values, setValue, clear, activeCount } = useUrlFilters(FILTER_KEYS);
  const [roleTarget, setRoleTarget] = useState(null);
  const [statusTarget, setStatusTarget] = useState(null);
  const [trainerTarget, setTrainerTarget] = useState(null);
  const [trainerInitialEnrollmentId, setTrainerInitialEnrollmentId] = useState(null);
  const [studentOverviewTarget, setStudentOverviewTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const queryClient = useQueryClient();
  const isFetching = useIsFetching({ queryKey: queryKeys.admin.users }) > 0;

  const teamsQuery = useQuery({
    queryKey: [...queryKeys.admin.teams, 'filter-options'],
    queryFn: () => getAdminTeams({ limit: 100 }),
    staleTime: OPTIONS_STALE_MS,
  });

  const groupFilterOptions = useMemo(() => {
    const rawTeams = Array.isArray(teamsQuery.data?.items) ? teamsQuery.data.items : [];
    const activeTeams = rawTeams
      .filter((t) => t && t.status !== TEAM_STATUS.DISBANDED)
      .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
    return [
      { value: 'in_group', label: 'In any group' },
      { value: 'individual', label: 'Individual (no group)' },
      ...activeTeams.map((team) => ({
        value: team._id,
        label: team.college ? `${team.name} · ${team.college}` : team.name,
      })),
    ];
  }, [teamsQuery.data]);

  const handleResetFilters = () => {
    clear();
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.users });
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.teams });
  };

  const filters = useMemo(
    () => ({
      role: values.role,
      status: values.status,
      trainerAssignment: values.trainerAssignment,
      teamId: values.teamId,
    }),
    [values.role, values.status, values.trainerAssignment, values.teamId],
  );

  const columns = useMemo(
    () => [
      {
        key: 'name',
        header: 'User',
        sortable: true,
        headerClassName: 'min-w-[220px]',
        className: 'min-w-[220px]',
        cell: (user) => {
          const isStudent = (user.roles ?? []).includes(ROLES.STUDENT);
          return (
            <div>
              {isStudent ? (
                <button
                  type="button"
                  onClick={() => setStudentOverviewTarget(user)}
                  title="View enrolled domains, projects & assigned mentors"
                  className="group w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded"
                >
                  <PersonCell person={user} isYou={user._id === currentUserId} />
                </button>
              ) : (
                <PersonCell person={user} isYou={user._id === currentUserId} />
              )}
              {user.referredByTpo ? (
                <span
                  className="mt-1 inline-flex items-center rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-medium text-brand-700 dark:bg-brand-950/60 dark:text-brand-300"
                  title={`Referred by TPO ${user.referredByTpo.name} (${user.referredByTpo.college})`}
                >
                  TPO: {user.referredByTpo.referralCode}
                </span>
              ) : null}
            </div>
          );
        },
      },
      {
        key: 'roles',
        header: 'Roles',
        headerClassName: 'min-w-[130px]',
        className: 'min-w-[130px]',
        cell: (user) => <RoleBadges roles={user.roles ?? []} />,
      },
      {
        key: 'group',
        header: 'Group',
        sortable: true,
        headerClassName: 'min-w-[180px]',
        className: 'min-w-[180px]',
        cell: (user) => {
          const isStudent = (user.roles ?? []).includes(ROLES.STUDENT);
          const teams = Array.isArray(user.teams) ? user.teams : [];
          if (!isStudent && teams.length === 0) {
            return <span className="text-slate-400">—</span>;
          }
          if (teams.length === 0) {
            return (
              <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                Individual
              </span>
            );
          }
          return (
            <div className="flex flex-wrap gap-1.5">
              {teams.map((team) => (
                <button
                  key={team._id}
                  type="button"
                  onClick={() => setValue('teamId', values.teamId === team._id ? '' : team._id)}
                  title={`${team.name}${team.college ? ` (${team.college})` : ''} · Click to filter by this group`}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors',
                    values.teamId === team._id
                      ? 'border-brand-500 bg-brand-600 text-white'
                      : 'border-brand-200 bg-brand-50 text-brand-800 hover:bg-brand-100 dark:border-brand-800 dark:bg-brand-950/60 dark:text-brand-300 dark:hover:bg-brand-900/60',
                  )}
                >
                  <Users className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="max-w-[140px] truncate">{team.name}</span>
                  {team.isLeader ? (
                    <Star
                      className="h-3 w-3 shrink-0 fill-amber-400 text-amber-500"
                      aria-label="Team Leader"
                    />
                  ) : team.status === 'INVITED' ? (
                    <span className="text-[10px] opacity-80">(Invited)</span>
                  ) : null}
                </button>
              ))}
            </div>
          );
        },
      },
      {
        key: 'assignedTrainer',
        header: 'Assigned Trainer',
        headerClassName: 'min-w-[230px]',
        className: 'min-w-[230px]',
        cell: (user) => {
          const isStudent = (user.roles ?? []).includes(ROLES.STUDENT);
          if (!isStudent) {
            return <span className="text-slate-400">—</span>;
          }

          const assignment = user.assignedTrainer;
          const trainer = assignment?.trainer;

          if (assignment?.assigned && trainer) {
            return (
              <div className="flex items-center justify-between gap-3 min-w-[210px]">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100" title={trainer.name}>
                    {trainer.name}
                  </p>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400" title={trainer.email}>
                    {trainer.email}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 shrink-0 px-2.5 text-xs font-medium text-brand-600 hover:bg-brand-50 hover:text-brand-700 border-slate-200 dark:border-slate-700 dark:text-brand-400 dark:hover:bg-slate-800"
                  onClick={() => setTrainerTarget(user)}
                >
                  Change
                </Button>
              </div>
            );
          }

          return (
            <div className="flex items-center justify-between gap-3 min-w-[210px]">
              <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 shrink-0 dark:bg-slate-800 dark:text-slate-400">
                Unassigned
              </span>
              <Button
                variant="outline"
                size="sm"
                className="h-7 shrink-0 px-2.5 text-xs font-medium text-sky-600 hover:bg-sky-50 hover:text-sky-700 border-slate-200 dark:border-slate-700 dark:text-sky-400 dark:hover:bg-slate-800"
                onClick={() => setTrainerTarget(user)}
              >
                Assign
              </Button>
            </div>
          );
        },
      },
      {
        key: 'status',
        header: 'Status',
        headerClassName: 'min-w-[110px]',
        className: 'min-w-[110px]',
        cell: (user) => <StatusBadge status={user.status} />,
      },
      {
        key: 'emailVerified',
        header: 'Email',
        cell: (user) => <EmailVerified verified={Boolean(user.emailVerified)} />,
      },
      {
        key: 'createdAt',
        header: 'Joined',
        sortable: true,
        cell: (user) => <span className="whitespace-nowrap text-slate-600 dark:text-slate-400">{formatDate(user.createdAt)}</span>,
      },
      {
        key: 'actions',
        header: <span className="sr-only">Actions</span>,
        align: 'right',
        cell: (user) => {
          const isSelf = user._id === currentUserId;
          const isSuspended = user.status === USER_STATUS.SUSPENDED;
          let statusItem;
          if (isSuspended) {
            statusItem = {
              label: 'Reactivate account',
              icon: UserCheck,
              onClick: () => setStatusTarget({ user, nextStatus: USER_STATUS.ACTIVE }),
            };
          } else if (isSelf) {
            statusItem = { label: "You can't suspend yourself", icon: Ban, disabled: true };
          } else {
            statusItem = {
              label: 'Suspend account',
              icon: Ban,
              danger: true,
              onClick: () => setStatusTarget({ user, nextStatus: USER_STATUS.SUSPENDED }),
            };
          }

          const isStudent = (user.roles ?? []).includes(ROLES.STUDENT);
          const studentTrainerItems = isStudent
            ? [
                {
                  label: user.assignedTrainer?.assigned ? 'Change trainer' : 'Assign trainer',
                  icon: user.assignedTrainer?.assigned ? UserCog : UserPlus,
                  onClick: () => setTrainerTarget(user),
                },
                { divider: true },
              ]
            : [];

          return (
            <DropdownMenu
              align="end"
              label={user.name || user.email}
              trigger={
                <Button
                  id={actionsButtonId(user._id)}
                  variant="ghost"
                  size="icon"
                  leftIcon={MoreHorizontal}
                  aria-label={`Actions for ${user.name || user.email}`}
                />
              }
              items={[
                ...studentTrainerItems,
                { label: 'Change roles', icon: UserCog, onClick: () => setRoleTarget(user) },
                { divider: true },
                statusItem,
                isSelf
                  ? { label: "You can't delete yourself", icon: Trash2, disabled: true }
                  : {
                      label: 'Delete user',
                      icon: Trash2,
                      danger: true,
                      onClick: () => setDeleteTarget(user),
                    },
              ]}
            />
          );
        },
      },
    ],
    [currentUserId, setValue, values.teamId],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Users"
        description="Manage roles, groups, and account access. Every change is recorded in the audit log."
      />

      <DataTable
        fetcher={fetchAdminUsers}
        queryKey={queryKeys.admin.users}
        filters={filters}
        columns={columns}
        searchPlaceholder="Search name, email, or group…"
        pageSizeOptions={PAGE_SIZE_OPTIONS}
        caption="Users"
        toolbar={
          <div className="flex flex-wrap items-center gap-2 sm:mr-2">
            <FilterSelect
              label="Filter by role"
              allLabel="All roles"
              value={values.role}
              onChange={(value) => setValue('role', value)}
              options={ROLE_OPTIONS}
              className="sm:w-32"
            />
            <FilterSelect
              label="Filter by group"
              allLabel="All groups"
              value={values.teamId}
              onChange={(value) => setValue('teamId', value)}
              options={groupFilterOptions}
              className="sm:w-48"
            />
            <FilterSelect
              label="Filter by status"
              allLabel="All statuses"
              value={values.status}
              onChange={(value) => setValue('status', value)}
              options={USER_STATUS_OPTIONS}
              className="sm:w-36"
            />
            <FilterSelect
              label="Trainer assignment"
              allLabel="All trainer assignments"
              value={values.trainerAssignment}
              onChange={(value) => setValue('trainerAssignment', value)}
              options={TRAINER_ASSIGNMENT_OPTIONS}
              className="sm:w-48"
            />
            <Tooltip content={activeCount > 0 ? 'Reset filters and reload' : 'Reload'}>
              <Button
                variant="outline"
                size="icon"
                className={cn(
                  'h-10 w-10 shrink-0 text-slate-500 hover:text-brand-600 hover:border-brand-300 transition-colors dark:text-slate-400 dark:hover:text-brand-400 dark:border-slate-700 dark:hover:border-brand-500',
                  activeCount > 0 && 'border-brand-400 bg-brand-50/60 text-brand-600 hover:bg-brand-100 dark:border-brand-600 dark:bg-brand-950/60 dark:text-brand-400 dark:hover:bg-brand-900/60',
                )}
                aria-label="Reload and reset filters"
                onClick={handleResetFilters}
                disabled={isFetching}
              >
                <RefreshCw
                  className={cn('h-4 w-4', isFetching && 'animate-spin text-brand-600')}
                  aria-hidden="true"
                />
              </Button>
            </Tooltip>
          </div>
        }
        emptyState={{
          icon: Users,
          title: 'No users yet',
          description: 'People appear here as soon as they register.',
        }}
      />

      <RoleChangeDialog
        user={roleTarget}
        currentUserId={currentUserId}
        onClose={() => {
          focusRowActions(roleTarget?._id);
          setRoleTarget(null);
        }}
        onSaved={(updated) => {
          // Keep the session in sync when admins change their own roles.
          if (updated?._id === currentUserId && Array.isArray(updated.roles)) {
            updateUser({ roles: updated.roles });
          }
        }}
      />
      <UserStatusDialog
        target={statusTarget}
        onClose={() => {
          focusRowActions(statusTarget?.user?._id);
          setStatusTarget(null);
        }}
      />
      <DeleteUserDialog
        user={deleteTarget}
        onClose={() => setDeleteTarget(null)}
      />
      <ChangeTrainerDialog
        student={trainerTarget}
        initialEnrollmentId={trainerInitialEnrollmentId}
        open={Boolean(trainerTarget)}
        onClose={() => {
          focusRowActions(trainerTarget?._id);
          setTrainerTarget(null);
          setTrainerInitialEnrollmentId(null);
        }}
      />
      <StudentEnrollmentsDrawer
        student={studentOverviewTarget}
        open={Boolean(studentOverviewTarget)}
        onClose={() => setStudentOverviewTarget(null)}
        onAssignProject={(student, enrollmentId) => {
          setStudentOverviewTarget(null);
          setTrainerInitialEnrollmentId(enrollmentId);
          setTrainerTarget(student);
        }}
      />
    </div>
  );
}

export default UsersPage;
