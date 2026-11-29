import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Card, CardBody, CardHeader, StatusBanner, toast } from '@/shared/components/ui';
import { TASK_STATUS } from '@/shared/constants';
import { Upload } from '@/shared/icons';
import { applyServerErrors, getErrorMessage } from '@/shared/utils/errors';
import { useSubmitTask } from '../hooks/useSubmitTask';
import {
  descriptionLength,
  getSubmissionChecklist,
  submissionSchema,
} from '../schemas/submissionValidation';
import { isTeamEnrollment } from '../utils/taskActions';
import { DescriptionField } from './DescriptionField';
import { FeedbackBox } from './FeedbackBox';
import { GithubLinkField } from './GithubLinkField';
import { ScreenshotUploader } from './ScreenshotUploader';
import { SubmitBar } from './SubmitBar';

const FORM_FIELDS = ['screenshots', 'description', 'githubUrl', 'frontendGithubUrl', 'backendGithubUrl'];

/** "screenshots[0]" / "screenshots.0" -> "screenshots"; unknown fields go to the form banner. */
function normalizeServerError(error) {
  if (!error || !Array.isArray(error.details)) return error;
  const details = error.details.map((detail) => {
    const base = String(detail?.field ?? '').split(/[.[]/)[0];
    const mapped = base === 'githubUrl' ? 'frontendGithubUrl' : base;
    return { ...detail, field: FORM_FIELDS.includes(mapped) ? mapped : 'root.server' };
  });
  return { ...error, details };
}

function initialValues({ draft, previous, teamRepoUrl, savedFrontendUrl, savedBackendUrl }) {
  if (draft) return draft;
  return {
    screenshots: [],
    description: previous?.description ?? '',
    frontendGithubUrl: savedFrontendUrl || previous?.githubUrl || teamRepoUrl || '',
    backendGithubUrl: savedBackendUrl || '',
  };
}

/**
 * Submission form (GP8): screenshots, description and Frontend/Backend GitHub repo links,
 * validated with zod and again by the server. Auto-fills saved repository links from the
 * student's enrollment profile.
 */
export function SubmissionForm({ content, latestSubmission = null, draftRef, onSubmitted }) {
  const progress = content?.progress ?? {};
  const progressId = progress._id;
  const teamRepoUrl = isTeamEnrollment(content?.enrollment) ? (content?.team?.repoUrl ?? '') : '';
  const savedFrontendUrl = content?.enrollment?.frontendGithubUrl ?? '';
  const savedBackendUrl = content?.enrollment?.backendGithubUrl ?? '';
  const isResubmission =
    progress.status === TASK_STATUS.CHANGES_REQUESTED || Boolean(latestSubmission);
  const showFeedback =
    progress.status === TASK_STATUS.CHANGES_REQUESTED && Boolean(latestSubmission?.review);

  const submitTask = useSubmitTask(progressId);
  const submittedRef = useRef(false);

  // Read the saved draft once, when the form mounts.
  const [draft] = useState(() => draftRef?.current ?? null);
  const {
    control,
    register,
    handleSubmit,
    setError,
    watch,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(submissionSchema),
    mode: 'onTouched',
    defaultValues: initialValues({
      draft,
      previous: latestSubmission,
      teamRepoUrl,
      savedFrontendUrl,
      savedBackendUrl,
    }),
  });

  // Keep the unsent draft (including picked files) when the tab panel unmounts.
  useEffect(
    () => () => {
      if (draftRef && !submittedRef.current) draftRef.current = getValues();
    },
    [draftRef, getValues],
  );

  const values = watch();
  const checklist = getSubmissionChecklist(values);
  const submitting = isSubmitting || submitTask.isPending;

  let fePrefillSource = null;
  if (!draft && savedFrontendUrl) fePrefillSource = 'profile';
  else if (!draft && latestSubmission?.githubUrl) fePrefillSource = 'previous';
  else if (!draft && teamRepoUrl) fePrefillSource = 'team';

  const bePrefillSource = !draft && savedBackendUrl ? 'profile' : null;

  const onSubmit = async (data) => {
    if (submitTask.isPending) return;
    try {
      const submission = await submitTask.mutateAsync({
        ...data,
        githubUrl: data.frontendGithubUrl || data.backendGithubUrl,
      });
      submittedRef.current = true;
      if (draftRef) draftRef.current = null;
      if (submission?.assignedTrainer?.name) {
        toast.success('Submitted for review', {
          description: `${submission.assignedTrainer.name} has been notified. You can follow the review in History.`,
        });
      } else {
        toast.success('Submitted for review', {
          description:
            'Your submission is recorded and an administrator has been notified to route it to a trainer.',
        });
      }
      onSubmitted?.(submission);
    } catch (error) {
      const applied = applyServerErrors(normalizeServerError(error), setError);
      if (!applied) {
        toast.error(getErrorMessage(error, 'Could not submit your work. Please try again.'));
      }
    }
  };

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} aria-busy={submitting || undefined}>
      <Card padding="none">
        <CardHeader
          title={isResubmission ? 'Resubmit your work' : 'Submit your work'}
          description={
            isResubmission
              ? 'Upload fresh screenshots that show your changes, then update the description and link.'
              : 'Add screenshots of your result, describe what you did and link your code on GitHub.'
          }
          icon={Upload}
        />
        <CardBody className="space-y-6">
          {showFeedback ? (
            <FeedbackBox review={latestSubmission.review} title="What your trainer asked for" />
          ) : null}

          {errors.root?.server?.message ? (
            <StatusBanner variant="error" title="We couldn't accept this submission">
              {errors.root.server.message}
            </StatusBanner>
          ) : null}

          <Controller
            name="screenshots"
            control={control}
            render={({ field, fieldState }) => (
              <ScreenshotUploader
                files={field.value ?? []}
                onChange={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
                disabled={submitting}
              />
            )}
          />

          <DescriptionField
            {...register('description')}
            count={descriptionLength(values.description)}
            error={errors.description?.message}
            isResubmission={isResubmission && !draft && Boolean(latestSubmission?.description)}
            readOnly={submitting}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <GithubLinkField
              {...register('frontendGithubUrl')}
              label="Frontend GitHub Repo URL"
              placeholder="https://github.com/your-name/project-frontend"
              error={errors.frontendGithubUrl?.message}
              prefillSource={fePrefillSource}
              readOnly={submitting}
            />
            <GithubLinkField
              {...register('backendGithubUrl')}
              label="Backend GitHub Repo URL"
              placeholder="https://github.com/your-name/project-backend"
              error={errors.backendGithubUrl?.message}
              prefillSource={bePrefillSource}
              readOnly={submitting}
            />
          </div>
        </CardBody>
        <SubmitBar
          checklist={checklist}
          submitting={submitting}
          uploadProgress={submitTask.uploadProgress}
          label={isResubmission ? 'Resubmit for review' : 'Submit for review'}
        />
      </Card>
    </form>
  );
}

export default SubmissionForm;
