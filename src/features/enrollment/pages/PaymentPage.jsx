import { useNavigate, useParams } from 'react-router-dom';
import { useEnrollment } from '@/features/applications/hooks/useApplications';
import { Button, EmptyState, PageLoader } from '@/shared/components/ui';
import { ROUTES } from '@/shared/constants';
import { LayoutDashboard, Receipt } from '@/shared/icons';
import { useDocumentTitle } from '@/shared/hooks';
import { InternshipDetailsModal } from '@/features/internships/components/InternshipDetailsModal';

/**
 * Review & Payment page for /payment/:enrollmentId.
 * Reuses the official InternshipDetailsModal at Step 3 (Review & Payment)
 * ensuring exact visual and transactional consistency across all entry points.
 */
export function PaymentPage() {
  useDocumentTitle('Review and pay');
  const { enrollmentId } = useParams();
  const navigate = useNavigate();
  const enrollmentQuery = useEnrollment(enrollmentId, { staleTime: 0 });
  const enrollment = enrollmentQuery.data ?? null;

  if (enrollmentQuery.isLoading) {
    return <PageLoader label="Loading your payment details…" />;
  }

  if (enrollmentQuery.isError || !enrollment) {
    return (
      <div className="py-12">
        <EmptyState
          icon={Receipt}
          title="We couldn't find this enrollment"
          description="The link may be incomplete, or the enrollment belongs to another account."
          action={
            <Button onClick={() => navigate(ROUTES.DASHBOARD)} leftIcon={LayoutDashboard}>
              Go to dashboard
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <InternshipDetailsModal
      open={true}
      onClose={() => navigate(ROUTES.DASHBOARD)}
      enrollment={enrollment}
      initialStep={3}
    />
  );
}

export default PaymentPage;
