/**
 * Domain schemas, source-metadata validation, non-prediction guards,
 * published-vs-live vacancy separation, and disclosure-state logic for
 * Public Government Hostel Allocation, Waitlist Movement and Appeal
 * Transparency Explorer (#5510).
 *
 * Out-of-scope guarantees:
 * - Never estimates another applicant's rank or predicts selection probability.
 * - Never treats published sanctioned seat totals as real-time live vacancies.
 * - Never submits official applications, verifies eligibility, or alters records.
 */

export const SCHEMA_VERSION = '1.0.0';
export const DEFAULT_STALE_AFTER_DAYS = 60;

export const HOSTEL_TYPES = Object.freeze([
  Object.freeze({
    id: 'post_matric_social_welfare',
    label: 'Post-Matric Social Welfare Hostel',
    description: 'State Social Justice / Social Welfare hostels for SC, OBC, EWS, and eligible post-matric students.',
  }),
  Object.freeze({
    id: 'tribal_welfare',
    label: 'Tribal Welfare / Ashram Residential Hostel',
    description: 'Tribal Development / ST Welfare residential hostels and post-matric hostels.',
  }),
  Object.freeze({
    id: 'university_campus',
    label: 'Public University Campus Hostel',
    description: 'State or Central public university halls administered by a Dean of Student Welfare / Hostel Office.',
  }),
  Object.freeze({
    id: 'working_women',
    label: "Working Women's Hostel (Sakhi Niwas)",
    description: 'Government-assisted residential hostels for employed women and job-training trainees.',
  }),
  Object.freeze({
    id: 'disability_accessible',
    label: 'Accessible Hostel for Persons with Disabilities',
    description: 'State or DEPwD-supported barrier-free hostels for students and trainees with benchmark disabilities.',
  }),
]);

export const HOSTEL_TYPE_IDS = Object.freeze(HOSTEL_TYPES.map((t) => t.id));

export const WAITLIST_DISCLOSURE_STATUSES = Object.freeze({
  PUBLISHED: 'published',
  PARTIAL_GAP: 'partial_gap',
  NOT_PUBLISHED: 'not_published',
  SUSPENDED_PENDING_REVISION: 'suspended_pending_revision',
  UNAVAILABLE: 'unavailable',
});

export const WAITLIST_STATUS_META = Object.freeze({
  published: Object.freeze({
    id: 'published',
    label: 'Official Waitlist Published',
    comparable: true,
    description: 'Category-wise official waitlist round update is published with verification metadata.',
  }),
  partial_gap: Object.freeze({
    id: 'partial_gap',
    label: 'Waitlist Publication Gap',
    comparable: false,
    description: 'Initial allotment exists, but subsequent waitlist rounds or category counts are missing.',
  }),
  not_published: Object.freeze({
    id: 'not_published',
    label: 'Waitlist Not Published',
    comparable: false,
    description: 'Authority has not released a public waitlist movement table; enquire with the hostel office.',
  }),
  suspended_pending_revision: Object.freeze({
    id: 'suspended_pending_revision',
    label: 'Waitlist Suspended Pending Revision',
    comparable: false,
    description: 'Waitlist movement paused while a revised merit list or objection review is processed.',
  }),
  unavailable: Object.freeze({
    id: 'unavailable',
    label: 'Official Data Unavailable',
    comparable: false,
    description: 'No official waitlist dataset is available for comparison.',
  }),
});

export const LIVE_VACANCY_STATUSES = Object.freeze({
  NOT_AVAILABLE_LIVE: 'not_available_live',
  SNAPSHOT_ONLY: 'snapshot_only',
  OFFLINE_REGISTER_ONLY: 'offline_register_only',
});

export const LIVE_VACANCY_META = Object.freeze({
  not_available_live: Object.freeze({
    id: 'not_available_live',
    label: 'Live Vacancy Not Connected',
    description: 'Published seat totals reflect sanctioned intake only, not real-time vacant beds.',
  }),
  snapshot_only: Object.freeze({
    id: 'snapshot_only',
    label: 'Point-in-Time Snapshot Only (Not Live)',
    description: 'Shows vacancies recorded on an official notice date; subsequent check-ins or cancellations are offline.',
  }),
  offline_register_only: Object.freeze({
    id: 'offline_register_only',
    label: 'Warden Offline Register Only',
    description: 'Current vacancy status is maintained only in the hostel superintendent physical/internal register.',
  }),
});

export const ROLLOVER_STATUSES = Object.freeze({
  ACTIVE_CYCLE: 'active_cycle',
  ROLLOVER_TRANSITION: 'rollover_transition',
  ARCHIVED_PRIOR_YEAR: 'archived_prior_year',
  NEW_CYCLE_PENDING_NOTICE: 'new_cycle_pending_notice',
});

