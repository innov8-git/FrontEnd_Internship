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
import { Award, CheckCircle2, Eye, Send } from '@/shared/icons';
import { CERTIFICATE_STATUS, PAGE_SIZE_OPTIONS } from '@/shared/constants';
import { queryKeys } from '@/services/queryKeys';
import { useDocumentTitle } from '@/shared/hooks';
import { getErrorMessage } from '@/shared/utils/errors';
import { formatDate, formatDuration } from '@/shared/utils/helpers';
import { CertificateReviewModal } from '../components/CertificateReviewModal';
import { ClearFiltersButton } from '../components/ClearFiltersButton';
import { FilterSelect } from '../components/FilterSelect';
import { PersonCell } from '../components/PersonCell';
import { CERTIFICATE_STATUS_TABS, EMAIL_STATUS_TABS } from '../constants';
import {
  fetchAdminCertificates,
  hasPendingEmail,
  useResendCertificateEmail,
} from '../hooks/useAdminCertificates';
import { useUrlFilters } from '../hooks/useUrlFilters';

const FILTER_KEYS = ['status', 'emailStatus'];
const INITIAL_SORT = { key: 'createdAt', direction: 'desc' };
const POLL_WINDOW_MS = 20 * 1000;
const POLL_INTERVAL_MS = 2500;

const EMAIL_FILTER_OPTIONS = EMAIL_STATUS_TABS.filter((tab) => tab.value !== '');

function studentOf(certificate) {
  return certificate.student ?? { name: certificate.studentName };
}

/**
 * Admin Certificates page: review & approve pending certificates, preview/edit details,
 * send PDFs to students, revoke issued certificates, and monitor/resend email delivery.
 */
