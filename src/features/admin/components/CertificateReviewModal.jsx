import { useEffect, useMemo, useState } from 'react';
import {
  Button,
  ConfirmDialog,
  FormField,
  Input,
  Modal,
  Select,
  StatusBadge,
  StatusBanner,
  Textarea,
  toast,
} from '@/shared/components/ui';
import {
  Ban,
  CheckCircle2,
  Eye,
  RotateCcw,
  Send,
  ShieldAlert,
  XCircle,
} from '@/shared/icons';
import { CERTIFICATE_STATUS, paths } from '@/shared/constants';
import { getErrorMessage } from '@/shared/utils/errors';
import { absoluteUrl, formatDate } from '@/shared/utils/helpers';
import { CertificateSheet } from '@/features/certificates/components/CertificateSheet';
import { SALUTATION_OPTIONS } from '../constants';
import {
  useApproveAdminCertificate,
  usePreviewAdminCertificate,
  useRejectAdminCertificate,
  useReopenAdminCertificate,
  useRevokeAdminCertificate,
  useUpdateAdminCertificate,
} from '../hooks/useAdminCertificates';

const EMPTY_DETAILS = {
  salutation: '',
  studentName: '',
  companyName: 'Inlarge Software',
  designation: '',
  department: '',
  startDate: '',
  endDate: '',
};

function initialFormFrom(certificate) {
  const d = certificate?.details || {};
  return {
    salutation: d.salutation ?? '',
    studentName: d.studentName ?? certificate?.student?.name ?? '',
    companyName: d.companyName ?? 'Inlarge Software',
    designation: d.designation ?? certificate?.designation?.name ?? '',
    department: d.department ?? certificate?.domain?.name ?? '',
    startDate: d.startDate ?? '',
    endDate: d.endDate ?? '',
  };
}

function openDataUrlPdf(dataUrl) {
  if (!dataUrl) return;
  if (dataUrl.startsWith('data:')) {
    fetch(dataUrl)
      .then((r) => r.blob())
      .then((blob) => {
        const blobUrl = URL.createObjectURL(blob);
        window.open(blobUrl, '_blank', 'noopener,noreferrer');
        setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
      })
      .catch(() => window.open(dataUrl, '_blank', 'noopener,noreferrer'));
  } else {
    window.open(dataUrl, '_blank', 'noopener,noreferrer');
  }
}

