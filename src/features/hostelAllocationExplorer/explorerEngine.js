/**
 * Deterministic query, official-only seat/waitlist comparison, revised merit list diff,
 * academic-year rollover assessment, eligibility-rule change diff, and competent-office
 * clarification checklist engine (#5510).
 *
 * Strictly enforces:
 * - Never estimates another applicant's rank or predicts selection.
 * - Compares published seat categories and waitlist updates ONLY when official data is available.
 * - Explicitly distinguishes published seat totals from live vacancy information.
 */

import {
  DEFAULT_STALE_AFTER_DAYS,
  HOSTEL_TYPES,
  LIVE_VACANCY_META,
  ROLLOVER_STATUS_META,
  ROLLOVER_STATUSES,
  WAITLIST_DISCLOSURE_STATUSES,
  WAITLIST_STATUS_META,
  assertNoRankOrSelectionPrediction,
  computeDisclosureFreshness,
} from './models.js';
import { buildPlainTextClarificationMemo, redactSensitiveText } from './privacy.js';

const HOSTEL_TYPE_MAP = new Map(HOSTEL_TYPES.map((t) => [t.id, t]));

export const CLARIFICATION_SCENARIOS = Object.freeze([
  Object.freeze({
    id: 'waitlist_gap',
    label: 'Waitlist publication gap or unpublished movement round',
    steps: Object.freeze([
      'Confirm the exact hostel name, administering department, and academic year from the latest prospectus.',
      'Check whether an official allotment notice or revised merit list exists while later waitlist rounds are missing.',
      'Request the written waitlist publication schedule and category-wise movement register reference from the Warden / Nodal Officer.',
      'Do NOT rely on verbal assurances or ask for other applicants’ personal ranks, names, or contact details.',
      'Save the written acknowledgement or diary number for escalation to the District / Department Appellate Officer.',
    ]),
  }),
  Object.freeze({
    id: 'revised_merit_list',
    label: 'Revised merit list / corrigendum discrepancy',
    steps: Object.freeze([
      'Record both the initial notice ID and the superseding corrigendum / revised merit list ID and effective date.',
      'Verify whether any category reallocation, PwD horizontal quota, or distance-rule correction explains the revision.',
      'Submit a written clarification citing only your application acknowledgement reference and published notice ID.',
      'Confirm whether the objection window (typically 5–7 working days) requires an appeal to the Hostel Committee or SGRC.',
    ]),
  }),
  Object.freeze({
    id: 'rollover_or_rule_change',
    label: 'Academic-year rollover or changed eligibility rules',
    steps: Object.freeze([
      'Verify whether the notice on display belongs to the current academic year or a closed prior year.',
      'Check updated income ceiling, attendance percentage, distance radius, or stay-tenure limits before renewing documents.',
      'Ask the District / University Welfare Office when the new-cycle circular will be uploaded if marked pending.',
      'Retain prior-year no-dues and promotion proof before the rollover deadline closes.',
    ]),
  }),
  Object.freeze({
    id: 'document_verification_hold',
    label: 'Document verification hold or sensitive certificate clarification',
    steps: Object.freeze([
      'Ask the scrutiny desk for the exact missing or rejected document category in writing.',
      'Verify validity dates (financial year for income certificate; competent authority seal for caste/tribe/UDID).',
      'Submit attested copies ONLY through the official office or portal — never upload sensitive certificates to third-party trackers.',
      'Record the date of submission and officer receipt so an appeal can cite timely compliance.',
    ]),
  }),
]);

export function getHostelTypeLabel(typeId) {
  return HOSTEL_TYPE_MAP.get(typeId)?.label || 'Government Hostel';
}

/**
 * Filter hostel records by search query, hostel type, academic year,
 * waitlist disclosure status, or rollover status.
 */
