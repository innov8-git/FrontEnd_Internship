import { useId } from 'react';
import { Link } from 'react-router-dom';
import { Button, Skeleton } from '@/shared/components/ui';
import { ArrowRight, CheckCircle2, CreditCard, Hourglass, Mail } from '@/shared/icons';
import { DEFAULT_GROUP_DISCOUNT_PERCENT, MEMBER_STATUS, paths } from '@/shared/constants';
import { cn } from '@/shared/utils/cn';
import {
  getTeamTargetSize,
  isTeamPaid,
  planDesignationId,
} from '../utils/teamUtils';

const TONES = {
  brand: 'bg-brand-50 text-brand-600',
  success: 'bg-emerald-50 text-emerald-600',
  warning: 'bg-amber-50 text-amber-600',
};

/**
 * Pay-First next step:
 * - Invited (not yet joined): accept invite & verify same college.
 * - Team Leader (unpaid): immediately complete consolidated team payment (with group discount) — no need to wait for teammates to accept!
 * - Non-leader joined (unpaid): wait for Team Leader to complete the consolidated payment (teammate pays ₹0).
 */
function getStep(team, me, readiness) {
  const plan = team.plan;
  const designationId = planDesignationId(plan);
  const planId = team.planId ?? plan?._id;
  const targetSize = getTeamTargetSize(team);
  const discount =
    readiness?.groupDiscountPercent ?? team.groupDiscountPercent ?? DEFAULT_GROUP_DISCOUNT_PERCENT;
  const paid = isTeamPaid(team, readiness);

  if (me.status === MEMBER_STATUS.INVITED || !me.joined) {
    return {
      tone: 'warning',
      icon: Mail,
      title: 'Accept your invitation',
      description: `Open the invite link we emailed to ${me.email} to join ${team.name} and verify your college.`,
    };
  }

  if (!paid) {
    if (me.isLeader) {
      return {
        tone: 'brand',
        icon: CreditCard,
        title:
          discount > 0
            ? `Complete consolidated team payment (Extra ${discount}% OFF)`
            : 'Complete consolidated team payment',
        description: `Pay once upfront for all ${targetSize} seats. Your team activates immediately and teammates can join anytime to unlock their parallel task slots.`,
        action:
          designationId && planId
            ? {
                label: `Pay for ${targetSize} members`,
                to: paths.enroll({ designationId, planId, teamId: team._id }),
              }
            : null,
      };
    }

    const leaderName = team.leader?.name || 'your team leader';
    return {
      tone: 'success',
      icon: Hourglass,
      title: "You're on the team — waiting for Team Leader payment",
      description: `You don't need to pay separately. ${leaderName} will complete one consolidated payment for all ${targetSize} seats, and your tasks will unlock automatically.`,
    };
  }

  return {
    tone: 'success',
    icon: CheckCircle2,
    title: 'Your team is active',
    description: 'Head to the shared task board to start working in parallel with your teammates.',
  };
}

/** "Your next step" for the signed-in member of a team before activation (SN11). */
export function NextStepCard({ team, me, readiness = null, isLoading = false, className }) {
  const headingId = useId();

  if (isLoading) {
    return (
      <div
        className={cn('rounded-xl border border-slate-200 bg-white p-5 shadow-card', className)}
        aria-hidden="true"
      >
        <div className="flex items-start gap-4">
          <Skeleton className="h-11 w-11" rounded="full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-5 w-64 max-w-full" />
            <Skeleton className="h-4 w-80 max-w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (!team || !me) return null;

  const step = getStep(team, me, readiness);
  const Icon = step.icon;

  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        'rounded-xl border border-slate-200 bg-white p-5 shadow-card sm:p-6',
        step.tone === 'success' && 'border-emerald-200',
        step.tone === 'brand' && 'border-brand-200 bg-gradient-to-r from-brand-50/50 via-white to-emerald-50/40',
        className,
      )}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <span
            className={cn(
              'flex h-11 w-11 shrink-0 items-center justify-center rounded-full',
              TONES[step.tone] ?? TONES.brand,
            )}
            aria-hidden="true"
          >
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="eyebrow">Your next step</p>
            <h2 id={headingId} className="mt-1 text-base font-semibold text-slate-900">
              {step.title}
            </h2>
            <p className="mt-1 text-sm text-slate-600">{step.description}</p>
          </div>
        </div>
        {step.action ? (
          <Button
            as={Link}
            to={step.action.to}
            rightIcon={ArrowRight}
            className="w-full shrink-0 sm:w-auto"
          >
            {step.action.label}
          </Button>
        ) : null}
      </div>
    </section>
  );
}

export default NextStepCard;
