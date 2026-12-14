import { cn } from '@/shared/utils/cn';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function ordinalSuffix(day) {
  const n = Number(day);
  if (n % 100 >= 11 && n % 100 <= 13) return 'th';
  switch (n % 10) {
    case 1: return 'st';
    case 2: return 'nd';
    case 3: return 'rd';
    default: return 'th';
  }
}

function OrdinalDate({ value }) {
  const [y, m, d] = String(value || '').split('-').map(Number);
  if (!y || !m || !d || !MONTHS[m - 1]) return null;
  return (
    <>
      {d}
      <sup className="text-[0.65em] font-normal">{ordinalSuffix(d)}</sup> {MONTHS[m - 1]} {y}
    </>
  );
}

function pronounFor(salutation) {
  if (salutation === 'Mr.') return 'he';
  if (salutation === 'Ms.') return 'she';
  return 'they';
}

function departmentLabel(department) {
  const value = String(department || '').trim();
  if (!value) return 'Development Department';
  return /department$/i.test(value) ? value : `${value} Department`;
}

function GoldSeal() {
  // 26-scallop gold seal matching the PDF generator
  const cx = 60;
  const cy = 60;
  const R = 48;
  const bumps = 26;
  const points = 180;
  const pathParts = [];
  for (let i = 0; i <= points; i += 1) {
    const a = (i / points) * Math.PI * 2;
    const r = R + 2.8 * Math.cos(bumps * a);
    const x = (cx + r * Math.cos(a)).toFixed(2);
    const y = (cy + r * Math.sin(a)).toFixed(2);
    pathParts.push(`${i === 0 ? 'M' : 'L'}${x},${y}`);
  }
  pathParts.push('Z');

  return (
    <svg viewBox="0 0 120 120" className="mx-auto h-16 w-16 sm:h-20 sm:w-20" aria-hidden="true">
      <defs>
        <linearGradient id="certSealRim" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F6D77A" />
          <stop offset="45%" stopColor="#C9962E" />
          <stop offset="70%" stopColor="#F1CF6B" />
          <stop offset="100%" stopColor="#A87316" />
        </linearGradient>
        <linearGradient id="certSealRing" x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#B07A1C" />
          <stop offset="50%" stopColor="#F3D27A" />
          <stop offset="100%" stopColor="#9C6A12" />
        </linearGradient>
        <radialGradient id="certSealDisc" cx="42%" cy="38%" r="60%">
          <stop offset="0%" stopColor="#FBEAB0" />
          <stop offset="55%" stopColor="#DDAF4A" />
          <stop offset="100%" stopColor="#B9861F" />
        </radialGradient>
      </defs>
      <path d={pathParts.join(' ')} fill="url(#certSealRim)" />
      <circle cx={cx} cy={cy} r={R * 0.82} fill="url(#certSealRing)" />
      <circle cx={cx} cy={cy} r={R * 0.72} fill="url(#certSealDisc)" />
      <circle cx={cx} cy={cy} r={R * 0.6} fill="none" stroke="#8A5C0F" strokeWidth="1" strokeOpacity="0.55" />
    </svg>
  );
}

/**
 * Portrait A4 certificate sheet matching the backend PDF layout.
 * Used both for the live preview in the admin review modal and on the student /certificate page.
 */
