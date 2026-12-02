import { useQuery } from '@tanstack/react-query';
import { getColleges, getGroupPricing } from '@/services/internshipService';
import { queryKeys } from '@/services/queryKeys';
import {
  DEFAULT_GROUP_DISCOUNT_PERCENT,
  TEAM_MAX_INVITES,
  TEAM_MAX_MEMBERS,
  TEAM_MIN_MEMBERS,
} from '@/shared/constants';

const FALLBACK = Object.freeze({
  groupDiscountPercent: DEFAULT_GROUP_DISCOUNT_PERCENT,
  minTeamSize: TEAM_MIN_MEMBERS,
  maxTeamSize: TEAM_MAX_MEMBERS,
  maxInvites: TEAM_MAX_INVITES,
});

/** Live admin-configured group registration discount & team size bounds. */
export function useGroupPricing() {
  const query = useQuery({
    queryKey: queryKeys.catalog.groupPricing,
    queryFn: getGroupPricing,
    staleTime: 5 * 60_000,
    retry: 1,
  });

  return {
    ...query,
    groupDiscountPercent:
      query.data?.groupDiscountPercent !== undefined
        ? Number(query.data.groupDiscountPercent)
        : FALLBACK.groupDiscountPercent,
    minTeamSize: Number(query.data?.minTeamSize) || FALLBACK.minTeamSize,
    maxTeamSize: Number(query.data?.maxTeamSize) || FALLBACK.maxTeamSize,
    maxInvites: Number(query.data?.maxInvites) || FALLBACK.maxInvites,
  };
}

/** Standardized college list for autocomplete (distinct TPO, team & profile colleges). */
export function useColleges(search = '') {
  const trimmed = String(search || '').trim();
  return useQuery({
    queryKey: queryKeys.catalog.colleges(trimmed),
    queryFn: () => getColleges(trimmed),
    select: (res) => (Array.isArray(res?.items) ? res.items : []),
    staleTime: 5 * 60_000,
    retry: 1,
  });
}

/** Client-side Option A preview matching backend calculateGroupPricing exactly (display only). */
export function computeGroupPricePreview({
  unitBasePrice = 0,
  planDiscountPercent = 0,
  groupDiscountPercent = DEFAULT_GROUP_DISCOUNT_PERCENT,
  seatCount = TEAM_MIN_MEMBERS,
}) {
  const base = Math.max(0, Math.round(Number(unitBasePrice) || 0));
  const seats = Math.max(1, Math.round(Number(seatCount) || 1));
  const planDisc = Math.max(0, Math.min(90, Number(planDiscountPercent) || 0));
  const groupDisc = Math.max(0, Math.min(90, Number(groupDiscountPercent) || 0));

  const unitIndividualPrice = Math.round(base * (1 - planDisc / 100));
  const totalBasePrice = base * seats;
  const groupSubtotal = unitIndividualPrice * seats;
  const payableAmount = Math.round(groupSubtotal * (1 - groupDisc / 100));
  const groupSavings = Math.max(0, groupSubtotal - payableAmount);
  const totalSavings = Math.max(0, totalBasePrice - payableAmount);
  const effectivePerMember = Math.round(payableAmount / seats);

  return {
    seatCount: seats,
    unitBasePrice: base,
    planDiscountPercent: planDisc,
    unitIndividualPrice,
    totalBasePrice,
    groupSubtotal,
    groupDiscountPercent: groupDisc,
    groupSavings,
    totalSavings,
    payableAmount,
    effectivePerMember,
  };
}
