import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { computeGroupPricePreview } from '@/features/teams/hooks/useGroupPricing';
import { teamFormSchema } from '@/features/teams/schemas/teamValidation';
import {
  canManageTeamInvites,
  normalizeCollege,
  sameCollege,
  seatsLeft,
} from '@/features/teams/utils/teamUtils';
import { getMemberActiveTask, pickNextTask } from '@/features/tasks/utils/taskActions';
import { LockedTaskNotice } from '@/features/tasks/components/LockedTaskNotice';
import { PriceLines } from '@/features/enrollment/components/PriceBreakdown';
import { ENROLLMENT_TYPE, MEMBER_STATUS, TASK_STATUS, TEAM_STATUS } from '@/shared/constants';

describe('Group Discount, Same-College, Pay-First & Parallel Task UI Logic', () => {
  it('calculates Option A group pricing preview (extra 10% off on top of plan price)', () => {
    const res = computeGroupPricePreview({
      unitBasePrice: 200000,
      planDiscountPercent: 10, // solo ₹1,800
      groupDiscountPercent: 10, // extra 10% off -> ₹1,620
      seatCount: 5,
    });

    expect(res.unitIndividualPrice).toBe(180000);
    expect(res.groupSubtotal).toBe(900000);
    expect(res.groupSavings).toBe(90000);
    expect(res.payableAmount).toBe(810000);
    expect(res.effectivePerMember).toBe(162000);
  });

  it('validates teamFormSchema with 2–5 team size, required college, and email cap = targetSize - 1', () => {
    const valid = teamFormSchema.safeParse({
      name: 'Code Ninjas',
      planId: 'plan-1',
      targetSize: 5,
      college: 'COEP Pune',
      emails: ['a@gmail.com', 'b@gmail.com', 'c@gmail.com', 'd@gmail.com'],
    });
    expect(valid.success).toBe(true);

    const tooManyForSize = teamFormSchema.safeParse({
      name: 'Code Ninjas',
      planId: 'plan-1',
      targetSize: 3,
      college: 'COEP Pune',
      emails: ['a@gmail.com', 'b@gmail.com', 'c@gmail.com'],
    });
    expect(tooManyForSize.success).toBe(false);

    const missingCollege = teamFormSchema.safeParse({
      name: 'Code Ninjas',
      planId: 'plan-1',
      targetSize: 2,
      college: '',
      emails: [],
    });
    expect(missingCollege.success).toBe(false);
  });

  it('normalizes same-college names and supports Pay-First post-payment unfilled seat invites', () => {
    expect(normalizeCollege('M.I.T., Pune')).toBe('mit pune');
    expect(sameCollege('M.I.T., Pune', 'mit pune')).toBe(true);
    expect(sameCollege('COEP Pune', 'PICT Pune')).toBe(false);

    expect(
      seatsLeft(
        [
          { status: MEMBER_STATUS.JOINED },
          { status: MEMBER_STATUS.INVITED },
          { status: MEMBER_STATUS.REMOVED },
          { status: MEMBER_STATUS.DECLINED },
        ],
        5,
      ),
    ).toBe(3);

    expect(canManageTeamInvites({ status: TEAM_STATUS.ACTIVE, isCompleted: false })).toBe(true);
    expect(canManageTeamInvites({ status: TEAM_STATUS.ACTIVE, isCompleted: true })).toBe(false);
    expect(canManageTeamInvites({ status: TEAM_STATUS.DISBANDED })).toBe(false);
  });

  it('routes each teammate to their own assigned task or an unassigned available task', () => {
    const tasks = [
      {
        _id: 'p1',
        teamId: 'team-1',
        status: TASK_STATUS.IN_PROGRESS,
        assignedTo: { _id: 'u1', name: 'Asha' },
        task: { sequence: 1, title: 'Task 1' },
      },
      {
        _id: 'p2',
        teamId: 'team-1',
        status: TASK_STATUS.AVAILABLE,
        assignedTo: null,
        task: { sequence: 2, title: 'Task 2' },
      },
      {
        _id: 'p3',
        teamId: 'team-1',
        status: TASK_STATUS.CHANGES_REQUESTED,
        assignedTo: { _id: 'u2', name: 'Ravi' },
        task: { sequence: 3, title: 'Task 3' },
      },
    ];

    expect(pickNextTask(tasks, 'u1')?._id).toBe('p1');
    expect(pickNextTask(tasks, 'u2')?._id).toBe('p3');
    expect(pickNextTask(tasks, 'u3')?._id).toBe('p2');
    expect(getMemberActiveTask(tasks, 'u1')?._id).toBe('p1');
    expect(getMemberActiveTask(tasks, 'u3')).toBeNull();
  });

  it('renders Option B team concurrency lock messaging in LockedTaskNotice', () => {
    render(
      <MemoryRouter>
        <LockedTaskNotice
          progress={{
            status: TASK_STATUS.LOCKED,
            unlockMode: 'TEAM_CONCURRENCY',
            teamConcurrencyLimit: 4,
            teamUnapprovedCap: 8,
            unapprovedCount: 4,
          }}
        />
      </MemoryRouter>,
    );

    expect(
      screen.getByText(/up to 4 tasks at once.*unlocks automatically as soon as an active task is submitted/i),
    ).toBeInTheDocument();
  });

  it('renders consolidated group discount breakdown in PriceLines for TEAM enrollments', () => {
    render(
      <PriceLines
        enrollmentType={ENROLLMENT_TYPE.TEAM}
        seatCount={4}
        unitBasePrice={200000}
        unitIndividualPrice={200000}
        basePrice={800000}
        groupSubtotal={800000}
        groupDiscountPercent={10}
        groupSavings={80000}
        totalSavings={80000}
        effectivePerMember={180000}
        payableAmount={720000}
        currency="INR"
      />,
    );

    expect(screen.getByText(/Group discount \(extra 10% off\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Single consolidated payment by Team Leader covers all 4 seats/i)).toBeInTheDocument();
  });
});
