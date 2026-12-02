import { ROLES, getPrimaryRole, hasRole } from './roles';

/** Every route pattern in the app. Build concrete URLs with `paths.*` or `buildPath`. */
export const ROUTES = Object.freeze({
  // Public
  HOME: '/',
  CATALOG: '/internships',
  DESIGNATION: '/internships/:slug',
  DOMAIN_ASSESSMENT: '/domain-assessment',
  TERMS: '/terms',
  VERIFY_CERTIFICATE: '/verify',
  VERIFY_CERTIFICATE_NUMBER: '/verify/:number',
  TEAM_INVITE: '/team/invite/:token',
  UI_KIT: '/dev/ui',
  FORBIDDEN: '/403',

  // Auth
  LOGIN: '/login',
  REGISTER: '/register',
  REGISTER_TRAINER: '/register/trainer',
  CHECK_EMAIL: '/check-email',
  VERIFY_EMAIL: '/verify-email',
  FORGOT_PASSWORD: '/forgot-password',
  RESET_PASSWORD: '/reset-password',
  SET_PASSWORD: '/set-password',
  GOOGLE_CALLBACK: '/auth/google/callback',

  // Student
  DASHBOARD: '/dashboard',
  ASSESSMENT: '/assessment/:designationId',
  ASSESSMENT_RESULT: '/assessment/:designationId/result',
  ENROLL: '/enroll',
  PAYMENT: '/payment/:enrollmentId',
  PAYMENT_STATUS: '/payment/status',
  TEAM_NEW: '/team/new',
  TEAM: '/team/:id',
  SCHEDULE: '/schedule',
  SOP: '/schedule/:day/sop',
  TASKS: '/tasks',
  TASK: '/tasks/:id',
  CERTIFICATE: '/certificate',
  PROFILE: '/profile',
  GITHUB_CALLBACK: '/github/callback',

  // Trainer
  TRAINER: '/trainer',
  TRAINER_REVIEW: '/trainer/review/:submissionId',
  TRAINER_REPORTS: '/trainer/reports',

  // Private TPO Portal (unlisted, never linked from public/student/trainer UI)
  TPO_PORTAL: '/tpo/portal',

  // Admin
  ADMIN: '/admin',
  ADMIN_USERS: '/admin/users',
  ADMIN_DESIGNATIONS: '/admin/designations',
  ADMIN_DOMAINS: '/admin/domains',
  ADMIN_PROJECTS: '/admin/projects',
  ADMIN_PROJECT_ASSIGNMENTS: '/admin/project-assignments',
  ADMIN_INTERNSHIPS: '/admin/internships',
  ADMIN_PLANS: '/admin/plans',
  ADMIN_REVENUE: '/admin/revenue',
  ADMIN_ASSESSMENTS: '/admin/assessments',
  ADMIN_ASSESSMENT: '/admin/assessments/:designationId',
  ADMIN_SCHEDULES: '/admin/schedules',
  ADMIN_SCHEDULE: '/admin/schedules/:id',
  ADMIN_SCHEDULE_TASKS: '/admin/schedules/:id/tasks',
  ADMIN_TASKS: '/admin/tasks',
  ADMIN_ENROLLMENTS: '/admin/enrollments',
  ADMIN_SUBMISSIONS: '/admin/submissions',
  ADMIN_PAYMENTS: '/admin/payments',
  ADMIN_ASSIGNMENTS: '/admin/assignments',
  ADMIN_TRAINERS: '/admin/trainers',
  ADMIN_TRAINER_REPORTS: '/admin/trainers/:trainerId/reports',
  ADMIN_TPOS: '/admin/tpos',
  ADMIN_CERTIFICATES: '/admin/certificates',
  ADMIN_OFFER_LETTERS: '/admin/offer-letters',
  ADMIN_AUDIT: '/admin/audit',
  ADMIN_PROFILE: '/admin/profile',
});

/**
 * Replaces `:params` in a route pattern and appends an optional query string.
 * buildPath(ROUTES.TASK, { id: 'abc' }) -> '/tasks/abc'
 */
export function buildPath(pattern, params = {}, query) {
  let path = pattern.replace(/:([A-Za-z0-9_]+)/g, (_match, key) => {
    const value = params[key];
    if (value === undefined || value === null || value === '') {
      throw new Error(`buildPath: missing param "${key}" for "${pattern}"`);
    }
    return encodeURIComponent(String(value));
  });
  if (query) {
    const entries = Object.entries(query).filter(
      ([, value]) => value !== undefined && value !== null && value !== '',
    );
    if (entries.length > 0) {
      path += `?${new URLSearchParams(entries.map(([k, v]) => [k, String(v)])).toString()}`;
    }
  }
  return path;
}

