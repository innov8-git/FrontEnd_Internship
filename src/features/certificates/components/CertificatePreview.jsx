import { paths } from '@/shared/constants';
import { cn } from '@/shared/utils/cn';
import { absoluteUrl } from '@/shared/utils/helpers';
import { CertificateSheet } from './CertificateSheet';

/**
 * HTML rendering of the issued certificate: portrait A4 sheet matching the approved PDF.
 * Shown only once approved & issued by an admin.
 */
export function CertificatePreview({ certificate, className }) {
  if (!certificate) return null;

  const number = certificate.certificateNo;
  const verifyUrl = number ? absoluteUrl(paths.verifyCertificate(number)) : '';
  const details = {
    salutation: certificate.details?.salutation ?? '',
    studentName: certificate.details?.studentName || certificate.studentName || 'Student Name',
    companyName: certificate.details?.companyName || 'Inlarge Software',
    designation:
      certificate.details?.designation || certificate.designation?.name || 'Trainee Software Developer',
    department: certificate.details?.department || certificate.domain?.name || 'Development',
    startDate: certificate.details?.startDate || '',
    endDate: certificate.details?.endDate || '',
  };

  return (
    <figure
      className={cn(
        'overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card',
        className,
      )}
    >
      <figcaption className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-slate-100 px-5 py-3">
        <span className="text-sm font-semibold text-slate-900">Certificate preview</span>
        <span className="text-xs text-slate-500">Your downloaded PDF matches this design.</span>
      </figcaption>

      <div className="bg-slate-100/70 p-4 sm:p-6 lg:p-8">
        <CertificateSheet
          details={details}
          signatory={certificate.signatory}
          certificateNo={number}
          verifyUrl={verifyUrl}
        />
      </div>
    </figure>
  );
}

export default CertificatePreview;
