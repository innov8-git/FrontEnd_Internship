import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Card, CardBody, CardHeader, Input, Skeleton, toast } from '@/shared/components/ui';
import { Save, Tag } from '@/shared/icons';
import {
  getGroupDiscountSetting,
  updateGroupDiscountSetting,
} from '@/services/adminCatalogService';
import { queryKeys } from '@/services/queryKeys';
import { DEFAULT_GROUP_DISCOUNT_PERCENT, TEAM_MAX_MEMBERS, TEAM_MIN_MEMBERS } from '@/shared/constants';
import { getErrorMessage } from '@/shared/utils/errors';

/**
 * Admin card on /admin/plans to view & edit the platform-wide Group Registration Discount (0–90%).
 * Applied as an extra discount on top of plan prices for groups of 2–5 students from the same college.
 */
export function GroupDiscountCard() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: queryKeys.admin.groupDiscount,
    queryFn: getGroupDiscountSetting,
    staleTime: 60_000,
  });

  const savedPercent =
    query.data?.groupDiscountPercent !== undefined
      ? Number(query.data.groupDiscountPercent)
      : DEFAULT_GROUP_DISCOUNT_PERCENT;

  const [value, setValue] = useState(String(savedPercent));
  const [error, setError] = useState(null);

  useEffect(() => {
    if (query.data?.groupDiscountPercent !== undefined) {
      setValue(String(query.data.groupDiscountPercent));
    }
  }, [query.data?.groupDiscountPercent]);

  const mutation = useMutation({
    mutationFn: (percent) => updateGroupDiscountSetting(percent),
    onSuccess: (res) => {
      queryClient.setQueryData(queryKeys.admin.groupDiscount, res);
      queryClient.invalidateQueries({ queryKey: queryKeys.catalog.groupPricing });
      queryClient.invalidateQueries({ queryKey: queryKeys.teams.all });
      toast.success('Group discount updated', {
        description: `New group quotes now receive an extra ${res.groupDiscountPercent}% discount.`,
      });
    },
    onError: (err) => {
      const msg = getErrorMessage(err, "Couldn't update the group discount.");
      setError(msg);
      toast.error("Couldn't update group discount", { description: msg });
    },
  });

  const parsed = Number(value);
  const isDirty = Number.isFinite(parsed) && parsed !== savedPercent;

  const handleSubmit = (event) => {
    event.preventDefault();
    if (value.trim() === '' || !Number.isFinite(parsed) || parsed < 0 || parsed > 90) {
      setError('Enter a discount between 0% and 90%.');
      return;
    }
    setError(null);
    mutation.mutate(parsed);
  };

  return (
    <Card padding="none">
      <CardHeader
        icon={Tag}
        title="Group registration discount"
        description={`Extra overall discount applied on top of plan prices when ${TEAM_MIN_MEMBERS}–${TEAM_MAX_MEMBERS} classmates from the same college enroll as a group (single consolidated payment by Team Lead).`}
      />
      <CardBody>
        {query.isLoading ? (
          <Skeleton className="h-12 w-full max-w-md" />
        ) : (
          <form
            noValidate
            onSubmit={handleSubmit}
            className="flex flex-col gap-4 sm:flex-row sm:items-end"
          >
            <div className="w-full sm:max-w-xs">
              <Input
                label="Overall group discount (%)"
                type="number"
                min={0}
                max={90}
                step="0.5"
                value={value}
                onChange={(e) => {
                  setValue(e.target.value);
                  if (error) setError(null);
                }}
                hint="Default is 10%. Changes apply to new group quotes only."
                error={error}
                disabled={mutation.isPending}
              />
            </div>
            <div className="flex items-center gap-3 sm:pb-6">
              <Button
                type="submit"
                leftIcon={Save}
                loading={mutation.isPending}
                disabled={!isDirty}
              >
                Save discount
              </Button>
              <span className="text-xs text-slate-500">
                Active: <strong className="text-emerald-700">{savedPercent}% extra off</strong>
              </span>
            </div>
          </form>
        )}
      </CardBody>
    </Card>
  );
}

export default GroupDiscountCard;
