import { useMemo, useState } from 'react';
import {
  Button,
  ConfirmDialog,
  DataTable,
  PageHeader,
  StatusBadge,
  Tabs,
  toast,
} from '@/shared/components/ui';
import { Mail, Send } from '@/shared/icons';
import { PAGE_SIZE_OPTIONS } from '@/shared/constants';
import { queryKeys } from '@/services/queryKeys';
import { useDocumentTitle } from '@/shared/hooks';
import { getErrorMessage } from '@/shared/utils/errors';
import { formatDate, formatDuration } from '@/shared/utils/helpers';
import { ClearFiltersButton } from '../components/ClearFiltersButton';
import { PersonCell } from '../components/PersonCell';
import { OFFER_LETTER_STATUS_TABS } from '../constants';
import {
  fetchAdminOfferLetters,
  useSendOfferLetter,
} from '../hooks/useAdminOfferLetters';
import { useUrlFilters } from '../hooks/useUrlFilters';

const FILTER_KEYS = ['status'];
const INITIAL_SORT = { key: 'createdAt', direction: 'desc' };

/** Admin Offer Letters page — list students with pending/sent offer letters. */
export function OfferLettersPage() {
  useDocumentTitle('Offer Letters');
  const { values, setValue, clear, activeCount } = useUrlFilters(FILTER_KEYS);
  const [sendTarget, setSendTarget] = useState(null);
  const send = useSendOfferLetter();

  const filters = useMemo(() => ({ status: values.status }), [values.status]);

  const columns = useMemo(
    () => [
      {
        key: 'student',
        header: 'Student',
        cell: (row) => (
          <PersonCell
            person={row.student ?? { name: 'Unknown' }}
            avatarSize="xs"
          />
        ),
      },
      {
        key: 'email',
        header: 'Email',
        cell: (row) => (
          <span className="text-sm text-slate-600">
            {row.student?.email || '—'}
          </span>
        ),
      },
      {
        key: 'college',
        header: 'College',
        cell: (row) => (
          <span className="text-sm text-slate-600 max-w-[12rem] truncate block">
            {row.student?.college || '—'}
          </span>
        ),
      },
      {
        key: 'designation',
        header: 'Designation',
        cell: (row) => (
          <div className="min-w-0 max-w-[14rem]">
            <p className="truncate font-medium text-slate-900">
              {row.designation?.name || 'Unknown'}
            </p>
            <p className="truncate text-xs text-slate-500">
              {[
                row.domain?.name,
                row.durationMonths
                  ? formatDuration(row.durationMonths)
                  : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
        ),
      },
      {
        key: 'enrolledDate',
        header: 'Enrolled',
        sortable: true,
        cell: (row) => (
          <span className="whitespace-nowrap text-slate-600">
            {formatDate(row.enrolledDate)}
          </span>
        ),
      },
      {
        key: 'status',
        header: 'Status',
        cell: (row) => <StatusBadge status={row.status} />,
      },
      {
        key: 'sentAt',
        header: 'Sent At',
        sortable: true,
        cell: (row) =>
          row.sentAt ? (
            <span className="whitespace-nowrap text-slate-600">
              {formatDate(row.sentAt)}
            </span>
          ) : (
            <span className="text-sm text-slate-400">—</span>
          ),
      },
      {
        key: 'actions',
        header: <span className="sr-only">Actions</span>,
        align: 'right',
        cell: (row) => {
          if (row.status === 'SENT') {
            return (
              <span className="whitespace-nowrap text-xs text-emerald-600 font-medium">
                ✓ Dispatched
              </span>
            );
          }
          return (
            <Button
              variant="outline"
              size="sm"
              leftIcon={Send}
              onClick={() => setSendTarget(row)}
              aria-label={`Send offer letter to ${row.student?.name || 'student'}`}
            >
              Send Offer Letter
            </Button>
          );
        },
      },
    ],
    [],
  );

  const target = sendTarget;
  const targetStudent = target?.student;

  const handleSend = async () => {
    if (!target || send.isPending) return;
    try {
      await send.mutateAsync(target.enrollmentId);
      toast.success('Offer letter sent!', {
        description: targetStudent?.email
          ? `The offer letter has been emailed to ${targetStudent.email}.`
          : 'The offer letter has been emailed to the student.',
      });
      setSendTarget(null);
    } catch (error) {
      toast.error('Failed to send offer letter', {
        description: getErrorMessage(error),
      });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Offer Letters"
        description="Manage and dispatch internship offer letters to enrolled students. Click 'Send Offer Letter' to email the auto-filled letter."
      >
        <Tabs
          variant="pills"
          aria-label="Filter by status"
          items={OFFER_LETTER_STATUS_TABS}
          value={values.status}
          onChange={(value) => setValue('status', value)}
        />
      </PageHeader>

      <DataTable
        fetcher={fetchAdminOfferLetters}
        queryKey={queryKeys.admin.offerLetters}
        filters={filters}
        columns={columns}
        initialSort={INITIAL_SORT}
        searchPlaceholder="Search student name or email…"
        pageSizeOptions={PAGE_SIZE_OPTIONS}
        caption="Offer Letters"
        toolbar={
          <ClearFiltersButton count={activeCount} onClear={() => clear()} />
        }
        emptyState={{
          icon: Mail,
          title: 'No offer letters yet',
          description:
            'Offer letters are created automatically when a student completes payment.',
        }}
      />

      <ConfirmDialog
        open={Boolean(sendTarget)}
        onClose={() => setSendTarget(null)}
        onConfirm={handleSend}
        title="Send offer letter?"
        message={
          target ? (
            <>
              This will email the internship offer letter to{' '}
              <span className="font-semibold text-slate-900">
                {targetStudent?.name || 'the student'}
              </span>
              {targetStudent?.email ? ` at ${targetStudent.email}` : ''}. The
              letter includes their designation, department, joining date and
              duration.
            </>
          ) : null
        }
        confirmLabel="Send Offer Letter"
        loading={send.isPending}
      />
    </div>
  );
}

export default OfferLettersPage;