export const ROLLOVER_STATUS_META = Object.freeze({
  active_cycle: Object.freeze({
    id: 'active_cycle',
    label: 'Active Academic Cycle',
    description: 'Current academic-year prospectus, seat matrix, and application dates are in force.',
  }),
  rollover_transition: Object.freeze({
    id: 'rollover_transition',
    label: 'Academic-Year Rollover Window',
    description: 'Previous cycle is closing while new-year rules or renewal windows are taking effect.',
  }),
  archived_prior_year: Object.freeze({
    id: 'archived_prior_year',
    label: 'Prior Academic Year (Historical)',
    description: 'Archived reference from a completed cycle; do not treat as active for current admissions.',
  }),
  new_cycle_pending_notice: Object.freeze({
    id: 'new_cycle_pending_notice',
    label: 'New Cycle Notice Pending',
    description: 'Academic year rolled over, but the fresh official hostel admission notice has not been published yet.',
  }),
});

export const MILESTONE_STAGES = Object.freeze([
  Object.freeze({ id: 'not_started', label: 'Reviewing official eligibility & windows' }),
  Object.freeze({ id: 'documents_prepared', label: 'Required documents verified offline' }),
  Object.freeze({ id: 'application_submitted', label: 'Application submitted & acknowledgement saved' }),
  Object.freeze({ id: 'verification_pending', label: 'Department / institution verification pending' }),
  Object.freeze({ id: 'merit_list_checked', label: 'Published merit / revised merit list checked' }),
  Object.freeze({ id: 'waitlisted', label: 'Placed on official waiting list (no rank estimated)' }),
  Object.freeze({ id: 'allotted_provisional', label: 'Provisional allotment notice received' }),
  Object.freeze({ id: 'seat_confirmed', label: 'Hostel reporting & fee receipt completed' }),
  Object.freeze({ id: 'clarification_requested', label: 'Status clarification requested from competent office' }),
  Object.freeze({ id: 'appeal_filed', label: 'Formal objection or appeal submitted' }),
]);

/**
 * Keys that must NEVER appear on any hostel record, waitlist summary, or export.
 * Enforces Acceptance Criterion: "Never estimate another applicant's rank or predict selection."
 */
export const FORBIDDEN_PREDICTION_KEYS = Object.freeze([
  'estimatedRank',
  'predictedRank',
  'otherApplicantRank',
  'peerRankEstimate',
  'selectionProbability',
  'admissionChance',
  'allotmentLikelihood',
  'cutoffPrediction',
  'willBeSelected',
  'predictedAllotment',
  'waitlistClearanceProbability',
  'estimatedWaitlistClearance',
  'expectedMoveUp',
]);

const FORBIDDEN_PREDICTION_KEY_SET = new Set(
  FORBIDDEN_PREDICTION_KEYS.map((k) => k.toLowerCase())
);

export const FORBIDDEN_PREDICTION_PHRASES = Object.freeze([
  /\bestimated\s+rank\b/i,
  /\bpredicted\s+rank\b/i,
  /\bselection\s+probability\b/i,
  /\bchance\s+of\s+(?:selection|allotment|admission)\b/i,
  /\bguaranteed\s+(?:seat|allotment|hostel)\b/i,
  /\bwill\s+(?:definitely|likely)\s+(?:clear|get\s+a\s+seat)\b/i,
]);

export function isValidAcademicYear(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}$/.test(value)) return false;
  const start = Number(value.slice(0, 4));
  const endShort = Number(value.slice(5, 7));
  return (start + 1) % 100 === endShort;
}

export function isValidCalendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

export function isValidIsoTimestamp(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) {
    return false;
  }
  const parsed = new Date(value);
  return !Number.isNaN(parsed.valueOf());
}

export function isValidHttpsUrl(value) {
  if (typeof value !== 'string') return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Recursively assert that an object or array contains no rank-estimation or
 * selection-prediction keys or forbidden predictive phrases.
 */
export function assertNoRankOrSelectionPrediction(value, contextPath = 'record') {
  if (value === null || value === undefined) return true;
  if (typeof value === 'string') {
    for (const pattern of FORBIDDEN_PREDICTION_PHRASES) {
      if (pattern.test(value)) {
        const err = new Error(
          `Forbidden prediction or rank-estimation phrase at "${contextPath}": matches ${pattern}`
        );
        err.code = 'PREDICTION_FORBIDDEN';
        throw err;
      }
    }
    return true;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      assertNoRankOrSelectionPrediction(item, `${contextPath}[${index}]`);
    });
    return true;
  }
  if (typeof value === 'object') {
    for (const [key, nested] of Object.entries(value)) {
      if (FORBIDDEN_PREDICTION_KEY_SET.has(key.toLowerCase())) {
        const err = new Error(
          `Forbidden prediction/rank-estimation key "${key}" at "${contextPath}".`
        );
        err.code = 'PREDICTION_KEY_FORBIDDEN';
        throw err;
      }
      assertNoRankOrSelectionPrediction(nested, `${contextPath}.${key}`);
    }
  }
  return true;
}

