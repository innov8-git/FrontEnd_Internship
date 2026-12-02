import { Badge, Card, CardBody } from '@/shared/components/ui';
import { Sparkles, Tag, Users } from '@/shared/icons';
import { DEFAULT_GROUP_DISCOUNT_PERCENT, TEAM_MAX_MEMBERS, TEAM_MIN_MEMBERS } from '@/shared/constants';
import { cn } from '@/shared/utils/cn';
import { formatMoney } from '@/shared/utils/helpers';
import { computeGroupPricePreview } from '../hooks/useGroupPricing';

/**
 * Promotional & live savings banner for Group Registrations:
 * - Highlights extra groupDiscountPercent OFF (editable by Admin, default 10%)
 * - Single consolidated payment upfront by the Team Leader
 * - Same-college classmate requirement
 */
export function TeamPricingNotice({
  plan = null,
  targetSize = TEAM_MIN_MEMBERS,
  groupDiscountPercent = DEFAULT_GROUP_DISCOUNT_PERCENT,
  className,
}) {
  const discount = Number(groupDiscountPercent) || 0;
  const preview =
    plan && Number(plan.basePrice) > 0
      ? computeGroupPricePreview({
          unitBasePrice: plan.basePrice,
          planDiscountPercent: plan.discountPercent || 0,
          groupDiscountPercent: discount,
          seatCount: targetSize,
        })
      : null;

  return (
    <Card
      padding="none"
      className={cn(
        'border-emerald-200/90 bg-gradient-to-br from-emerald-50/80 via-white to-brand-50/40',
        className,
      )}
    >
      <CardBody className="space-y-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
            <Sparkles className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            <span>
              {discount > 0
                ? `Save an extra ${discount}% when you register as a group!`
                : 'Group registration benefits'}
            </span>
          </div>
          {discount > 0 ? (
            <Badge variant="success" icon={Tag}>
              Extra {discount}% OFF
            </Badge>
          ) : null}
        </div>

        <p className="text-xs leading-relaxed text-slate-600">
          Form a team of {TEAM_MIN_MEMBERS}–{TEAM_MAX_MEMBERS} students from the{' '}
          <strong className="text-slate-800">same college</strong>. Only the{' '}
          <strong className="text-slate-800">Team Leader</strong> makes one consolidated payment upfront
          for all seats — teammates join with their email and start immediately with zero extra payment.
        </p>

        {preview ? (
          <div className="rounded-xl border border-emerald-200/80 bg-white/90 p-3.5 text-xs">
            <div className="flex items-center justify-between text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
                {preview.seatCount} members × {formatMoney(preview.unitIndividualPrice, plan.currency)}
              </span>
              <span className="font-medium text-slate-800">
                {formatMoney(preview.groupSubtotal, plan.currency)}
              </span>
            </div>
            {discount > 0 ? (
              <div className="mt-1.5 flex items-center justify-between font-medium text-emerald-700">
                <span>Group discount (−{discount}%)</span>
                <span>−{formatMoney(preview.groupSavings, plan.currency)}</span>
              </div>
            ) : null}
            <div className="mt-2.5 flex items-baseline justify-between border-t border-dashed border-slate-200 pt-2">
              <div>
                <p className="font-semibold text-slate-900">Total paid by Team Leader</p>
                <p className="text-[11px] text-slate-500">
                  Only {formatMoney(preview.effectivePerMember, plan.currency)} per member
                </p>
              </div>
              <p className="text-base font-bold text-emerald-700">
                {formatMoney(preview.payableAmount, plan.currency)}
              </p>
            </div>
          </div>
        ) : null}
      </CardBody>
    </Card>
  );
}

export default TeamPricingNotice;
