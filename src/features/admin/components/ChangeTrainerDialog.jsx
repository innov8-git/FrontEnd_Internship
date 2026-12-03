import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button, Modal, Select, toast } from '@/shared/components/ui';
import { GraduationCap, UserCheck, UserCog, UserX } from '@/shared/icons';
import { getAdminEnrollments } from '@/services/adminService';
import { queryKeys } from '@/services/queryKeys';
import { ENROLLMENT_STATUS } from '@/shared/constants';
import { formatDuration } from '@/shared/utils/helpers';
import { useTrainerOptions } from '@/features/assignments/hooks/useAssignments';
import { useUpdateStudentTrainer } from '../hooks/useAdminUsers';

function formatEnrollmentOption(enrollment) {
  const projectTitle = enrollment.project?.title || 'Project not assigned';
  const planParts = [
    enrollment.plan?.designation?.name,
    enrollment.plan?.domain?.name,
    enrollment.plan?.durationMonths ? formatDuration(enrollment.plan.durationMonths) : null,
    enrollment.track === 'app' ? 'App' : 'Web',
  ].filter(Boolean);
  const mentorName = enrollment.assignedTrainer?.assigned
    ? enrollment.assignedTrainer.trainer?.name
    : 'Unassigned';
  return `${projectTitle} — ${planParts.join(' · ')} (Mentor: ${mentorName})`;
}