export function filterHostelRecords(
  records,
  filters = {},
  { referenceDate = '2026-12-26', staleAfterDays = DEFAULT_STALE_AFTER_DAYS } = {}
) {
  const {
    query = '',
    hostelType = 'all',
    academicYear = 'all',
    waitlistStatus = 'all',
    rolloverStatus = 'all',
    onlyRuleChanges = false,
  } = filters;

  const q = query.trim().toLowerCase();

  return (records || [])
    .map((record) => {
      const freshness = computeDisclosureFreshness(record, { referenceDate, staleAfterDays });
      return {
        ...record,
        hostelTypeLabel: getHostelTypeLabel(record.hostelType),
        freshness,
      };
    })
    .filter((record) => {
      if (hostelType !== 'all' && record.hostelType !== hostelType) return false;
      if (academicYear !== 'all' && record.academicYear !== academicYear) return false;
      if (waitlistStatus !== 'all' && record.waitlistDisclosureStatus !== waitlistStatus) {
        return false;
      }
      if (rolloverStatus !== 'all' && record.rolloverStatus !== rolloverStatus) return false;
      if (onlyRuleChanges && !record.eligibilityRules?.hasRuleChanges) return false;

      if (q) {
        const haystack = [
          record.hostelName,
          record.hostelTypeLabel,
          record.state,
          record.jurisdiction,
          record.academicYear,
          record.sourceAuthority?.name || '',
          record.sourceAuthority?.department || '',
          record.eligibilityRules?.summary || '',
          ...(record.allocationNotices || []).map((n) => `${n.noticeId} ${n.title}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
}

/**
 * Compare published seat categories and waitlist updates ONLY when official data is available.
 * Never fabricates, interpolates, or estimates missing waitlist numbers or ranks.
 */
export function compareSeatCategoriesAndWaitlist(records, options = {}) {
  const {
    hostelIds = null,
    referenceDate = '2026-12-26',
    staleAfterDays = DEFAULT_STALE_AFTER_DAYS,
  } = options;
  const allowIds = Array.isArray(hostelIds) && hostelIds.length ? new Set(hostelIds) : null;

  const comparableSeatRows = [];
  const comparableWaitlistRows = [];
  const unavailableOrGapRecords = [];
  const exportRows = [];

  for (const record of records || []) {
    if (allowIds && !allowIds.has(record.id)) continue;

    const waitlistMeta =
      WAITLIST_STATUS_META[record.waitlistDisclosureStatus] || WAITLIST_STATUS_META.unavailable;
    const liveMeta =
      LIVE_VACANCY_META[record.liveVacancyDisclosure?.status] ||
      LIVE_VACANCY_META.not_available_live;
    const freshness = computeDisclosureFreshness(record, { referenceDate, staleAfterDays });
    const hasRevisedMeritList = (record.allocationNotices || []).some(
      (n) => n.noticeType === 'revised_merit_list' || Boolean(n.supersedesNoticeId)
    );

    exportRows.push({
      id: record.id,
      hostelName: record.hostelName,
      hostelTypeLabel: getHostelTypeLabel(record.hostelType),
      sourceAuthorityName: record.sourceAuthority?.name || 'Unknown Authority',
      academicYear: record.academicYear,
      effectiveDate: record.effectiveDate,
      verificationTimestamp: record.verificationTimestamp,
      publishedTotalSeats: record.publishedSeatSummary?.publishedTotalSeats ?? null,
      publishedAllottedSeats: record.publishedSeatSummary?.publishedAllottedSeats ?? null,
      liveVacancyLabel: liveMeta.label,
      waitlistStatusLabel: waitlistMeta.label,
      revisionStatusLabel: hasRevisedMeritList ? 'Revised Merit List Issued' : 'Single / Baseline Notice',
      portalUrl: record.sourceAuthority?.portalUrl || '',
    });

    const categories = record.publishedSeatSummary?.categories || [];
    const seatDataPublished =
      record.officialDataAvailable === true &&
      record.rolloverStatus !== ROLLOVER_STATUSES.NEW_CYCLE_PENDING_NOTICE &&
      categories.length > 0;

    if (seatDataPublished) {
      for (const cat of categories) {
        comparableSeatRows.push({
          hostelId: record.id,
          hostelName: record.hostelName,
          hostelTypeLabel: getHostelTypeLabel(record.hostelType),
          academicYear: record.academicYear,
          effectiveDate: record.effectiveDate,
          verificationTimestamp: record.verificationTimestamp,
          freshnessStatus: freshness.status,
          category: cat.category,
          publishedSeats: cat.publishedSeats,
          publishedAllotted: cat.publishedAllotted,
          unallottedInNotice:
            typeof cat.publishedSeats === 'number' && typeof cat.publishedAllotted === 'number'
              ? Math.max(0, cat.publishedSeats - cat.publishedAllotted)
              : null,
          liveVacancyDisclosure: liveMeta.label,
          isLiveVacancy: false,
          waitlistCountPublished:
            record.waitlistDisclosureStatus === WAITLIST_DISCLOSURE_STATUSES.PUBLISHED
              ? cat.waitlistCountPublished
              : null,
          waitlistDisclosureStatus: record.waitlistDisclosureStatus,
          portalUrl: record.sourceAuthority?.portalUrl || '',
        });
      }
    }

    const waitlistPublished =
      record.officialDataAvailable === true &&
      record.waitlistDisclosureStatus === WAITLIST_DISCLOSURE_STATUSES.PUBLISHED &&
      Array.isArray(record.waitlistRounds) &&
      record.waitlistRounds.length > 0;

    if (waitlistPublished) {
      for (const round of record.waitlistRounds) {
        comparableWaitlistRows.push({
          hostelId: record.id,
          hostelName: record.hostelName,
          academicYear: record.academicYear,
          sourceAuthorityName: record.sourceAuthority?.name || '',
          round: round.round,
          publishedDate: round.publishedDate,
          noticeRef: round.noticeRef,
          publishedCandidatesCount: round.publishedCandidatesCount,
          seatsMovedNoticeCount: round.seatsMovedNoticeCount,
          note: round.note,
          portalUrl: record.sourceAuthority?.portalUrl || '',
        });
      }
    } else {
      unavailableOrGapRecords.push({
        hostelId: record.id,
        hostelName: record.hostelName,
        academicYear: record.academicYear,
        rolloverStatus: record.rolloverStatus,
        waitlistDisclosureStatus: record.waitlistDisclosureStatus,
        waitlistStatusLabel: waitlistMeta.label,
        reason:
          record.waitlistGapNote ||
          waitlistMeta.description ||
          'Official waitlist data unavailable; enquire with the competent office.',
        officialDataAvailable: Boolean(record.officialDataAvailable),
        seatMatrixComparable: seatDataPublished,
        portalUrl: record.sourceAuthority?.portalUrl || '',
      });
    }
  }

  const result = {
    comparableSeatRows,
    comparableWaitlistRows,
    unavailableOrGapRecords,
    exportRows,
    predictionAllowed: false,
  };
  assertNoRankOrSelectionPrediction(result, 'comparisonResult');
  return result;
}

/**
 * Inspect initial vs revised/corrigendum merit list changes for a hostel record.
 */
export function buildMeritListRevisionDiff(record) {
  if (!record || !Array.isArray(record.allocationNotices)) return null;
  const notices = record.allocationNotices;
  const revised = notices.find(
    (n) => n.noticeType === 'revised_merit_list' || Boolean(n.supersedesNoticeId)
  );
  if (!revised) {
    return {
      hostelId: record.id,
      hostelName: record.hostelName,
      hasRevision: false,
      activeNotice: notices.find((n) => n.status === 'active') || notices[0] || null,
      priorNotice: null,
      seatDelta: 0,
      summary: 'No superseding merit-list corrigendum documented in current notices.',
    };
  }

  const prior = notices.find((n) => n.noticeId === revised.supersedesNoticeId) || null;
  const priorSeats = typeof prior?.publishedSeatsCount === 'number' ? prior.publishedSeatsCount : null;
  const revisedSeats =
    typeof revised.publishedSeatsCount === 'number' ? revised.publishedSeatsCount : null;
  const seatDelta =
    priorSeats !== null && revisedSeats !== null ? revisedSeats - priorSeats : null;

  return {
    hostelId: record.id,
    hostelName: record.hostelName,
    hasRevision: true,
    priorNotice: prior,
    activeNotice: revised,
    seatDelta,
    summary:
      revised.revisionDeltaNote ||
      revised.summary ||
      'Revised merit list supersedes prior notice.',
  };
}

/**
 * Inspect changed eligibility rules across academic cycles or corrigenda.
 */
export function buildEligibilityRuleDiff(record) {
  const rules = record?.eligibilityRules;
  if (!rules) return { hasRuleChanges: false, changes: [] };
  return {
    hostelId: record.id,
    hostelName: record.hostelName,
    academicYear: record.academicYear,
    hasRuleChanges: Boolean(rules.hasRuleChanges && rules.changedRules?.length),
    changes: (rules.changedRules || []).map((c) => ({
      ...c,
      sourceAuthorityName: record.sourceAuthority?.name || '',
    })),
  };
}

/**
 * Assess academic-year rollover readiness and warnings across records.
 */
export function assessAcademicYearRollover(records, targetAcademicYear = '2026-27') {
  return (records || []).map((record) => {
    const meta =
      ROLLOVER_STATUS_META[record.rolloverStatus] || ROLLOVER_STATUS_META.active_cycle;
    const isPriorOrPending =
      record.rolloverStatus === ROLLOVER_STATUSES.ARCHIVED_PRIOR_YEAR ||
      record.rolloverStatus === ROLLOVER_STATUSES.NEW_CYCLE_PENDING_NOTICE ||
      record.academicYear !== targetAcademicYear;

    return {
      hostelId: record.id,
      hostelName: record.hostelName,
      recordedAcademicYear: record.academicYear,
      targetAcademicYear,
      rolloverStatus: record.rolloverStatus,
      rolloverLabel: meta.label,
      requiresRolloverCaution: isPriorOrPending || record.rolloverStatus === ROLLOVER_STATUSES.ROLLOVER_TRANSITION,
      blocksActiveComparison:
        record.rolloverStatus === ROLLOVER_STATUSES.NEW_CYCLE_PENDING_NOTICE ||
        record.rolloverStatus === ROLLOVER_STATUSES.ARCHIVED_PRIOR_YEAR ||
        !record.officialDataAvailable,
      summary: record.rolloverSummary || meta.description,
    };
  });
}

/**
 * Build a scenario-specific checklist and privacy-safe clarification memo
 * for contacting the competent office.
 */
export function buildClarificationChecklist({
  record,
  scenarioId = 'waitlist_gap',
  checkedStepIndices = [],
  userQuestionNote = '',
}) {
  const scenario =
    CLARIFICATION_SCENARIOS.find((s) => s.id === scenarioId) || CLARIFICATION_SCENARIOS[0];
  const checkedSet = new Set(checkedStepIndices);
  const steps = scenario.steps.map((text, index) => ({
    index,
    text,
    checked: checkedSet.has(index),
  }));
  const checkedItems = steps.filter((s) => s.checked).map((s) => s.text);
  const { sanitized: cleanQuestion, hadSensitiveData, redactions } = redactSensitiveText(
    userQuestionNote
  );

  const memoText = buildPlainTextClarificationMemo({
    hostelName: record?.hostelName,
    authorityName: record?.sourceAuthority?.name,
    department: record?.sourceAuthority?.department,
    academicYear: record?.academicYear,
    portalUrl: record?.sourceAuthority?.portalUrl,
    scenarioTitle: scenario.label,
    checkedItems,
    userQuestionNote: cleanQuestion,
  });

  return {
    scenario,
    steps,
    completedCount: checkedItems.length,
    totalCount: steps.length,
    memoText,
    hadSensitiveData,
    redactions,
  };
}

/**
 * Neutral summary counters (no predictions, no rankings, no estimates).
 */
export function computeExplorerMetrics(records, options = {}) {
  const list = records || [];
  let publishedWaitlistCount = 0;
  let waitlistGapOrUnpublishedCount = 0;
  let revisedMeritListCount = 0;
  let changedEligibilityCount = 0;
  let rolloverCautionCount = 0;
  let staleCount = 0;

  for (const r of list) {
    if (r.waitlistDisclosureStatus === WAITLIST_DISCLOSURE_STATUSES.PUBLISHED) {
      publishedWaitlistCount += 1;
    } else {
      waitlistGapOrUnpublishedCount += 1;
    }
    if ((r.allocationNotices || []).some((n) => n.noticeType === 'revised_merit_list')) {
      revisedMeritListCount += 1;
    }
    if (r.eligibilityRules?.hasRuleChanges && r.eligibilityRules?.changedRules?.length) {
      changedEligibilityCount += 1;
    }
    if (r.rolloverStatus !== ROLLOVER_STATUSES.ACTIVE_CYCLE) {
      rolloverCautionCount += 1;
    }
    if (computeDisclosureFreshness(r, options).status === 'stale') {
      staleCount += 1;
    }
  }

  return {
    totalPrograms: list.length,
    publishedWaitlistCount,
    waitlistGapOrUnpublishedCount,
    revisedMeritListCount,
    changedEligibilityCount,
    rolloverCautionCount,
    staleCount,
  };
}