export function CertificateSheet({
  details = {},
  signatory = { name: 'Mr. Dhananjay Pisal', title: 'Director' },
  certificateNo = null,
  verifyUrl = '',
  preview = false,
  className,
}) {
  const fullName = [details.salutation, details.studentName].filter(Boolean).join(' ') || 'Student Name';
  const company = details.companyName || 'Inlarge Software';
  const designation = details.designation || 'Trainee Software Developer';
  const dept = departmentLabel(details.department);
  const pronoun = pronounFor(details.salutation);

  return (
    <div
      className={cn(
        'relative mx-auto aspect-[210/297] w-full max-w-[540px] overflow-hidden bg-white text-[#1F2937] shadow-elevated ring-1 ring-slate-200 select-none',
        className,
      )}
    >
      {/* Decorative vector background matching the PDF */}
      <svg
        viewBox="0 0 595 842"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        {/* Top soft waves */}
        <path d="M120,0 C260,70 420,5 595,60 L595,0 Z" fill="#E9EDF8" fillOpacity="0.9" />
        <path d="M250,0 C360,40 470,10 595,120 L595,0 Z" fill="#DCE3F5" fillOpacity="0.55" />
        {/* Bottom soft waves */}
        <path d="M0,790 C140,760 300,830 440,800 C500,788 550,800 595,770 L595,842 L0,842 Z" fill="#E9EDF8" fillOpacity="0.85" />
        <path d="M0,818 C160,800 320,850 595,815 L595,842 L0,842 Z" fill="#DCE3F5" fillOpacity="0.6" />
        {/* Side crescents */}
        <path d="M0,130 C70,300 55,560 0,770 Z" fill="#F2F4FA" fillOpacity="0.7" />
        <path d="M595,240 C550,420 555,600 595,700 Z" fill="#F2F4FA" fillOpacity="0.55" />
        {/* Top-left blue sweep */}
        <path d="M0,0 L165,0 C95,25 35,80 0,165 Z" fill="#3D63E6" />
        <path d="M0,210 C35,105 120,25 245,0 L195,0 C100,22 30,90 0,175 Z" fill="#FFFFFF" />
        <path d="M0,210 C35,105 120,25 245,0" fill="none" stroke="#D3D9E8" strokeWidth="1.2" strokeOpacity="0.65" />
        {/* Bottom-right blue sweep */}
        <path d="M595,700 C575,770 535,815 475,842 L595,842 Z" fill="#3D63E6" />
        <path d="M595,625 C565,735 490,810 410,842 L460,842 C520,812 570,755 595,680 Z" fill="#FFFFFF" />
        <path d="M595,625 C565,735 490,810 410,842" fill="none" stroke="#D3D9E8" strokeWidth="1.2" strokeOpacity="0.65" />
      </svg>

      {preview ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          <span className="-rotate-35 text-5xl font-extrabold tracking-[0.25em] text-[#0B2A55]/[0.06] sm:text-7xl">
            PREVIEW
          </span>
        </div>
      ) : null}

      {/* Foreground content positioned proportionally to A4 */}
      <div className="relative flex h-full flex-col items-center px-[11%] pb-[4%] pt-[8.5%] text-center">
        <GoldSeal />

        <h2 className="mt-[9%] text-[clamp(0.9rem,3vw,1.35rem)] font-bold tracking-[0.04em] text-[#0B2A55]">
          TO WHOMSOEVER IT MAY CONCERN
        </h2>

        <p className="mt-[6.5%] text-[clamp(0.65rem,1.6vw,0.8rem)] text-slate-700">
          This certificate is proudly presented to
        </p>

        <p className="mt-[4%] break-words font-serif text-[clamp(1.2rem,4vw,2rem)] font-semibold leading-tight text-[#3352C9]">
          {fullName}
        </p>

        <div className="mt-[6%] space-y-[2.5%] text-[clamp(0.62rem,1.55vw,0.82rem)] leading-[1.7] text-[#1F2937]">
          <p>
            This is to certify that {pronoun} was employed with {company} as a {designation} in the{' '}
            {dept}
            {details.startDate && details.endDate ? (
              <>
                {' '}
                from <OrdinalDate value={details.startDate} /> to{' '}
                <OrdinalDate value={details.endDate} />
              </>
            ) : null}
            .
          </p>
          <p>
            During this period, the employee performed the assigned responsibilities and completed
            the work with dedication and sincerity. We appreciate their contribution to the
            organization and wish them all the best for their future career.
          </p>
        </div>

        <div className="mt-auto pt-[8%]">
          <p className="text-[clamp(0.68rem,1.6vw,0.85rem)] font-bold text-[#0B2A55]">
            {signatory?.name || 'Mr. Dhananjay Pisal'}
          </p>
          <p className="mt-8 text-[clamp(0.62rem,1.5vw,0.78rem)] text-slate-700 sm:mt-10">
            {signatory?.title || 'Director'}
          </p>
          {certificateNo ? (
            <p className="mt-2 break-all text-[9px] text-slate-400">
              Certificate No: {certificateNo}
              {verifyUrl ? ` · Verify at ${verifyUrl}` : ''}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default CertificateSheet;
