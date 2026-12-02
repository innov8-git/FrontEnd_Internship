import { Card, CardBody, CardHeader } from '@/shared/components/ui';
import { Lightbulb } from '@/shared/icons';
import {
  DEFAULT_GROUP_DISCOUNT_PERCENT,
  INVITE_EXPIRY_DAYS,
  TEAM_MAX_MEMBERS,
  TEAM_MIN_MEMBERS,
} from '@/shared/constants';
import { cn } from '@/shared/utils/cn';

/** Side panel on the create-team page explaining the Pay-First + Group Discount + Parallel Tasks flow. */
export function HowTeamsWork({
  groupDiscountPercent = DEFAULT_GROUP_DISCOUNT_PERCENT,
  className,
}) {
  const discount = Number(groupDiscountPercent) || 0;
  const steps = [
    {
      title: 'Create your group & pick team size',
      text: `Choose ${TEAM_MIN_MEMBERS}–${TEAM_MAX_MEMBERS} members (including you) from the same college, pick the internship plan, and optionally invite teammates now or later.`,
    },
    {
      title: 'Team Leader pays once with group discount',
      text:
        discount > 0
          ? `Only the Team Leader makes a single consolidated payment upfront and saves an extra ${discount}% off individual plan prices. Teammates pay ₹0.`
          : 'Only the Team Leader makes a single consolidated payment upfront for all seats. Teammates pay ₹0.',
    },
    {
      title: 'Classmates join & unlock parallel tasks',
      text: `Invites stay valid for ${INVITE_EXPIRY_DAYS} days (you can replace unfilled seats anytime). Each classmate who joins unlocks another open task slot so everyone works in parallel — 1 active task per member.`,
    },
  ];

  return (
    <Card padding="none" className={cn('bg-white', className)}>
      <CardHeader icon={Lightbulb} title="How group projects work" />
      <CardBody>
        <ol className="space-y-4">
          {steps.map((step, index) => (
            <li key={step.title} className="flex gap-3">
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-semibold text-white"
                aria-hidden="true"
              >
                {index + 1}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900">{step.title}</p>
                <p className="mt-0.5 text-sm text-slate-600">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </CardBody>
    </Card>
  );
}

export default HowTeamsWork;
