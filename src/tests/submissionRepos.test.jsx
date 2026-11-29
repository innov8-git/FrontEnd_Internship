import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SubmissionForm } from '@/features/tasks/components/SubmissionForm';
import { GithubStatusChip } from '@/features/dashboard/components/GithubStatusChip';

describe('Project GitHub Repositories (Apply -> Profile/Dashboard -> Task Submission)', () => {
  it('auto-fills Frontend & Backend GitHub Repo URLs in SubmissionForm from enrollment', () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const content = {
      progress: { _id: 'tp-1', status: 'IN_PROGRESS' },
      enrollment: {
        _id: 'enr-1',
        enrollmentType: 'INDIVIDUAL',
        frontendGithubUrl: 'https://github.com/gayatri/apexpay-frontend',
        backendGithubUrl: 'https://github.com/gayatri/apexpay-backend',
      },
    };

    render(
      <QueryClientProvider client={queryClient}>
        <SubmissionForm content={content} />
      </QueryClientProvider>,
    );

    const feInput = screen.getByLabelText(/Frontend GitHub Repo URL/i);
    const beInput = screen.getByLabelText(/Backend GitHub Repo URL/i);

    expect(feInput).toHaveValue('https://github.com/gayatri/apexpay-frontend');
    expect(beInput).toHaveValue('https://github.com/gayatri/apexpay-backend');
  });

  it('displays saved Frontend & Backend repo links on Dashboard instead of Connect GitHub', () => {
    render(
      <MemoryRouter>
        <GithubStatusChip
          isTeam={false}
          enrollment={{
            frontendGithubUrl: 'https://github.com/gayatri/apexpay-frontend',
            backendGithubUrl: 'https://github.com/gayatri/apexpay-backend',
          }}
        />
      </MemoryRouter>,
    );

    expect(screen.queryByText(/Connect GitHub/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Project Repositories/i)).toBeInTheDocument();
    expect(screen.getByText(/FE: gayatri\/apexpay-frontend/i)).toBeInTheDocument();
    expect(screen.getByText(/BE: gayatri\/apexpay-backend/i)).toBeInTheDocument();
  });
});
