import { describe, expect, it } from 'vitest';
import {
  buildPath,
  getHomeRoute,
  getSafeRedirect,
  paths,
  resolvePostAuthRedirect,
  ROUTES,
} from '@/shared/constants';

describe('route helpers', () => {
  it('fills params and query strings', () => {
    expect(buildPath(ROUTES.TASK, { id: 'abc123' })).toBe('/tasks/abc123');
    expect(paths.paymentStatus({ enrollmentId: 'e1', orderId: 'o1' })).toBe(
      '/payment/status?enrollmentId=e1&orderId=o1',
    );
    expect(paths.enroll({ designationId: 'd1', planId: undefined })).toBe('/enroll?designationId=d1');
    expect(paths.login('/dashboard')).toBe('/login?redirect=%2Fdashboard');
  });

  it('throws when a required param is missing', () => {
    expect(() => buildPath(ROUTES.TASK, {})).toThrow(/missing param/);
  });

  it('sends each role to its own home (SN3)', () => {
    expect(getHomeRoute({ roles: ['STUDENT'] })).toBe('/dashboard');
    expect(getHomeRoute({ roles: ['TRAINER'] })).toBe('/trainer');
    expect(getHomeRoute({ roles: ['TPO'] })).toBe('/tpo/portal');
    expect(getHomeRoute({ roles: ['ADMIN'] })).toBe('/admin');
    expect(getHomeRoute({ roles: ['STUDENT', 'ADMIN'] })).toBe('/admin');
  });

  it('only allows same-app redirects', () => {
    expect(getSafeRedirect('/tasks/1')).toBe('/tasks/1');
    expect(getSafeRedirect('https://evil.example')).toBeNull();
    expect(getSafeRedirect('//evil.example')).toBeNull();
    expect(getSafeRedirect(null)).toBeNull();
  });

  it('ignores role-mismatched post-auth redirects and falls back to role home', () => {
    const student = { roles: ['STUDENT'] };
    const admin = { roles: ['ADMIN'] };
    const trainer = { roles: ['TRAINER'] };
    const tpo = { roles: ['TPO'] };

    expect(resolvePostAuthRedirect('/dashboard', admin)).toBe('/admin');
    expect(resolvePostAuthRedirect('/tasks/1', trainer)).toBe('/trainer');
    expect(resolvePostAuthRedirect('/admin/users', student)).toBe('/dashboard');
    expect(resolvePostAuthRedirect('/trainer/review/1', tpo)).toBe('/tpo/portal');

    expect(resolvePostAuthRedirect('/tasks/1', student)).toBe('/tasks/1');
    expect(resolvePostAuthRedirect('/admin/users', admin)).toBe('/admin/users');
    expect(resolvePostAuthRedirect('/internships', admin)).toBe('/internships');
    expect(resolvePostAuthRedirect('/profile', trainer)).toBe('/profile');
  });
});
