import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  approveAdminCertificate,
  getAdminCertificates,
  previewAdminCertificate,
  rejectAdminCertificate,
  reopenAdminCertificate,
  resendCertificateEmail,
  revokeAdminCertificate,
  updateAdminCertificate,
} from '@/services/adminService';
import { queryKeys } from '@/services/queryKeys';
import { EMAIL_STATUS } from '@/shared/constants';

/** DataTable fetcher for /admin/certificates: params = { page, limit, search, sort, emailStatus, status }. */
export const fetchAdminCertificates = (params) => getAdminCertificates(params);

/** True when a loaded certificates page still has an email being sent. */
export function hasPendingEmail(data) {
  const items = Array.isArray(data?.items) ? data.items : [];
  return items.some((certificate) => certificate?.emailStatus === EMAIL_STATUS.PENDING);
}

function invalidateAdminCertificateQueries(queryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.certificates }),
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.stats }),
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.audit }),
  ]);
}

export function useUpdateAdminCertificate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, details }) => updateAdminCertificate(id, details),
    onSuccess: () => invalidateAdminCertificateQueries(queryClient),
  });
}

export function useApproveAdminCertificate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, details }) => approveAdminCertificate(id, details),
    onSuccess: () => invalidateAdminCertificateQueries(queryClient),
  });
}

export function useRejectAdminCertificate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }) => rejectAdminCertificate(id, reason),
    onSuccess: () => invalidateAdminCertificateQueries(queryClient),
  });
}

export function useReopenAdminCertificate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => reopenAdminCertificate(id),
    onSuccess: () => invalidateAdminCertificateQueries(queryClient),
  });
}

export function useRevokeAdminCertificate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }) => revokeAdminCertificate(id, reason),
    onSuccess: () => invalidateAdminCertificateQueries(queryClient),
  });
}

export function usePreviewAdminCertificate() {
  return useMutation({
    mutationFn: (id) => previewAdminCertificate(id),
  });
}

/**
 * POST /admin/certificates/:id/resend — resends the certificate email with PDF attached.
 */
export function useResendCertificateEmail() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (certificateId) => resendCertificateEmail(certificateId),
    onSuccess: () => invalidateAdminCertificateQueries(queryClient),
  });
}
