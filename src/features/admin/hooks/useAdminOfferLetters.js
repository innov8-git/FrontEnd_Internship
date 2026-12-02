import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getAdminOfferLetters, sendOfferLetter } from '@/services/adminService';
import { queryKeys } from '@/services/queryKeys';

/** DataTable fetcher for /admin/offer-letters: params = { page, limit, search, sort, status }. */
export const fetchAdminOfferLetters = (params) => getAdminOfferLetters(params);

/**
 * POST /admin/offer-letters/:enrollmentId/send — sends the auto-filled offer letter email.
 * mutate(enrollmentId) resolves to { message, offerLetter }.
 */
export function useSendOfferLetter() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (enrollmentId) => sendOfferLetter(enrollmentId),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.offerLetters }),
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.stats }),
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.audit }),
        queryClient.invalidateQueries({ queryKey: queryKeys.enrollments.all }),
      ]),
  });
}
