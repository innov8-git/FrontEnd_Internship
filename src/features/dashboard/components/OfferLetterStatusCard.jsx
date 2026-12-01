import { MailCheck, Clock } from '@/shared/icons';
import { formatDate } from '@/shared/utils/helpers';

/**
 * Shows the offer letter status on the student dashboard.
 * - PENDING: amber "In Preparation" badge
 * - SENT: green "Dispatched" badge with date
 */
export function OfferLetterStatusCard({ offerLetter }) {
  if (!offerLetter) return null;

  const isSent = offerLetter.status === 'SENT';

  return (
    <div
      className={`flex items-start gap-3 rounded-xl border p-4 ${
        isSent
          ? 'border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/40'
          : 'border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40'
      }`}
    >
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
          isSent
            ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900 dark:text-emerald-400'
            : 'bg-amber-100 text-amber-600 dark:bg-amber-900 dark:text-amber-400'
        }`}
      >
        {isSent ? (
          <MailCheck className="h-5 w-5" aria-hidden="true" />
        ) : (
          <Clock className="h-5 w-5" aria-hidden="true" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p
          className={`text-sm font-semibold ${
            isSent
              ? 'text-emerald-800 dark:text-emerald-300'
              : 'text-amber-800 dark:text-amber-300'
          }`}
        >
          {isSent ? 'Offer Letter: Dispatched' : 'Offer Letter: In Preparation'}
        </p>
        <p
          className={`mt-0.5 text-xs ${
            isSent
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-amber-600 dark:text-amber-400'
          }`}
        >
          {isSent
            ? `Sent to your email on ${formatDate(offerLetter.sentAt)}`
            : 'Your offer letter will arrive via email within 1–2 business days.'}
        </p>
      </div>
    </div>
  );
}

export default OfferLetterStatusCard;
