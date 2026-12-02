import { useCallback, useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  ErrorState,
  Input,
  Skeleton,
  StatusBanner,
  toast,
} from '@/shared/components/ui';
import { Building2, Pencil, Users } from '@/shared/icons';
import {
  DEFAULT_GROUP_DISCOUNT_PERCENT,
  ROUTES,
  TEAM_MAX_MEMBERS,
  TEAM_MIN_MEMBERS,
} from '@/shared/constants';
import { useAuth } from '@/shared/hooks';
import { cn } from '@/shared/utils/cn';
import { getErrorMessage, getFieldErrors } from '@/shared/utils/errors';
import { useColleges } from '../hooks/useGroupPricing';
import { useCreateTeam } from '../hooks/useTeamMutations';
import { usePlanById } from '../hooks/useTeamPlans';
import {
  COLLEGE_MAX_LENGTH,
  TEAM_NAME_MAX_LENGTH,
  teamFormSchema,
} from '../schemas/teamValidation';
import { planDesignationId } from '../utils/teamUtils';
import { EmailChipsInput } from './EmailChipsInput';
import { PlanPicker } from './PlanPicker';
import { TeamPlanSummary } from './TeamPlanSummary';
import { TeamPricingNotice } from './TeamPricingNotice';

const TEAM_SIZE_OPTIONS = Array.from(
  { length: TEAM_MAX_MEMBERS - TEAM_MIN_MEMBERS + 1 },
  (_, idx) => TEAM_MIN_MEMBERS + idx,
);

/**
 * Create-team form (SN10):
 * - Team name (3–60)
 * - Team size (2–5 including Team Leader)
 * - College / University (pre-filled from profile, autocomplete; all members must match)
 * - Plan (fixed from ?planId or picked from published plans) + live group savings calculator
 * - Optional invite emails (up to targetSize - 1; personal emails allowed)
 */
