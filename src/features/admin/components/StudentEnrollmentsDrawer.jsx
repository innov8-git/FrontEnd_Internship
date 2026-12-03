import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button, Drawer, Skeleton, StatusBadge } from '@/shared/components/ui';
import { Briefcase, GraduationCap, UserCheck, UserCog } from '@/shared/icons';
import { getAdminEnrollments } from '@/services/adminService';
import { queryKeys } from '@/services/queryKeys';
import { ENROLLMENT_STATUS } from '@/shared/constants';
import { formatDuration } from '@/shared/utils/helpers';

/**
 * Admin drawer opened when clicking a student's name on /admin/users.
 * Displays all domains taken, concurrent project count, and per-project mentor status.
 */
export function StudentEnrollmentsDrawer({ student, open, onClose, onAssignProject }) {
  const enrollmentsQuery = useQuery({
    queryKey: [...queryKeys.admin.enrollments, 'student-overview', student?._id],
    queryFn: () => getAdminEnrollments({ search: student?.email || student?.name, limit: 50 }),
    enabled: Boolean(open && student?._id),
    staleTime: 10_000,
  });

  const enrollments = useMemo(() => {
    const items = enrollmentsQuery.data?.items ?? [];
    return items.filter(
      (e) =>
        (e.userId === student?._id || e.student?._id === student?._id) &&
        e.status !== ENROLLMENT_STATUS.CANCELLED,
    );
  }, [enrollmentsQuery.data, student?._id]);

  const domains = useMemo(() => {
    const names = new Set();
    for (const e of enrollments) {
      if (e.plan?.domain?.name) names.add(e.plan.domain.name);
    }
    return [...names];
  }, [enrollments]);

  const assignedCount = useMemo(
    () => enrollments.filter((e) => e.assignedTrainer?.assigned).length,
    [enrollments],
  );

  if (!student) return null;

  return (
    <Drawer
      open={open}
      onClose={onClose}
      size="lg"
      title={student.name || 'Student Internships'}
      description={student.email ? `${student.email} · Enrolled domains, projects & assigned mentors` : undefined}
      footer={
        <div className="flex w-full justify-end">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Summary KPIs */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/50">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Projects Taken
            </p>
            <p className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
              {enrollments.length}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/50">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Domains
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
              {domains.length > 0 ? domains.join(', ') : '—'}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/50">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Mentors Assigned
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
              {assignedCount} assigned · {Math.max(enrollments.length - assignedCount, 0)} unassigned
            </p>
          </div>
        </div>

        {/* Enrollment / Project list */}
        <div>
          <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <Briefcase className="h-4 w-4 text-brand-600" />
            <span>Enrolled Projects ({enrollments.length})</span>
          </h3>

          {enrollmentsQuery.isLoading && enrollments.length === 0 ? (
            <div className="space-y-3">
              <Skeleton className="h-20 w-full" rounded="lg" />
              <Skeleton className="h-20 w-full" rounded="lg" />
            </div>
          ) : enrollments.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <GraduationCap className="mx-auto mb-2 h-6 w-6 text-slate-400" />
              No active or pending internship enrollments found for this student.
            </div>
          ) : (
            <ul className="space-y-3">
              {enrollments.map((e) => {
                const isAssigned = Boolean(e.assignedTrainer?.assigned && e.assignedTrainer?.trainer);
                const mentor = e.assignedTrainer?.trainer;
                const planMeta = [
                  e.plan?.domain?.name,
                  e.plan?.designation?.name,
                  e.plan?.durationMonths ? formatDuration(e.plan.durationMonths) : null,
                  e.track === 'app' ? 'Mobile App' : 'Web',
                ]
                  .filter(Boolean)
                  .join(' · ');

                return (
                  <li
                    key={e._id}
                    className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {e.project?.title || 'Project not assigned yet'}
                        </p>
                        {planMeta ? (
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {planMeta}
                          </p>
                        ) : null}
                      </div>
                      <StatusBadge status={e.status} />
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                      <div className="flex items-center gap-2 text-xs">
                        <UserCog className="h-4 w-4 text-slate-400" />
                        {isAssigned ? (
                          <span className="font-medium text-emerald-700 dark:text-emerald-400">
                            Mentor: {mentor.name} ({mentor.email})
                          </span>
                        ) : (
                          <span className="font-medium text-amber-700 dark:text-amber-400">
                            Mentor not assigned
                          </span>
                        )}
                      </div>
                      <Button
                        size="xs"
                        variant={isAssigned ? 'outline' : 'primary'}
                        leftIcon={UserCheck}
                        onClick={() => onAssignProject?.(student, e._id)}
                      >
                        {isAssigned ? 'Change Mentor' : 'Assign Mentor'}
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </Drawer>
  );
}

export default StudentEnrollmentsDrawer;
