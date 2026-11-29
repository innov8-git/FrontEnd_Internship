import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  ErrorState,
  Input,
  SkeletonCard,
  toast,
} from '@/shared/components/ui';
import { useEnrollments } from '@/features/applications/hooks/useApplications';
import { useMyTeams } from '@/features/teams/hooks/useMyTeams';
import { TeamRepoCard } from '@/features/github/components/TeamRepoCard';
import { updateEnrollmentRepositories } from '@/services/applicationService';
import { queryKeys } from '@/services/queryKeys';
import { ENROLLMENT_TYPE, TEAM_STATUS } from '@/shared/constants';
import { GithubIcon } from '@/shared/icons';
import { cn } from '@/shared/utils/cn';

function ProjectReposCard({ enrollment }) {
  const queryClient = useQueryClient();
  const initialFe =
    enrollment?.frontendGithubUrl || enrollment?.priceSnapshot?.frontendGithubUrl || '';
  const initialBe =
    enrollment?.backendGithubUrl || enrollment?.priceSnapshot?.backendGithubUrl || '';

  const [frontendUrl, setFrontendUrl] = useState(initialFe);
  const [backendUrl, setBackendUrl] = useState(initialBe);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setFrontendUrl(initialFe);
    setBackendUrl(initialBe);
  }, [initialFe, initialBe]);

  const title = enrollment?.project?.title || enrollment?.plan?.designation?.name || 'Internship Project';

  const handleSave = async (e) => {
    e.preventDefault();
    const fe = frontendUrl.trim();
    const be = backendUrl.trim();
    const errs = {};
    if (fe && !fe.startsWith('https://github.com/')) {
      errs.frontend = 'Must start with https://github.com/';
    }
    if (be && !be.startsWith('https://github.com/')) {
      errs.backend = 'Must start with https://github.com/';
    }
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    setErrors({});
    setSaving(true);
    try {
      await updateEnrollmentRepositories(enrollment._id, {
        frontendGithubUrl: fe,
        backendGithubUrl: be,
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.enrollments.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.enrollments.list });
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all });
      toast.success('Project repositories saved', {
        description: 'These links will auto-fill when you submit tasks.',
      });
    } catch (err) {
      toast.error(err?.message || 'Could not save repository links.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card padding="none">
      <CardHeader
        title="Project GitHub Repositories"
        description={`${title} — saved here and auto-filled on every task submission.`}
        icon={GithubIcon}
      />
      <CardBody>
        <form onSubmit={handleSave} className="space-y-4">
          <Input
            label="Frontend GitHub Repo URL"
            type="url"
            placeholder="https://github.com/username/project-frontend"
            value={frontendUrl}
            error={errors.frontend}
            onChange={(e) => setFrontendUrl(e.target.value)}
          />
          <Input
            label="Backend GitHub Repo URL"
            type="url"
            placeholder="https://github.com/username/project-backend"
            value={backendUrl}
            error={errors.backend}
            onChange={(e) => setBackendUrl(e.target.value)}
          />
          <div className="flex justify-end">
            <Button type="submit" variant="primary" size="sm" loading={saving}>
              Save repositories
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}

/**
 * Profile section id="github": saves Frontend & Backend GitHub repository links per individual
 * enrollment (auto-filled in task submissions) and shows team repository cards for team enrollments.
 */
export function ProfileGithubSection({ className }) {
  const enrollmentsQuery = useEnrollments();
  const teamsQuery = useMyTeams();

  const isLoading = enrollmentsQuery.isLoading || teamsQuery.isLoading;
  const failedQuery = enrollmentsQuery.isError
    ? enrollmentsQuery
    : teamsQuery.isError
      ? teamsQuery
      : null;

  const enrollments = Array.isArray(enrollmentsQuery.data) ? enrollmentsQuery.data : [];
  const individualEnrollments = enrollments.filter(
    (enrollment) => enrollment?.enrollmentType !== ENROLLMENT_TYPE.TEAM,
  );
  const teams = (Array.isArray(teamsQuery.data) ? teamsQuery.data : []).filter(
    (team) => team && team.status !== TEAM_STATUS.DISBANDED,
  );
  const cardCount = individualEnrollments.length + teams.length;

  let body;
  if (isLoading) {
    body = (
      <div role="status">
        <span className="sr-only">Loading your GitHub repositories…</span>
        <SkeletonCard lines={4} />
      </div>
    );
  } else if (failedQuery) {
    body = (
      <Card>
        <ErrorState
          compact
          title="Couldn't load your GitHub repositories"
          error={failedQuery.error}
          onRetry={() => {
            if (enrollmentsQuery.isError) enrollmentsQuery.refetch();
            if (teamsQuery.isError) teamsQuery.refetch();
          }}
        />
      </Card>
    );
  } else if (cardCount === 0) {
    body = (
      <Card>
        <CardBody>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Enroll in an internship to save your Frontend and Backend GitHub repository links.
          </p>
        </CardBody>
      </Card>
    );
  } else {
    body = (
      <div className={cn('grid gap-6', cardCount > 1 && 'xl:grid-cols-2')}>
        {individualEnrollments.map((enrollment) => (
          <ProjectReposCard key={enrollment._id} enrollment={enrollment} />
        ))}
        {teams.map((team) => (
          <TeamRepoCard key={team._id} team={team} />
        ))}
      </div>
    );
  }

  return (
    <section
      id="github"
      aria-labelledby="profile-github-heading"
      className={cn('space-y-4', className)}
    >
      <div>
        <h2
          id="profile-github-heading"
          className="text-lg font-semibold text-slate-900 dark:text-slate-100"
        >
          GitHub Repositories
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Your project repository links are saved here and automatically pre-filled when submitting tasks.
        </p>
      </div>
      {body}
    </section>
  );
}

export default ProfileGithubSection;