export function ChangeTrainerDialog({ student, open, onClose, initialEnrollmentId = null }) {
  const trainersQuery = useTrainerOptions();
  const updateMutation = useUpdateStudentTrainer();

  const studentEnrollmentsQuery = useQuery({
    queryKey: [...queryKeys.admin.enrollments, 'student-mentor', student?._id],
    queryFn: () => getAdminEnrollments({ search: student?.email || student?.name, limit: 50 }),
    enabled: Boolean(open && student?._id),
    staleTime: 10_000,
  });

  const studentEnrollments = useMemo(() => {
    const items = studentEnrollmentsQuery.data?.items ?? [];
    return items.filter(
      (e) =>
        (e.userId === student?._id || e.student?._id === student?._id) &&
        e.status !== ENROLLMENT_STATUS.CANCELLED,
    );
  }, [studentEnrollmentsQuery.data, student?._id]);

  const [selectedEnrollmentId, setSelectedEnrollmentId] = useState('');
  const [selectedTrainerId, setSelectedTrainerId] = useState('');
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!open) return;
    if (initialEnrollmentId) {
      setSelectedEnrollmentId(initialEnrollmentId);
      return;
    }
    if (studentEnrollments.length > 0) {
      const stillValid = studentEnrollments.some((e) => e._id === selectedEnrollmentId);
      if (!stillValid) {
        const preferred =
          studentEnrollments.find((e) =>
            [ENROLLMENT_STATUS.IN_PROGRESS, ENROLLMENT_STATUS.ACTIVE].includes(e.status),
          ) || studentEnrollments[0];
        setSelectedEnrollmentId(preferred._id);
      }
    } else if (student?.assignedTrainer?.enrollmentId) {
      setSelectedEnrollmentId(student.assignedTrainer.enrollmentId);
    } else {
      setSelectedEnrollmentId('');
    }
  }, [
    open,
    initialEnrollmentId,
    studentEnrollments,
    selectedEnrollmentId,
    student?.assignedTrainer?.enrollmentId,
  ]);

  const selectedEnrollment = useMemo(
    () => studentEnrollments.find((e) => e._id === selectedEnrollmentId) || null,
    [studentEnrollments, selectedEnrollmentId],
  );

  const currentAssignment = selectedEnrollment
    ? selectedEnrollment.assignedTrainer
    : student?.assignedTrainer;
  const currentTrainer = currentAssignment?.trainer;
  const isAssigned = Boolean(currentAssignment?.assigned && currentTrainer);

  useEffect(() => {
    if (open) {
      setSelectedTrainerId(currentAssignment?.trainerId || '');
      setError(null);
    }
  }, [open, selectedEnrollmentId, currentAssignment?.trainerId]);

  const enrollmentOptions = useMemo(
    () =>
      studentEnrollments.map((e) => ({
        value: e._id,
        label: formatEnrollmentOption(e),
      })),
    [studentEnrollments],
  );

  const trainers = useMemo(() => trainersQuery.data ?? [], [trainersQuery.data]);

  const trainerOptions = useMemo(() => {
    return trainers.map((t) => ({
      value: t._id,
      label: `${t.name}${t.email ? ` (${t.email})` : ''}`,
    }));
  }, [trainers]);

  if (!student) return null;

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!selectedTrainerId) {
      setError('Please select a trainer.');
      return;
    }
    if (selectedTrainerId === currentAssignment?.trainerId) {
      setError('Please choose a different trainer to reassign.');
      return;
    }

    try {
      await updateMutation.mutateAsync({
        id: student._id,
        enrollmentId: selectedEnrollmentId || undefined,
        trainerId: selectedTrainerId,
      });
      const chosenTrainer = trainers.find((t) => t._id === selectedTrainerId);
      const projectLabel = selectedEnrollment?.project?.title
        ? ` (${selectedEnrollment.project.title})`
        : '';
      toast.success(
        isAssigned
          ? `Trainer changed to ${chosenTrainer?.name || 'new trainer'} for ${student.name}${projectLabel}`
          : `Trainer ${chosenTrainer?.name || ''} assigned to ${student.name}${projectLabel}`,
      );
      onClose();
    } catch (err) {
      toast.error(err.message || 'Failed to update trainer');
    }
  };

  const handleUnassign = async () => {
    try {
      await updateMutation.mutateAsync({
        id: student._id,
        enrollmentId: selectedEnrollmentId || undefined,
        unassign: true,
      });
      toast.success(`Trainer unassigned from ${student.name}`);
      onClose();
    } catch (err) {
      toast.error(err.message || 'Failed to unassign trainer');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title={isAssigned ? `Change Trainer: ${student.name}` : `Assign Trainer: ${student.name}`}
      description="Update or reassign the dedicated trainer responsible for reviewing this student's submissions."
      footer={
        <div className="flex w-full items-center justify-between">
          <div>
            {isAssigned && (
              <Button
                variant="outline"
                className="text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
                loading={updateMutation.isPending}
                onClick={handleUnassign}
              >
                <UserX className="h-4 w-4 mr-1.5" />
                Unassign Trainer
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={onClose} disabled={updateMutation.isPending}>
              Cancel
            </Button>
            <Button
              variant="primary"
              leftIcon={UserCheck}
              loading={updateMutation.isPending}
              disabled={!selectedTrainerId || selectedTrainerId === currentAssignment?.trainerId}
              onClick={handleSubmit}
            >
              {isAssigned ? 'Save & Reassign' : 'Assign Trainer'}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Student summary card */}
        <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/60">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{student.name}</p>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">{student.email}</p>
          </div>
        </div>

        {/* Internship / Project selector for students with multiple enrollments */}
        {enrollmentOptions.length > 0 ? (
          <Select
            label="Internship / Project"
            options={enrollmentOptions}
            value={selectedEnrollmentId}
            onChange={(e) => {
              setSelectedEnrollmentId(e.target.value);
              setError(null);
            }}
          />
        ) : null}

        {/* Current trainer status card */}
        <div className="rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-800">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
            Current Assigned Trainer
          </p>
          {isAssigned ? (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserCog className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                <span className="font-medium text-slate-900 dark:text-slate-100">{currentTrainer.name}</span>
                <span className="text-xs text-slate-500 dark:text-slate-400">({currentTrainer.email})</span>
              </div>
              <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                Assigned
              </span>
            </div>
          ) : (
            <p className="text-slate-500 dark:text-slate-400 italic">No trainer is currently assigned to this student.</p>
          )}
        </div>

        {/* Trainer selection */}
        <div>
          <Select
            label="Select New Trainer"
            placeholder="Choose an active trainer…"
            options={trainerOptions}
            value={selectedTrainerId}
            error={error}
            onChange={(e) => {
              setSelectedTrainerId(e.target.value);
              setError(null);
            }}
          />
          {isAssigned && selectedTrainerId === currentAssignment?.trainerId && (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              This trainer is currently assigned. Select another trainer to change.
            </p>
          )}
        </div>
      </div>
    </Modal>
  );
}

export default ChangeTrainerDialog;