export function CertificateReviewModal({ certificate, open, onClose, onResend }) {
  const [form, setForm] = useState(EMPTY_DETAILS);
  const [confirmApproveOpen, setConfirmApproveOpen] = useState(false);
  const [reasonMode, setReasonMode] = useState(null); // 'reject' | 'revoke' | null
  const [reasonText, setReasonText] = useState('');

  const updateMutation = useUpdateAdminCertificate();
  const approveMutation = useApproveAdminCertificate();
  const rejectMutation = useRejectAdminCertificate();
  const reopenMutation = useReopenAdminCertificate();
  const revokeMutation = useRevokeAdminCertificate();
  const previewMutation = usePreviewAdminCertificate();

  useEffect(() => {
    if (certificate && open) {
      setForm(initialFormFrom(certificate));
      setConfirmApproveOpen(false);
      setReasonMode(null);
      setReasonText('');
    }
  }, [certificate, open]);

  const initial = useMemo(() => initialFormFrom(certificate), [certificate]);
  const isDirty = useMemo(
    () => Object.keys(EMPTY_DETAILS).some((k) => form[k] !== initial[k]),
    [form, initial],
  );

  const formError = useMemo(() => {
    if (!form.studentName.trim()) return 'Student name is required.';
    if (!form.companyName.trim()) return 'Company name is required.';
    if (!form.designation.trim()) return 'Role / designation is required.';
    if (!form.department.trim()) return 'Department is required.';
    if (!form.startDate || !form.endDate) return 'Start and end dates are required.';
    if (form.endDate < form.startDate) return 'End date cannot be before start date.';
    return null;
  }, [form]);

  if (!certificate) return null;

  const isPending = certificate.status === CERTIFICATE_STATUS.PENDING_APPROVAL;
  const isIssued = certificate.status === CERTIFICATE_STATUS.ISSUED;
  const isRejected = certificate.status === CERTIFICATE_STATUS.REJECTED;
  const isRevoked = certificate.status === CERTIFICATE_STATUS.REVOKED;

  const studentName = certificate.student?.name || form.studentName || 'the student';
  const studentEmail = certificate.student?.email || '';
  const verifyUrl = certificate.certificateNo
    ? absoluteUrl(paths.verifyCertificate(certificate.certificateNo))
    : '';

  const setField = (key) => (e) => {
    setForm((prev) => ({ ...prev, [key]: e.target.value }));
  };

  const handleSaveDraft = async () => {
    if (formError || updateMutation.isPending) return;
    try {
      await updateMutation.mutateAsync({ id: certificate._id, details: form });
      toast.success('Certificate draft saved');
    } catch (error) {
      toast.error('Could not save draft', { description: getErrorMessage(error) });
    }
  };

  const handlePreviewPdf = async () => {
    if (previewMutation.isPending) return;
    try {
      if (isPending && isDirty && !formError) {
        await updateMutation.mutateAsync({ id: certificate._id, details: form });
      }
      const res = await previewMutation.mutateAsync(certificate._id);
      openDataUrlPdf(res?.url);
    } catch (error) {
      toast.error('Could not generate PDF preview', { description: getErrorMessage(error) });
    }
  };

  const handleApproveConfirm = async () => {
    if (approveMutation.isPending || formError) return;
    try {
      const res = await approveMutation.mutateAsync({ id: certificate._id, details: form });
      toast.success('Certificate approved & sent', {
        description: res?.message || `Sent to ${studentEmail || studentName}.`,
      });
      setConfirmApproveOpen(false);
      onClose?.();
    } catch (error) {
      toast.error('Approval failed', { description: getErrorMessage(error) });
    }
  };

  const handleReasonSubmit = async () => {
    const trimmed = reasonText.trim();
    if (trimmed.length < 5) {
      toast.error('Please enter a reason (at least 5 characters).');
      return;
    }
    try {
      if (reasonMode === 'reject') {
        await rejectMutation.mutateAsync({ id: certificate._id, reason: trimmed });
        toast.success('Certificate rejected');
      } else if (reasonMode === 'revoke') {
        await revokeMutation.mutateAsync({ id: certificate._id, reason: trimmed });
        toast.success('Certificate revoked');
      }
      setReasonMode(null);
      setReasonText('');
      onClose?.();
    } catch (error) {
      toast.error('Action failed', { description: getErrorMessage(error) });
    }
  };

  const handleReopen = async () => {
    if (reopenMutation.isPending) return;
    try {
      await reopenMutation.mutateAsync(certificate._id);
      toast.success('Certificate reopened for approval');
      onClose?.();
    } catch (error) {
      toast.error('Could not reopen certificate', { description: getErrorMessage(error) });
    }
  };

  const footer = (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          leftIcon={Eye}
          onClick={handlePreviewPdf}
          loading={previewMutation.isPending}
          disabled={isPending && Boolean(formError)}
        >
          Open PDF
        </Button>
        {isPending && isDirty ? (
          <Button
            variant="outline"
            size="sm"
            onClick={handleSaveDraft}
            loading={updateMutation.isPending}
            disabled={Boolean(formError)}
          >
            Save draft
          </Button>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {isPending ? (
          <>
            <Button
              variant="outline"
              size="sm"
              leftIcon={XCircle}
              onClick={() => {
                setReasonMode('reject');
                setReasonText('');
              }}
            >
              Reject
            </Button>
            <Button
              size="sm"
              leftIcon={CheckCircle2}
              disabled={Boolean(formError)}
              onClick={() => setConfirmApproveOpen(true)}
            >
              Approve &amp; Send
            </Button>
          </>
        ) : null}

        {isRejected ? (
          <Button
            size="sm"
            leftIcon={RotateCcw}
            loading={reopenMutation.isPending}
            onClick={handleReopen}
          >
            Reopen for approval
          </Button>
        ) : null}

        {isIssued ? (
          <>
            <Button
              variant="outline"
              size="sm"
              leftIcon={Send}
              onClick={() => onResend?.(certificate)}
            >
              Resend email
            </Button>
            <Button
              variant="danger"
              size="sm"
              leftIcon={Ban}
              onClick={() => {
                setReasonMode('revoke');
                setReasonText('');
              }}
            >
              Revoke
            </Button>
          </>
        ) : null}
      </div>
    </div>
  );

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        size="2xl"
        title={
          <span className="flex flex-wrap items-center gap-2.5">
            <span>
              {isPending ? 'Review & Approve Certificate' : 'Certificate Details'}
            </span>
            <StatusBadge status={certificate.status} />
          </span>
        }
        description={
          <span>
            {studentName}
            {studentEmail ? ` · ${studentEmail}` : ''}
            {certificate.certificateNo ? ` · ${certificate.certificateNo}` : ''}
          </span>
        }
        footer={footer}
      >
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left column: editable details */}
          <div className="space-y-4 lg:col-span-5">
            {isRejected ? (
              <StatusBanner variant="error" icon={XCircle} title="Certificate rejected">
                {certificate.rejectReason || 'No reason recorded.'}
                {certificate.rejectedAt ? ` (${formatDate(certificate.rejectedAt)})` : ''}
              </StatusBanner>
            ) : null}

            {isRevoked ? (
              <StatusBanner variant="error" icon={ShieldAlert} title="Certificate revoked">
                {certificate.revokeReason || 'No reason recorded.'}
                {certificate.revokedAt ? ` (${formatDate(certificate.revokedAt)})` : ''}
              </StatusBanner>
            ) : null}

            {isPending ? (
              <p className="text-xs text-slate-600">
                Check and edit the fields below before approving. Once you click{' '}
                <strong className="text-slate-900">Approve &amp; Send</strong>, these details are
                locked, a certificate number is assigned, and the PDF is emailed to the student.
              </p>
            ) : (
              <p className="text-xs text-slate-500">
                Approved details are locked so re-downloads always match the issued certificate.
              </p>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <FormField label="Title" htmlFor="cert-salutation">
                <Select
                  id="cert-salutation"
                  value={form.salutation}
                  onChange={setField('salutation')}
                  options={SALUTATION_OPTIONS}
                  disabled={!isPending}
                />
              </FormField>
              <div className="sm:col-span-2">
                <FormField label="Student name" htmlFor="cert-student-name" required>
                  <Input
                    id="cert-student-name"
                    value={form.studentName}
                    onChange={setField('studentName')}
                    disabled={!isPending}
                    placeholder="Full name as on certificate"
                  />
                </FormField>
              </div>
            </div>

            <FormField label="Company name" htmlFor="cert-company" required>
              <Input
                id="cert-company"
                value={form.companyName}
                onChange={setField('companyName')}
                disabled={!isPending}
                placeholder="e.g. Inlarge Software"
              />
            </FormField>

            <FormField label="Role / Designation" htmlFor="cert-designation" required>
              <Input
                id="cert-designation"
                value={form.designation}
                onChange={setField('designation')}
                disabled={!isPending}
                placeholder="e.g. Trainee Software Developer"
              />
            </FormField>

            <FormField label="Department" htmlFor="cert-department" required>
              <Input
                id="cert-department"
                value={form.department}
                onChange={setField('department')}
                disabled={!isPending}
                placeholder="e.g. Development"
              />
            </FormField>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="Start date" htmlFor="cert-start-date" required>
                <Input
                  id="cert-start-date"
                  type="date"
                  value={form.startDate}
                  onChange={setField('startDate')}
                  disabled={!isPending}
                />
              </FormField>
              <FormField label="End date" htmlFor="cert-end-date" required>
                <Input
                  id="cert-end-date"
                  type="date"
                  value={form.endDate}
                  onChange={setField('endDate')}
                  disabled={!isPending}
                />
              </FormField>
            </div>

            {isPending && formError ? (
              <p className="text-xs font-medium text-rose-600" role="alert">
                {formError}
              </p>
            ) : null}

            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
              <span className="font-medium text-slate-800">Signatory:</span>{' '}
              {certificate.signatory?.name || 'Mr. Dhananjay Pisal'} (
              {certificate.signatory?.title || 'Director'})
            </div>

            {reasonMode ? (
              <div className="space-y-2.5 rounded-xl border border-rose-200 bg-rose-50/70 p-3.5">
                <FormField
                  label={reasonMode === 'reject' ? 'Rejection reason' : 'Revocation reason'}
                  htmlFor="cert-reason"
                  required
                >
                  <Textarea
                    id="cert-reason"
                    rows={3}
                    value={reasonText}
                    onChange={(e) => setReasonText(e.target.value)}
                    placeholder={
                      reasonMode === 'reject'
                        ? 'Explain why this certificate is being held back…'
                        : 'Explain why this issued certificate is being revoked…'
                    }
                  />
                </FormField>
                <div className="flex justify-end gap-2">
                  <Button variant="ghost" size="sm" onClick={() => setReasonMode(null)}>
                    Cancel
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    loading={rejectMutation.isPending || revokeMutation.isPending}
                    onClick={handleReasonSubmit}
                  >
                    {reasonMode === 'reject' ? 'Confirm reject' : 'Confirm revoke'}
                  </Button>
                </div>
              </div>
            ) : null}
          </div>

          {/* Right column: live certificate preview */}
          <div className="rounded-xl border border-slate-200 bg-slate-100/80 p-3 sm:p-5 lg:col-span-7">
            <div className="mb-2.5 flex items-center justify-between text-xs text-slate-500">
              <span className="font-medium text-slate-700">Live certificate preview</span>
              <span>A4 portrait · matches exported PDF</span>
            </div>
            <CertificateSheet
              details={form}
              signatory={certificate.signatory}
              certificateNo={certificate.certificateNo}
              verifyUrl={verifyUrl}
              preview={!isIssued}
            />
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmApproveOpen}
        onClose={() => setConfirmApproveOpen(false)}
        onConfirm={handleApproveConfirm}
        title="Approve and send certificate?"
        message={
          <>
            This will lock the certificate details for{' '}
            <strong className="text-slate-900">
              {[form.salutation, form.studentName].filter(Boolean).join(' ')}
            </strong>
            , assign an official certificate number, and email the PDF to{' '}
            <strong className="text-slate-900">{studentEmail || 'the student'}</strong>.
          </>
        }
        confirmLabel="Approve & Send"
        loading={approveMutation.isPending}
      />
    </>
  );
}

export default CertificateReviewModal;