/**
 * Validate required provenance metadata:
 * sourceAuthority, academicYear, effectiveDate, and verificationTimestamp.
 */
export function validateSourceMetadata(record) {
  const issues = [];
  if (!record || typeof record !== 'object') {
    return ['Record must be an object.'];
  }
  const auth = record.sourceAuthority;
  if (!auth || typeof auth !== 'object') {
    issues.push('Missing sourceAuthority object.');
  } else {
    if (typeof auth.name !== 'string' || !auth.name.trim()) {
      issues.push('sourceAuthority.name is required.');
    }
    if (typeof auth.department !== 'string' || !auth.department.trim()) {
      issues.push('sourceAuthority.department is required.');
    }
    if (!isValidHttpsUrl(auth.portalUrl)) {
      issues.push('sourceAuthority.portalUrl must be a valid HTTPS URL.');
    }
  }
  if (!isValidAcademicYear(record.academicYear)) {
    issues.push('academicYear must use YYYY-YY format (e.g. 2026-27).');
  }
  if (!isValidCalendarDate(record.effectiveDate)) {
    issues.push('effectiveDate must be a valid YYYY-MM-DD calendar date.');
  }
  if (!isValidIsoTimestamp(record.verificationTimestamp)) {
    issues.push('verificationTimestamp must be a valid ISO-8601 timestamp.');
  }
  return issues;
}

/**
 * Ensure published seat totals remain explicitly separated from live vacancy disclosures.
 */
export function assertPublishedVsLiveDistinction(record) {
  const issues = [];
  const seatSummary = record?.publishedSeatSummary;
  const liveVacancy = record?.liveVacancyDisclosure;

  if (!seatSummary || typeof seatSummary !== 'object') {
    issues.push('publishedSeatSummary is required.');
  } else if (
    seatSummary.publishedTotalSeats !== null &&
    (typeof seatSummary.publishedTotalSeats !== 'number' || seatSummary.publishedTotalSeats < 0)
  ) {
    issues.push('publishedSeatSummary.publishedTotalSeats must be a non-negative number or null.');
  }

  if (!liveVacancy || typeof liveVacancy !== 'object') {
    issues.push('liveVacancyDisclosure is required to distinguish published seats from live vacancy.');
  } else {
    if (!Object.values(LIVE_VACANCY_STATUSES).includes(liveVacancy.status)) {
      issues.push('liveVacancyDisclosure.status must be a recognized non-live status.');
    }
    if (liveVacancy.isRealTimeLiveFeed === true) {
      issues.push('liveVacancyDisclosure.isRealTimeLiveFeed cannot be true without a live authenticated feed.');
    }
  }

  return issues;
}

/**
 * Compute freshness / disclosure state from verificationTimestamp and rollover status.
 */
export function computeDisclosureFreshness(
  record,
  { referenceDate = '2026-12-26', staleAfterDays = DEFAULT_STALE_AFTER_DAYS } = {}
) {
  if (!record || !isValidIsoTimestamp(record.verificationTimestamp)) {
    return { status: 'unverified', label: 'Unverified Timestamp', ageDays: null };
  }
  if (record.rolloverStatus === ROLLOVER_STATUSES.ARCHIVED_PRIOR_YEAR) {
    return { status: 'archived_prior_year', label: 'Prior Cycle Archived', ageDays: null };
  }
  if (record.rolloverStatus === ROLLOVER_STATUSES.NEW_CYCLE_PENDING_NOTICE) {
    return { status: 'rollover_pending', label: 'Rollover — New Notice Pending', ageDays: null };
  }
  const verifiedDay = record.verificationTimestamp.slice(0, 10);
  const diffMs =
    new Date(`${referenceDate}T00:00:00.000Z`).valueOf() -
    new Date(`${verifiedDay}T00:00:00.000Z`).valueOf();
  const ageDays = Math.floor(diffMs / 86400000);
  if (Number.isNaN(ageDays) || ageDays < 0) {
    return { status: 'current', label: 'Verified Current', ageDays: 0 };
  }
  if (ageDays > staleAfterDays) {
    return { status: 'stale', label: `Stale (${ageDays}d since verification)`, ageDays };
  }
  return { status: 'current', label: 'Verified Current', ageDays };
}