export function TeamForm({
  initialPlanId = '',
  initialDesignationId = '',
  groupDiscountPercent = DEFAULT_GROUP_DISCOUNT_PERCENT,
  onCreated,
}) {
  const { user } = useAuth();
  const createTeam = useCreateTeam();
  const planQuery = usePlanById(initialPlanId, initialDesignationId);
  const collegesQuery = useColleges();
  const collegeListId = useId();
  const [planMode, setPlanMode] = useState(initialPlanId ? 'fixed' : 'pick');
  const [pickerDesignationId, setPickerDesignationId] = useState(initialDesignationId);
  const [pickedPlan, setPickedPlan] = useState(null);
  const [emailDraft, setEmailDraft] = useState('');

  const profileCollege = (user?.college || '').trim();

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    setFocus,
    watch,
    formState: { errors, isSubmitting, isSubmitted },
  } = useForm({
    resolver: zodResolver(teamFormSchema),
    mode: 'onTouched',
    defaultValues: {
      name: '',
      planId: initialPlanId,
      targetSize: TEAM_MIN_MEMBERS,
      college: profileCollege,
      emails: [],
    },
  });

  const targetSize = Number(watch('targetSize')) || TEAM_MIN_MEMBERS;
  const maxInvitesForSize = Math.max(1, targetSize - 1);
  const activePlan = planMode === 'fixed' ? planQuery.data : pickedPlan;

  const busy = isSubmitting || createTeam.isPending;
  const linkedPlanMissing = Boolean(initialPlanId) && planQuery.isSuccess && !planQuery.data;

  // Keep college synced if user profile loads asynchronously
  useEffect(() => {
    if (profileCollege) {
      setValue('college', profileCollege, { shouldDirty: false });
    }
  }, [profileCollege, setValue]);

  // A plan link that no longer resolves (unpublished, wrong id) falls back to the picker.
  useEffect(() => {
    if (linkedPlanMissing && planMode === 'fixed') {
      setPlanMode('pick');
      setValue('planId', '');
    }
  }, [linkedPlanMissing, planMode, setValue]);

  const switchToPicker = () => {
    setPickerDesignationId(planDesignationId(planQuery.data) ?? initialDesignationId);
    setPlanMode('pick');
    setPickedPlan(null);
    setValue('planId', '', { shouldDirty: true });
  };

  const handlePlanPicked = useCallback(
    (plan) => {
      setPickedPlan(plan ?? null);
      setValue('planId', plan?._id ?? '', { shouldDirty: true, shouldValidate: isSubmitted });
    },
    [setValue, isSubmitted],
  );

  const onSubmit = async (values) => {
    if (emailDraft.trim()) {
      setFocus('emails');
      return;
    }
    try {
      const result = await createTeam.mutateAsync({
        name: values.name,
        planId: values.planId,
        targetSize: values.targetSize,
        college: values.college,
        emails: values.emails,
      });
      if (onCreated) onCreated(result);
    } catch (error) {
      const fieldErrors = getFieldErrors(error);
      const known = ['name', 'planId', 'targetSize', 'college', 'emails'].filter(
        (field) => fieldErrors[field],
      );
      known.forEach((field) => setError(field, { type: 'server', message: fieldErrors[field] }));
      if (known.length === 0) {
        toast.error("Couldn't create the team", { description: getErrorMessage(error) });
      }
    }
  };

  let planSection;
  if (planMode === 'fixed') {
    let planContent;
    if (planQuery.isLoading) {
      planContent = <Skeleton className="h-24 w-full" rounded="lg" />;
    } else if (planQuery.isError) {
      planContent = (
        <div className="space-y-3">
          <ErrorState
            compact
            error={planQuery.error}
            title="Couldn't load the plan"
            onRetry={() => planQuery.refetch()}
          />
          <Button variant="link" onClick={switchToPicker}>
            Choose a plan yourself instead
          </Button>
        </div>
      );
    } else {
      planContent = (
        <TeamPlanSummary
          plan={planQuery.data}
          action={
            <Button
              variant="outline"
              size="sm"
              leftIcon={Pencil}
              onClick={switchToPicker}
              disabled={busy}
              aria-label="Change the internship plan"
            >
              Change
            </Button>
          }
        />
      );
    }
    planSection = (
      <section aria-label="Internship plan" className="space-y-1.5">
        <p className="text-sm font-medium text-slate-700">Internship plan</p>
        {planContent}
        {errors.planId?.message ? (
          <p role="alert" className="text-xs text-rose-600">
            {errors.planId.message}
          </p>
        ) : null}
      </section>
    );
  } else {
    planSection = (
      <div className="space-y-4">
        {linkedPlanMissing ? (
          <StatusBanner variant="warning" title="That plan isn't available any more">
            Choose a designation, domain and duration below.
          </StatusBanner>
        ) : null}
        <PlanPicker
          key={pickerDesignationId || 'none'}
          initialDesignationId={pickerDesignationId}
          onChange={handlePlanPicked}
          error={errors.planId?.message}
          disabled={busy}
        />
      </div>
    );
  }

  return (
    <Card
      as="form"
      padding="none"
      noValidate
      onSubmit={handleSubmit(onSubmit)}
      aria-label="Create a team"
    >
      <CardHeader
        icon={Users}
        title="Team details"
        description={`Pick your group size (${TEAM_MIN_MEMBERS}–${TEAM_MAX_MEMBERS} including you), confirm your college and plan, and optionally invite teammates.`}
      />
      <CardBody className="space-y-6">
        <Input
          label="Team name"
          required
          placeholder="e.g. Byte Builders"
          autoComplete="off"
          maxLength={TEAM_NAME_MAX_LENGTH}
          hint={`3–${TEAM_NAME_MAX_LENGTH} characters. Your teammates and trainer will see it.`}
          error={errors.name?.message}
          {...register('name')}
        />

        {/* Team Size Selector (2–5 including Team Leader) */}
        <Controller
          name="targetSize"
          control={control}
          render={({ field }) => (
            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <label className="text-sm font-medium text-slate-700">
                  Group size (including you) <span className="text-rose-500">*</span>
                </label>
                <span className="text-xs text-slate-500">
                  {field.value} parallel task slots when full
                </span>
              </div>
              <div
                role="radiogroup"
                aria-label="Group size including team leader"
                className="grid grid-cols-2 gap-2.5 sm:grid-cols-4"
              >
                {TEAM_SIZE_OPTIONS.map((size) => {
                  const selected = Number(field.value) === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={busy}
                      onClick={() => field.onChange(size)}
                      className={cn(
                        'flex flex-col items-center justify-center rounded-xl border px-3 py-2.5 text-center transition-all',
                        selected
                          ? 'border-brand-600 bg-brand-50/80 text-brand-900 ring-2 ring-brand-500/20'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50',
                      )}
                    >
                      <span className="text-base font-bold">{size} Members</span>
                      <span className="text-[11px] text-slate-500">
                        You + {size - 1} {size - 1 === 1 ? 'invite' : 'invites'}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-slate-500">
                Your group opens 1 task per joined member at a time (e.g., {field.value} members ={' '}
                {field.value} open tasks simultaneously). You can adjust size before payment.
              </p>
              {errors.targetSize?.message ? (
                <p role="alert" className="text-xs text-rose-600">
                  {errors.targetSize.message}
                </p>
              ) : null}
            </div>
          )}
        />

        {/* Same-College Requirement */}
        <div className="space-y-1">
          <Input
            label="College / University"
            required
            leftIcon={Building2}
            list={collegeListId}
            placeholder="e.g. COEP Technological University, Pune"
            maxLength={COLLEGE_MAX_LENGTH}
            readOnly={Boolean(profileCollege)}
            hint={
              profileCollege
                ? 'Taken from your profile. All invited teammates must belong to this same college.'
                : 'All invited teammates must belong to this same college. We will also save this to your profile.'
            }
            error={errors.college?.message}
            {...register('college')}
          />
          <datalist id={collegeListId}>
            {(collegesQuery.data ?? []).map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </div>

        {planSection}

        <TeamPricingNotice
          plan={activePlan}
          targetSize={targetSize}
          groupDiscountPercent={groupDiscountPercent}
        />

        <Controller
          name="emails"
          control={control}
          render={({ field, fieldState }) => (
            <EmailChipsInput
              ref={field.ref}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              onDraftChange={setEmailDraft}
              label="Invite same-college teammates (optional)"
              hint={`Up to ${maxInvitesForSize} ${maxInvitesForSize === 1 ? 'email' : 'emails'} (personal emails allowed). You can also invite teammates after paying.`}
              ownEmail={user?.email}
              max={maxInvitesForSize}
              error={fieldState.error?.message}
              disabled={busy}
            />
          )}
        />
      </CardBody>
      <CardFooter className="flex-col-reverse items-stretch sm:flex-row sm:items-center">
        <Button as={Link} to={ROUTES.DASHBOARD} variant="ghost">
          Cancel
        </Button>
        <Button type="submit" loading={busy} leftIcon={Users}>
          Create team
        </Button>
      </CardFooter>
    </Card>
  );
}

export default TeamForm;