/** Typed helpers for every parameterised route. Prefer these over string concatenation. */
export const paths = Object.freeze({
  designation: (slug) => buildPath(ROUTES.DESIGNATION, { slug }),
  domainAssessment: (query) => buildPath(ROUTES.DOMAIN_ASSESSMENT, {}, query),
  verifyCertificate: (number) => buildPath(ROUTES.VERIFY_CERTIFICATE_NUMBER, { number }),
  teamInvite: (token) => buildPath(ROUTES.TEAM_INVITE, { token }),
  assessment: (designationId) => buildPath(ROUTES.ASSESSMENT, { designationId }),
  assessmentResult: (designationId, query) =>
    buildPath(ROUTES.ASSESSMENT_RESULT, { designationId }, query),
  /** query: { designationId, planId, teamId } */
  enroll: (query) => buildPath(ROUTES.ENROLL, {}, query),
  payment: (enrollmentId) => buildPath(ROUTES.PAYMENT, { enrollmentId }),
  /** query: { enrollmentId, orderId } */
  paymentStatus: (query) => buildPath(ROUTES.PAYMENT_STATUS, {}, query),
  team: (id) => buildPath(ROUTES.TEAM, { id }),
  /** query: { planId, designationId } */
  teamNew: (query) => buildPath(ROUTES.TEAM_NEW, {}, query),
  sop: (day) => buildPath(ROUTES.SOP, { day }),
  task: (id, query) => buildPath(ROUTES.TASK, { id }, query),
  trainerReview: (submissionId) => buildPath(ROUTES.TRAINER_REVIEW, { submissionId }),
  tpoPortal: (tpoId) => buildPath(ROUTES.TPO_PORTAL, {}, tpoId ? { tpoId } : undefined),
  adminInternships: () => ROUTES.ADMIN_INTERNSHIPS,
  adminAssessment: (designationId) => buildPath(ROUTES.ADMIN_ASSESSMENT, { designationId }),
  adminSchedule: (id) => buildPath(ROUTES.ADMIN_SCHEDULE, { id }),
  adminScheduleTasks: (id) => buildPath(ROUTES.ADMIN_SCHEDULE_TASKS, { id }),
  adminTrainerReports: (trainerId) => buildPath(ROUTES.ADMIN_TRAINER_REPORTS, { trainerId }),
  login: (redirectTo) => buildPath(ROUTES.LOGIN, {}, redirectTo ? { redirect: redirectTo } : undefined),
  register: (redirectTo) =>
    buildPath(ROUTES.REGISTER, {}, redirectTo ? { redirect: redirectTo } : undefined),
});

export const ROLE_HOME = Object.freeze({
  [ROLES.ADMIN]: ROUTES.ADMIN,
  [ROLES.TRAINER]: ROUTES.TRAINER,
  [ROLES.TPO]: ROUTES.TPO_PORTAL,
  [ROLES.STUDENT]: ROUTES.DASHBOARD,
});

/** Where a user lands after login: admin -> /admin, trainer -> /trainer, student -> /dashboard. */
export function getHomeRoute(user) {
  if (!user) return ROUTES.LOGIN;
  return ROLE_HOME[getPrimaryRole(user)] ?? ROUTES.DASHBOARD;
}

/** Only allow same-app relative redirects (prevents open-redirects via ?redirect=). */
export function getSafeRedirect(target) {
  if (typeof target !== 'string') return null;
  if (!target.startsWith('/') || target.startsWith('//')) return null;
  return target;
}

const STUDENT_ONLY_PREFIXES = [
  '/dashboard',
  '/schedule',
  '/tasks',
  '/certificate',
  '/team/new',
  '/github/callback',
  '/assessment',
  '/enroll',
  '/payment',
];

function matchesPrefix(pathname, prefix) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/** Checks whether a relative path is permitted for the given user's roles. */
export function isRouteAllowedForUser(target, user) {
  const safe = getSafeRedirect(target);
  if (!safe || !user) return false;
  const pathname = safe.split(/[?#]/)[0];

  if (matchesPrefix(pathname, '/admin')) return hasRole(user, ROLES.ADMIN);
  if (matchesPrefix(pathname, '/trainer')) return hasRole(user, ROLES.TRAINER);
  if (matchesPrefix(pathname, '/tpo')) return hasRole(user, ROLES.TPO);

  const isTeamDashboard = pathname.startsWith('/team/') && !pathname.startsWith('/team/invite/');
  if (isTeamDashboard || STUDENT_ONLY_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix))) {
    return hasRole(user, ROLES.STUDENT);
  }

  return true;
}

/**
 * Resolves the post-auth destination for `user`: uses `target` only when it is a safe
 * same-app non-auth URL allowed for `user`'s role; otherwise falls back to `getHomeRoute(user)`.
 */
export function resolvePostAuthRedirect(target, user) {
  const safe = getSafeRedirect(target);
  if (
    safe &&
    safe !== ROUTES.LOGIN &&
    !safe.startsWith('/register') &&
    !safe.startsWith('/check-email') &&
    isRouteAllowedForUser(safe, user)
  ) {
    return safe;
  }
  return getHomeRoute(user);
}