export function CertificatesPage() {
  useDocumentTitle('Certificates');
  const { values, setValue, clear, activeCount } = useUrlFilters(FILTER_KEYS);
  const [reviewTarget, setReviewTarget] = useState(null);
  const [resendTarget, setResendTarget] = useState(null);
  const [pollUntil, setPollUntil] = useState(0);
  const resend = useResendCertificateEmail();

  // Default to Pending approval unless the admin picked another tab or filtered by emailStatus
  const activeTab = values.status || (values.emailStatus ? 'ALL' : CERTIFICATE_STATUS.PENDING_APPROVAL);
  const effectiveStatus = activeTab === 'ALL' ? '' : activeTab;

  const filters = useMemo(
    () => ({ emailStatus: values.emailStatus, status: effectiveStatus }),
    [values.emailStatus, effectiveStatus],
  );

  const queryOptions = {
    refetchInterval: (query) =>
      Date.now() < pollUntil && hasPendingEmail(query.state.data) ? POLL_INTERVAL_MS : false,
  };

  const columns = useMemo(
    () => [
      {
        key: 'certificateNo',
        header: 'Certificate',
        sortable: true,
        cell: (certificate) =>
          certificate.certificateNo ? (
            <span className="whitespace-nowrap font-mono text-xs text-slate-900">
              {certificate.certificateNo}
            </span>
          ) : (
            <span className="whitespace-nowrap text-xs italic text-slate-400">
              Assigned on approval
            </span>
          ),
      },
      {
        key: 'student',
        header: 'Student',
        cell: (certificate) => <PersonCell person={studentOf(certificate)} avatarSize="xs" />,
      },
      {
        key: 'designation',
        header: 'Internship',
        cell: (certificate) => (
          <div className="min-w-0 max-w-[16rem]">
            <p className="truncate font-medium text-slate-900">
              {certificate.details?.designation ||
                certificate.designation?.name ||
                'Unknown designation'}
            </p>
            <p className="truncate text-xs text-slate-500">
              {[
                certificate.details?.companyName,
                certificate.details?.department || certificate.domain?.name,
                certificate.durationMonths ? formatDuration(certificate.durationMonths) : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
        ),
      },
      {
        key: 'createdAt',
        header: 'Date',
        sortable: true,
        cell: (certificate) => (
          <span className="whitespace-nowrap text-slate-600">
            {certificate.issuedAt
              ? formatDate(certificate.issuedAt)
              : formatDate(certificate.createdAt)}
          </span>
        ),
      },
      {
        key: 'status',
        header: 'Status',
        cell: (certificate) => <StatusBadge status={certificate.status} />,
      },
      {
        key: 'emailStatus',
        header: 'Email',
        cell: (certificate) =>
          certificate.emailStatus ? (
            <StatusBadge status={certificate.emailStatus} />
          ) : (
            <span className="text-sm text-slate-400">—</span>
          ),
      },
      {
        key: 'actions',
        header: <span className="sr-only">Actions</span>,
        align: 'right',
        cell: (certificate) => {
          const name = studentOf(certificate).name || 'the student';

          if (certificate.status === CERTIFICATE_STATUS.PENDING_APPROVAL) {
            return (
              <Button
                size="sm"
                leftIcon={CheckCircle2}
                onClick={() => setReviewTarget(certificate)}
                aria-label={`Review and approve certificate for ${name}`}
              >
                Review &amp; Approve
              </Button>
            );
          }

          if (certificate.status === CERTIFICATE_STATUS.ISSUED) {
            return (
              <div className="flex items-center justify-end gap-1.5">
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={Eye}
                  onClick={() => setReviewTarget(certificate)}
                  aria-label={`View certificate ${certificate.certificateNo}`}
                >
                  View
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={Send}
                  onClick={() => setResendTarget(certificate)}
                  aria-label={`Resend certificate ${certificate.certificateNo} to ${name}`}
                >
                  Resend
                </Button>
              </div>
            );
          }

          return (
            <Button
              variant="outline"
              size="sm"
              leftIcon={Eye}
              onClick={() => setReviewTarget(certificate)}
              aria-label={`Inspect certificate for ${name}`}
            >
              View
            </Button>
          );
        },
      },
    ],
    [],
  );

  const target = resendTarget;
  const targetStudent = target ? studentOf(target) : null;

  const handleResend = async () => {
    if (!target || resend.isPending) return;
    try {
      await resend.mutateAsync(target._id);
      setPollUntil(Date.now() + POLL_WINDOW_MS);
      toast.success('Certificate email sent', {
        description: targetStudent?.email
          ? `Emailed with PDF attached to ${targetStudent.email}.`
          : 'The certificate email has been sent.',
      });
      setResendTarget(null);
    } catch (error) {
      toast.error("The email wasn't sent", { description: getErrorMessage(error) });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Certificates"
        description="Review completed internships, verify certificate details, and approve them before they are sent to students."
      >
        <Tabs
          variant="pills"
          aria-label="Filter by certificate status"
          items={CERTIFICATE_STATUS_TABS}
          value={activeTab}
          onChange={(value) => setValue('status', value)}
        />
      </PageHeader>

      <DataTable
        fetcher={fetchAdminCertificates}
        queryKey={queryKeys.admin.certificates}
        queryOptions={queryOptions}
        filters={filters}
        columns={columns}
        initialSort={INITIAL_SORT}
        searchPlaceholder="Search certificate no. or student…"
        pageSizeOptions={PAGE_SIZE_OPTIONS}
        caption="Certificates"
        toolbar={
          <>
            <FilterSelect
              label="Filter by email status"
              allLabel="All email statuses"
              value={values.emailStatus}
              onChange={(value) => setValue('emailStatus', value)}
              options={EMAIL_FILTER_OPTIONS}
            />
            <ClearFiltersButton count={activeCount} onClear={() => clear()} />
          </>
        }
        emptyState={{
          icon: Award,
          title:
            effectiveStatus === CERTIFICATE_STATUS.PENDING_APPROVAL
              ? 'No certificates awaiting approval'
              : 'No certificates found',
          description:
            effectiveStatus === CERTIFICATE_STATUS.PENDING_APPROVAL
              ? 'When a student finishes all required tasks, their certificate will appear here for your review and approval.'
              : 'No certificates match the current filters.',
        }}
      />

      <CertificateReviewModal
        certificate={reviewTarget}
        open={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        onResend={(cert) => {
          setReviewTarget(null);
          setResendTarget(cert);
        }}
      />

      <ConfirmDialog
        open={Boolean(resendTarget)}
        onClose={() => setResendTarget(null)}
        onConfirm={handleResend}
        title="Resend certificate email?"
        message={
          target ? (
            <>
              We&apos;ll email certificate{' '}
              <span className="font-mono text-slate-900">{target.certificateNo}</span> (with PDF
              attached) to {targetStudent?.name || 'the student'}
              {targetStudent?.email ? ` at ${targetStudent.email}` : ''} again.
            </>
          ) : null
        }
        confirmLabel="Resend email"
        loading={resend.isPending}
      />
    </div>
  );
}

export default CertificatesPage;
