/**
 * @file workspaceEngine.js
 * @description Pure domain engine for the Public Market Trader Licence Fee Revision
 * and Renewal Objection Evidence Workspace (#5509).
 *
 * INVARIANTS:
 * - Never treats an estimated comparison as an official assessment (`isOfficialAssessment: false`).
 * - Keeps local authority rules strictly separate and versioned.
 * - Flags missing schedule pages and conflicting circulars explicitly without guessing rates.
 * - Separates licence renewal, category change, penalty, and arrears clearly.
 * - Reconciles partial payments and uncredited challans.
 * - Generates a numbered document index, chronological follow-up timeline, and redacted exports.
 */

import {
  CONFLICTING_CIRCULARS,
  CORRESPONDENCE_TYPES,
  DOCUMENT_TYPES,
  FEE_COMPONENT_EXPLANATIONS,
  FEE_SCHEDULES,
  LICENCE_CATEGORIES,
  LOCAL_AUTHORITIES,
  NON_OFFICIAL_ASSESSMENT_NOTICE,
  VERIFIED_GRIEVANCE_APPEAL_CHANNELS,
  WORKSPACE_REFERENCE_DATE,
} from './catalog.js';
import {
  escapeCsvCell,
  isVerifiedOfficialGovUrl,
  maskDocumentReference,
  redactCaseForExport,
  redactTextForExport,
  sanitizeExportObject,
} from './privacy.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 86400000;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const parsed = new Date(`${value.trim()}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value.trim();
}

function parseUtcDate(value) {
  if (!isValidIsoDate(value)) return null;
  return new Date(`${value.trim()}T00:00:00Z`);
}

export function inclusiveDaysBetween(startStr, endStr) {
  const start = parseUtcDate(startStr);
  const end = parseUtcDate(endStr);
  if (!start || !end || end < start) return 0;
  return Math.floor((end.getTime() - start.getTime()) / MS_PER_DAY) + 1;
}

export function calendarDaysAfter(baseStr, laterStr) {
  const base = parseUtcDate(baseStr);
  const later = parseUtcDate(laterStr);
  if (!base || !later) return null;
  return Math.floor((later.getTime() - base.getTime()) / MS_PER_DAY);
}

export function addDaysIso(dateStr, days) {
  const base = parseUtcDate(dateStr);
  if (!base || !Number.isFinite(days)) return '';
  const next = new Date(base.getTime() + days * MS_PER_DAY);
  return next.toISOString().slice(0, 10);
}

export function getAuthorityById(authorityId) {
  return LOCAL_AUTHORITIES.find((a) => a.id === authorityId) || null;
}

export function getCategoryById(categoryId) {
  return LICENCE_CATEGORIES.find((c) => c.id === categoryId) || null;
}

export function getSchedulesForAuthority(authorityId) {
  return FEE_SCHEDULES.filter((s) => s.authorityId === authorityId).sort((a, b) =>
    a.effectiveFrom.localeCompare(b.effectiveFrom),
  );
}

export function getVerifiedChannelsForAuthority(authorityId) {
  return VERIFIED_GRIEVANCE_APPEAL_CHANNELS.filter((ch) => ch.authorityId === authorityId).map(
    (ch) => ({
      ...ch,
      hasVerifiedOfficialLink: Boolean(ch.verified && isVerifiedOfficialGovUrl(ch.portalUrl)),
    }),
  );
}

/**
 * Finds all schedules for an authority overlapping a billing period.
 */
export function findOverlappingSchedules(authorityId, periodStart, periodEnd) {
  const schedules = getSchedulesForAuthority(authorityId);
  if (!isValidIsoDate(periodStart) || !isValidIsoDate(periodEnd) || periodEnd < periodStart) {
    return schedules.length > 0 ? [schedules[schedules.length - 1]] : [];
  }
  const overlapping = schedules.filter(
    (s) => s.effectiveFrom <= periodEnd && s.effectiveTo >= periodStart,
  );
  if (overlapping.length > 0) return overlapping;
  return schedules.length > 0 ? [schedules[schedules.length - 1]] : [];
}

/**
 * Detects missing schedule pages and conflicting circulars for an authority/category/period.
 */
export function inspectScheduleAnomalies({
  authorityId,
  categoryId,
  periodStart,
  periodEnd,
  customMissingPagesNote = '',
  customConflictingCircularRef = '',
} = {}) {
  const schedules = findOverlappingSchedules(authorityId, periodStart, periodEnd);
  const missingScheduleAlerts = [];

  for (const sched of schedules) {
    const rate = categoryId ? sched.ratesByCategory?.[categoryId] : null;
    const hasMissingPages =
      sched.scheduleCompleteness !== 'complete' ||
      (Array.isArray(sched.missingPages) && sched.missingPages.length > 0) ||
      Boolean(rate?.missingPageRef);

    if (hasMissingPages) {
      missingScheduleAlerts.push({
        scheduleId: sched.id,
        scheduleVersion: sched.scheduleVersion,
        circularRef: sched.circularRef,
        scheduleCompleteness: sched.scheduleCompleteness,
        missingPages: sched.missingPages || [],
        categoryMissingRef: rate?.missingPageRef || null,
        message: `Published extract ${sched.circularRef} (${sched.scheduleVersion}) is missing pages (${(sched.missingPages || []).join('; ') || rate?.missingPageRef || 'partial extract'}). Do not treat absent slabs as zero or approved.`,
      });
    }
  }

  if (String(customMissingPagesNote || '').trim()) {
    missingScheduleAlerts.push({
      scheduleId: 'user-noted-missing-page',
      scheduleVersion: 'Trader-noted extract gap',
      circularRef: 'Attached notice-board / PDF extract',
      scheduleCompleteness: 'partial',
      missingPages: [String(customMissingPagesNote).trim()],
      categoryMissingRef: null,
      message: `Trader flagged missing schedule page(s): ${String(customMissingPagesNote).trim()}.`,
    });
  }

  const conflictingCirculars = CONFLICTING_CIRCULARS.filter((c) => {
    if (c.authorityId !== authorityId) return false;
    if (categoryId && Array.isArray(c.affectedCategories) && !c.affectedCategories.includes(categoryId)) {
      return false;
    }
    return true;
  }).map((c) => ({
    ...c,
    resolutionStatus: 'unresolved_conflict',
  }));

  const trimmedCustomConflict = String(customConflictingCircularRef || '').trim();
  if (
    trimmedCustomConflict &&
    !conflictingCirculars.some(
      (c) =>
        c.circularA.ref.toLowerCase() === trimmedCustomConflict.toLowerCase() ||
        c.circularB.ref.toLowerCase() === trimmedCustomConflict.toLowerCase(),
    )
  ) {
    conflictingCirculars.push({
      id: `user-conflict-${trimmedCustomConflict}`,
      authorityId,
      affectedCategories: categoryId ? [categoryId] : [],
      effectiveWindow: periodStart && periodEnd ? `${periodStart} to ${periodEnd}` : 'Current billing period',
      circularA: {
        ref: schedules[schedules.length - 1]?.circularRef || 'Primary Published Schedule',
        title: 'Main Published Fee Schedule',
        statedRule: 'Schedule rate published on official municipal portal.',
        sourceUrl: getAuthorityById(authorityId)?.officialPortalUrl || '',
      },
      circularB: {
        ref: trimmedCustomConflict,
        title: 'Cited Zone / Demand Circular',
        statedRule: 'Cited in demand notice; verify whether officially notified and not superseded.',
        sourceUrl: '',
      },
      conflictSummary: `Demand cites circular "${trimmedCustomConflict}", which differs from the primary catalogued schedule.`,
      verificationGuidance: 'Request certified copies of both circulars and confirm effective dates in writing.',
      resolutionStatus: 'unresolved_conflict',
    });
  }

  return {
    missingScheduleAlerts,
    conflictingCirculars,
    hasMissingPages: missingScheduleAlerts.length > 0,
    hasConflictingCirculars: conflictingCirculars.length > 0,
  };
}

/**
 * Compares official fee schedules across licence categories and effective periods
 * for a single versioned local authority, including estimated mid-year splits.
 *
 * Strictly guarantees `isOfficialAssessment: false`.
 */
export function compareOfficialSchedules({
  authorityId,
  categoryId = LICENCE_CATEGORIES[0].id,
  periodStart = '2025-04-01',
  periodEnd = '2026-03-31',
} = {}) {
  const authority = getAuthorityById(authorityId);
  if (!authority) {
    return {
      ok: false,
      isOfficialAssessment: false,
      comparisonBasis: 'estimated_reference_only',
      officialAssessmentDisclaimer: NON_OFFICIAL_ASSESSMENT_NOTICE,
      error: 'Unknown local authority.',
      schedules: [],
      categoryMatrix: [],
      midYearSplitEstimate: null,
    };
  }

  const allSchedules = getSchedulesForAuthority(authorityId);
  const overlapping = findOverlappingSchedules(authorityId, periodStart, periodEnd);
  const baselineSchedule = overlapping[0] || allSchedules[0] || null;
  const latestSchedule = overlapping[overlapping.length - 1] || allSchedules[allSchedules.length - 1] || null;

  // Build cross-category comparison across prior vs latest schedule in this authority
  const priorSchedule =
    allSchedules.find((s) => s.id === latestSchedule?.supersedesScheduleId) ||
    (allSchedules.length > 1 ? allSchedules[allSchedules.length - 2] : baselineSchedule);

  const categoryMatrix = LICENCE_CATEGORIES.map((cat) => {
    const priorRate = priorSchedule?.ratesByCategory?.[cat.id] || null;
    const currentRate = latestSchedule?.ratesByCategory?.[cat.id] || null;
    const priorFee = typeof priorRate?.annualRenewalInr === 'number' ? priorRate.annualRenewalInr : null;
    const currentFee = typeof currentRate?.annualRenewalInr === 'number' ? currentRate.annualRenewalInr : null;
    const deltaInr = priorFee !== null && currentFee !== null ? currentFee - priorFee : null;
    const pctChange =
      priorFee && currentFee !== null ? Math.round(((currentFee - priorFee) / priorFee) * 1000) / 10 : null;

    return {
      categoryId: cat.id,
      code: cat.code,
      label: cat.label,
      priorScheduleVersion: priorSchedule?.scheduleVersion || 'N/A',
      priorAnnualFeeInr: priorFee,
      currentScheduleVersion: latestSchedule?.scheduleVersion || 'N/A',
      currentAnnualFeeInr: currentFee,
      categoryChangeFeeInr:
        typeof currentRate?.categoryChangeInr === 'number' ? currentRate.categoryChangeInr : null,
      deltaInr,
      pctChange,
      missingPageRef: currentRate?.missingPageRef || null,
      isSelectedCategory: cat.id === categoryId,
    };
  });

  // Compute mid-year split comparison when multiple schedules overlap the billing period
  const totalPeriodDays = inclusiveDaysBetween(periodStart, periodEnd);
  const spansMidYearRevision = overlapping.length > 1 && totalPeriodDays > 0;

  let segments = [];
  let hasUnavailableSegmentRate = false;

  if (totalPeriodDays > 0 && overlapping.length > 0) {
    segments = overlapping.map((sched) => {
      const segStart = sched.effectiveFrom > periodStart ? sched.effectiveFrom : periodStart;
      const segEnd = sched.effectiveTo < periodEnd ? sched.effectiveTo : periodEnd;
      const days = inclusiveDaysBetween(segStart, segEnd);
      const rate = sched.ratesByCategory?.[categoryId];
      const annualRate = typeof rate?.annualRenewalInr === 'number' ? rate.annualRenewalInr : null;
      if (annualRate === null) {
        hasUnavailableSegmentRate = true;
      }
      const estimatedSegmentFeeInr =
        annualRate !== null && days > 0
          ? Math.round((annualRate * days) / totalPeriodDays)
          : null;

      return {
        scheduleId: sched.id,
        scheduleVersion: sched.scheduleVersion,
        circularRef: sched.circularRef,
        isMidYearRevision: Boolean(sched.isMidYearRevision),
        segmentStart: segStart,
        segmentEnd: segEnd,
        days,
        totalPeriodDays,
        publishedAnnualRateInr: annualRate,
        estimatedSegmentFeeInr,
        scheduleCompleteness: sched.scheduleCompleteness,
        missingPages: sched.missingPages || [],
      };
    });
  }

  const estimatedSplitFeeInr =
    !hasUnavailableSegmentRate && segments.length > 0
      ? segments.reduce((sum, seg) => sum + (seg.estimatedSegmentFeeInr || 0), 0)
      : null;

  const firstAnnual = segments[0]?.publishedAnnualRateInr ?? null;
  const lastAnnual = segments[segments.length - 1]?.publishedAnnualRateInr ?? null;

  const midYearSplitEstimate = {
    isEstimate: true,
    isOfficialAssessment: false,
    comparisonBasis: 'estimated_reference_only',
    spansMidYearRevision,
    hasUnavailableSegmentRate,
    totalPeriodDays,
    segments,
    estimatedSplitFeeInr,
    fullPreRevisionRateInr: firstAnnual,
    fullPostRevisionRateInr: lastAnnual,
    estimatedDifferenceVsFullRevisedInr:
      estimatedSplitFeeInr !== null && lastAnnual !== null
        ? lastAnnual - estimatedSplitFeeInr
        : null,
    note: spansMidYearRevision
      ? 'This billing period spans a mid-year schedule revision. The pro-rata split shown is an estimated reference only (not an official municipal assessment); confirm whether your authority applies pro-rata splitting, filing-date rate, or notice-date rate.'
      : 'Single schedule covers the selected period. Figures remain an estimated reference comparison, not an official municipal assessment.',
  };

  return {
    ok: true,
    isOfficialAssessment: false,
    assessmentAuthorityStatus: 'ESTIMATED_COMPARISON_NOT_OFFICIAL_ASSESSMENT',
    comparisonBasis: 'estimated_reference_only',
    officialAssessmentDisclaimer: NON_OFFICIAL_ASSESSMENT_NOTICE,
    authority,
    rulesetVersion: authority.rulesetVersion,
    priorRulesetVersion: authority.priorRulesetVersion,
    schedules: allSchedules,
    overlappingSchedules: overlapping,
    baselineSchedule,
    latestSchedule,
    categoryMatrix,
    midYearSplitEstimate,
  };
}

/**
 * Computes late renewal metrics and a schedule-derived reference penalty ceiling
 * (strictly non-official comparison).
 */
function evaluateLateRenewal({
  authority,
  schedule,
  categoryId,
  renewalDueDate,
  renewalFilingDate,
  baseReferenceFeeInr,
  demandedPenaltyInr,
  conflictingCirculars,
}) {
  const graceDays = authority?.gracePeriodDays ?? 0;
  const graceExpiryDate = renewalDueDate ? addDaysIso(renewalDueDate, graceDays) : '';
  const daysPastDue =
    renewalDueDate && renewalFilingDate
      ? calendarDaysAfter(renewalDueDate, renewalFilingDate)
      : null;

  const isPastDueDate = daysPastDue !== null && daysPastDue > 0;
  const daysPastGrace =
    daysPastDue !== null ? Math.max(0, daysPastDue - graceDays) : null;
  const isLateAfterGrace = daysPastGrace !== null && daysPastGrace > 0;

  let completedOverdueMonths = 0;
  if (isLateAfterGrace) {
    completedOverdueMonths = Math.max(1, Math.ceil(daysPastGrace / 30));
  }

  const rate = schedule?.ratesByCategory?.[categoryId];
  const monthlyPct =
    typeof rate?.maxLateRateMonthlyPct === 'number'
      ? rate.maxLateRateMonthlyPct
      : authority?.lateFeeRule?.ratePercentPerMonth ?? 0;
  const flatFee = authority?.lateFeeRule?.flatFeeInr || 0;
  const maxCapPct = authority?.lateFeeRule?.maxCapPercent ?? 100;

  let estimatedReferencePenaltyCeilingInr = null;
  if (isLateAfterGrace && typeof baseReferenceFeeInr === 'number') {
    const rawPctAmount = (baseReferenceFeeInr * monthlyPct * completedOverdueMonths) / 100;
    const cappedPctAmount = Math.min(rawPctAmount, (baseReferenceFeeInr * maxCapPct) / 100);
    estimatedReferencePenaltyCeilingInr = Math.round(flatFee + cappedPctAmount);
  } else if (daysPastDue !== null && !isLateAfterGrace) {
    estimatedReferencePenaltyCeilingInr = 0;
  }

  const penaltyConflict = conflictingCirculars.some((c) =>
    /penalty|grace|late/i.test(`${c.conflictSummary} ${c.circularA.statedRule} ${c.circularB.statedRule}`),
  );

  return {
    gracePeriodDays: graceDays,
    graceExpiryDate,
    daysPastDue,
    daysPastGrace,
    isPastDueDate,
    isLateAfterGrace,
    completedOverdueMonths,
    monthlyRatePctReference: monthlyPct,
    flatFeeReferenceInr: flatFee,
    estimatedReferencePenaltyCeilingInr,
    demandedPenaltyInr,
    penaltyExceedsEstimatedCeiling:
      estimatedReferencePenaltyCeilingInr !== null &&
      demandedPenaltyInr > estimatedReferencePenaltyCeilingInr,
    penaltyImposedWithinGrace:
      daysPastDue !== null && !isLateAfterGrace && demandedPenaltyInr > 0,
    hasPenaltyCircularConflict: penaltyConflict,
    isOfficialAssessment: false,
  };
}

/**
 * Evaluates a trader case: schedule comparison, mid-year split estimate, category dispute,
 * late renewal, partial payment reconciliation, missing pages, conflicting circulars,
 * document index, and follow-up chronology.
 */
export function evaluateTraderAssessment(
  caseRecord = {},
  referenceDate = WORKSPACE_REFERENCE_DATE,
) {
  const authority = getAuthorityById(caseRecord.authorityId) || LOCAL_AUTHORITIES[0];
  const claimedCategoryId = caseRecord.claimedCategoryId || LICENCE_CATEGORIES[0].id;
  const assessmentCategoryId = caseRecord.assessmentCategoryId || claimedCategoryId;
  const periodStart = caseRecord.periodStart || '2025-04-01';
  const periodEnd = caseRecord.periodEnd || '2026-03-31';

  const scheduleComparison = compareOfficialSchedules({
    authorityId: authority.id,
    categoryId: claimedCategoryId,
    periodStart,
    periodEnd,
  });

  const billedCategoryComparison =
    assessmentCategoryId !== claimedCategoryId
      ? compareOfficialSchedules({
          authorityId: authority.id,
          categoryId: assessmentCategoryId,
          periodStart,
          periodEnd,
        })
      : scheduleComparison;

  const notice = caseRecord.renewalNotice || {};
  const anomalies = inspectScheduleAnomalies({
    authorityId: authority.id,
    categoryId: assessmentCategoryId,
    periodStart,
    periodEnd,
    customMissingPagesNote: notice.missingPagesNoted,
    customConflictingCircularRef: notice.conflictingCircularRef,
  });

  // Also check anomalies for claimed category if different
  if (claimedCategoryId !== assessmentCategoryId) {
    const claimedAnomalies = inspectScheduleAnomalies({
      authorityId: authority.id,
      categoryId: claimedCategoryId,
      periodStart,
      periodEnd,
    });
    for (const alert of claimedAnomalies.missingScheduleAlerts) {
      if (!anomalies.missingScheduleAlerts.some((a) => a.scheduleId === alert.scheduleId)) {
        anomalies.missingScheduleAlerts.push(alert);
        anomalies.hasMissingPages = true;
      }
    }
  }

  const demandedBaseRenewalInr = Math.max(0, Number(notice.demandedBaseRenewalInr) || 0);
  const demandedCategoryChangeInr = Math.max(0, Number(notice.demandedCategoryChangeInr) || 0);
  const demandedPenaltyInr = Math.max(0, Number(notice.demandedPenaltyInr) || 0);
  const demandedArrearsInr = Math.max(0, Number(notice.demandedArrearsInr) || 0);
  const totalDemandedInr =
    demandedBaseRenewalInr +
    demandedCategoryChangeInr +
    demandedPenaltyInr +
    demandedArrearsInr;

  const claimedReferenceRenewalInr =
    scheduleComparison.midYearSplitEstimate?.estimatedSplitFeeInr ?? null;
  const assessedCategoryScheduleRateInr =
    billedCategoryComparison.midYearSplitEstimate?.estimatedSplitFeeInr ?? null;

  const hasCategoryDispute = claimedCategoryId !== assessmentCategoryId;
  const categoryDisputeDeltaInr =
    hasCategoryDispute &&
    claimedReferenceRenewalInr !== null &&
    assessedCategoryScheduleRateInr !== null
      ? assessedCategoryScheduleRateInr - claimedReferenceRenewalInr
      : hasCategoryDispute && claimedReferenceRenewalInr !== null
        ? demandedBaseRenewalInr - claimedReferenceRenewalInr
        : null;

  const lateRenewal = evaluateLateRenewal({
    authority,
    schedule: scheduleComparison.latestSchedule,
    categoryId: claimedCategoryId,
    renewalDueDate: caseRecord.renewalDueDate,
    renewalFilingDate: caseRecord.renewalFilingDate,
    baseReferenceFeeInr: claimedReferenceRenewalInr,
    demandedPenaltyInr,
    conflictingCirculars: anomalies.conflictingCirculars,
  });

  // Partial payments & receipt reconciliation
  const receipts = Array.isArray(caseRecord.receipts) ? caseRecord.receipts : [];
  let totalReceiptsPaidInr = 0;
  let creditedReceiptsInr = 0;
  let uncreditedReceiptsInr = 0;
  let partialPaymentCount = 0;
  const paymentsByComponent = {
    licence_renewal: 0,
    category_change: 0,
    penalty: 0,
    arrears: 0,
    unallocated: 0,
  };

  for (const r of receipts) {
    const amount = Math.max(0, Number(r.amountInr) || 0);
    totalReceiptsPaidInr += amount;
    if (r.isPartialPayment) partialPaymentCount += 1;
    if (r.creditedInDemand === false) {
      uncreditedReceiptsInr += amount;
    } else {
      creditedReceiptsInr += amount;
    }
    const comp = Object.prototype.hasOwnProperty.call(paymentsByComponent, r.appliedComponent)
      ? r.appliedComponent
      : 'unallocated';
    paymentsByComponent[comp] += amount;
  }

  const netClaimedAfterAllReceiptsInr = Math.max(0, totalDemandedInr - totalReceiptsPaidInr);
  const netClaimedAfterCreditedOnlyInr = Math.max(0, totalDemandedInr - creditedReceiptsInr);

  // Build explicit discrepancy / objection grounds (strictly non-official flags)
  const discrepancyFlags = [];

  if (
    scheduleComparison.midYearSplitEstimate?.spansMidYearRevision &&
    claimedReferenceRenewalInr !== null &&
    demandedBaseRenewalInr > claimedReferenceRenewalInr
  ) {
    discrepancyFlags.push({
      id: 'mid_year_retroactive_demand',
      severity: 'attention',
      title: 'Mid-Year Revision Applied Beyond Pro-Rata Estimate',
      detail: `Authority notice demands INR ${demandedBaseRenewalInr} for base renewal, whereas an estimated split across pre- and post-revision schedules is INR ${claimedReferenceRenewalInr} (difference: INR ${demandedBaseRenewalInr - claimedReferenceRenewalInr}). Verify effective-date rules on the official circular.`,
    });
  }

  if (hasCategoryDispute) {
    const claimedLabel = getCategoryById(claimedCategoryId)?.label || claimedCategoryId;
    const assessedLabel = getCategoryById(assessmentCategoryId)?.label || assessmentCategoryId;
    discrepancyFlags.push({
      id: 'category_dispute',
      severity: 'attention',
      title: 'Licence Category Mismatch (Category Dispute)',
      detail: `Notice assesses stall as "${assessedLabel}" while trader claims "${claimedLabel}"${categoryDisputeDeltaInr !== null ? ` (estimated rate difference: INR ${categoryDisputeDeltaInr})` : ''}. Separate renewal fee from unverified reclassification.`,
    });
  }

  if (!hasCategoryDispute && demandedCategoryChangeInr > 0) {
    discrepancyFlags.push({
      id: 'unexpected_category_change_fee',
      severity: 'review',
      title: 'Category-Change Fee Billed Without Category Change',
      detail: `Demand includes INR ${demandedCategoryChangeInr} under Category Change even though claimed and assessed licence categories match.`,
    });
  }

  if (anomalies.hasMissingPages) {
    discrepancyFlags.push({
      id: 'missing_schedule_pages',
      severity: 'attention',
      title: 'Missing Schedule Pages Identified',
      detail: `One or more applicable schedule extracts are incomplete (${anomalies.missingScheduleAlerts.map((a) => a.circularRef).join(', ')}). Request complete certified annex pages before accepting demand calculations.`,
    });
  }

  if (anomalies.hasConflictingCirculars) {
    discrepancyFlags.push({
      id: 'conflicting_circulars',
      severity: 'attention',
      title: 'Conflicting Circulars Flagged Side-by-Side',
      detail: `${anomalies.conflictingCirculars.length} circular conflict(s) affect this authority/category. Cite both circulars in your objection without assuming either supersedes the other without written clarification.`,
    });
  }

  if (lateRenewal.penaltyImposedWithinGrace) {
    discrepancyFlags.push({
      id: 'penalty_within_grace',
      severity: 'attention',
      title: 'Penalty Billed Despite Filing Within Grace Window',
      detail: `Filing date (${caseRecord.renewalFilingDate}) falls within ${authority.name}'s ${authority.gracePeriodDays}-day grace window (until ${lateRenewal.graceExpiryDate}), yet INR ${demandedPenaltyInr} penalty was billed.`,
    });
  } else if (lateRenewal.penaltyExceedsEstimatedCeiling) {
    discrepancyFlags.push({
      id: 'late_penalty_exceeds_ceiling',
      severity: 'attention',
      title: 'Late Renewal Penalty Exceeds Published Schedule Reference',
      detail: `Demanded penalty (INR ${demandedPenaltyInr}) exceeds the estimated ${authority.rulesetVersion} reference ceiling (INR ${lateRenewal.estimatedReferencePenaltyCeilingInr} over ${lateRenewal.completedOverdueMonths} overdue month(s)).`,
    });
  }

  if (uncreditedReceiptsInr > 0) {
    discrepancyFlags.push({
      id: 'uncredited_partial_payment',
      severity: 'attention',
      title: 'Uncredited Partial Payment / Challan Omitted from Demand',
      detail: `Recorded receipts include INR ${uncreditedReceiptsInr} marked as NOT credited in the current notice. Request ledger reconciliation under ${authority.name} rules (${authority.partialPaymentAllocationRule}).`,
    });
  }

  const componentBreakdown = [
    {
      componentId: 'licence_renewal',
      label: 'Licence Renewal Fee',
      demandedInr: demandedBaseRenewalInr,
      estimatedReferenceInr: claimedReferenceRenewalInr,
      paidRecordedInr: paymentsByComponent.licence_renewal,
      varianceVsEstimateInr:
        claimedReferenceRenewalInr !== null
          ? demandedBaseRenewalInr - claimedReferenceRenewalInr
          : null,
      explanation: FEE_COMPONENT_EXPLANATIONS[0].meaning,
    },
    {
      componentId: 'category_change',
      label: 'Category / Scope Change Fee',
      demandedInr: demandedCategoryChangeInr,
      estimatedReferenceInr: hasCategoryDispute
        ? scheduleComparison.latestSchedule?.ratesByCategory?.[assessmentCategoryId]
            ?.categoryChangeInr ?? null
        : 0,
      paidRecordedInr: paymentsByComponent.category_change,
      varianceVsEstimateInr: hasCategoryDispute ? demandedCategoryChangeInr : demandedCategoryChangeInr,
      explanation: FEE_COMPONENT_EXPLANATIONS[1].meaning,
    },
    {
      componentId: 'penalty',
      label: 'Late Renewal Penalty',
      demandedInr: demandedPenaltyInr,
      estimatedReferenceInr: lateRenewal.estimatedReferencePenaltyCeilingInr,
      paidRecordedInr: paymentsByComponent.penalty,
      varianceVsEstimateInr:
        lateRenewal.estimatedReferencePenaltyCeilingInr !== null
          ? demandedPenaltyInr - lateRenewal.estimatedReferencePenaltyCeilingInr
          : null,
      explanation: FEE_COMPONENT_EXPLANATIONS[2].meaning,
    },
    {
      componentId: 'arrears',
      label: 'Prior-Period Arrears',
      demandedInr: demandedArrearsInr,
      estimatedReferenceInr: null,
      paidRecordedInr: paymentsByComponent.arrears,
      varianceVsEstimateInr: null,
      explanation: FEE_COMPONENT_EXPLANATIONS[3].meaning,
    },
  ];

  const documentIndex = generateDocumentIndex(caseRecord, {
    scheduleComparison,
    anomalies,
  });

  const chronology = buildFollowUpChronology(caseRecord, {
    authority,
    scheduleComparison,
    lateRenewal,
    referenceDate,
  });

  return {
    isOfficialAssessment: false,
    assessmentAuthorityStatus: 'ESTIMATED_COMPARISON_NOT_OFFICIAL_ASSESSMENT',
    comparisonBasis: 'estimated_reference_only',
    officialAssessmentDisclaimer: NON_OFFICIAL_ASSESSMENT_NOTICE,
    authority,
    rulesetVersion: authority.rulesetVersion,
    priorRulesetVersion: authority.priorRulesetVersion,
    claimedCategory: getCategoryById(claimedCategoryId),
    assessmentCategory: getCategoryById(assessmentCategoryId),
    hasCategoryDispute,
    categoryDisputeDeltaInr,
    scheduleComparison,
    anomalies,
    lateRenewal,
    totals: {
      demandedBaseRenewalInr,
      demandedCategoryChangeInr,
      demandedPenaltyInr,
      demandedArrearsInr,
      totalDemandedInr,
      claimedReferenceRenewalInr,
      totalReceiptsPaidInr,
      creditedReceiptsInr,
      uncreditedReceiptsInr,
      partialPaymentCount,
      netClaimedAfterAllReceiptsInr,
      netClaimedAfterCreditedOnlyInr,
    },
    componentBreakdown,
    discrepancyFlags,
    documentIndex,
    chronology,
    verifiedChannels: getVerifiedChannelsForAuthority(authority.id),
  };
}

/**
 * Builds a numbered, cross-referenced Document Index for the objection bundle.
 */
export function generateDocumentIndex(
  caseRecord = {},
  { scheduleComparison, anomalies } = {},
) {
  const knownNames = [caseRecord.traderName].filter(Boolean);
  const items = [];
  const notice = caseRecord.renewalNotice || {};
  const docsTypeMap = new Map(DOCUMENT_TYPES.map((d) => [d.id, d.label]));

  if (notice.noticeRef || notice.noticeDate || notice.assessmentBasis) {
    items.push({
      docCode: 'DOC-NOTICE-01',
      category: 'Renewal / Demand Notice',
      title: `Municipal Renewal Demand Notice${notice.noticeRef ? ` (${maskDocumentReference(notice.noticeRef)})` : ''}`,
      referenceMasked: maskDocumentReference(notice.noticeRef || 'UNNUMBERED'),
      issueDate: notice.noticeDate || 'Date not entered',
      completenessStatus: notice.missingPagesNoted ? 'partial_pages_noted' : 'logged',
      missingDetail: notice.missingPagesNoted || '',
      verificationNote: notice.assessmentBasis || 'Captured renewal assessment basis.',
    });
  }

  for (const sched of scheduleComparison?.overlappingSchedules || []) {
    const isPartial =
      sched.scheduleCompleteness !== 'complete' || (sched.missingPages || []).length > 0;
    items.push({
      docCode: `DOC-SCH-${sched.id.toUpperCase()}`,
      category: 'Published Fee Schedule',
      title: `${sched.sourceTitle} (${sched.scheduleVersion})`,
      referenceMasked: sched.circularRef,
      issueDate: sched.publishedDate,
      completenessStatus: isPartial ? 'missing_schedule_pages' : 'complete_extract',
      missingDetail: isPartial ? (sched.missingPages || []).join('; ') : '',
      verificationNote: `Effective ${sched.effectiveFrom} to ${sched.effectiveTo}; verified ${sched.verifiedDate}`,
    });
  }

  for (const conflict of anomalies?.conflictingCirculars || []) {
    items.push({
      docCode: `DOC-CONF-${conflict.id.toUpperCase()}`,
      category: 'Conflicting Circular Pair',
      title: `Conflict: ${conflict.circularA.ref} vs ${conflict.circularB.ref}`,
      referenceMasked: `${conflict.circularA.ref} / ${conflict.circularB.ref}`,
      issueDate: conflict.effectiveWindow,
      completenessStatus: 'conflicting_circular',
      missingDetail: conflict.conflictSummary,
      verificationNote: conflict.verificationGuidance,
    });
  }

  for (const [idx, receipt] of (caseRecord.receipts || []).entries()) {
    items.push({
      docCode: `DOC-RCPT-${String(idx + 1).padStart(2, '0')}`,
      category: receipt.isPartialPayment ? 'Partial Payment Receipt' : 'Fee Receipt / Challan',
      title: `${receipt.paymentMode || 'Municipal Challan'} — INR ${Math.max(0, Number(receipt.amountInr) || 0)}`,
      referenceMasked: maskDocumentReference(receipt.receiptRef),
      issueDate: receipt.paymentDate || 'Date not entered',
      completenessStatus:
        receipt.creditedInDemand === false ? 'uncredited_in_demand' : 'credited',
      missingDetail:
        receipt.creditedInDemand === false
          ? 'Paid receipt not reflected in demand notice'
          : '',
      verificationNote: redactTextForExport(receipt.notes || receipt.appliedComponent || '', { knownPersonalNames: knownNames }),
    });
  }

  const corrTypeMap = new Map(CORRESPONDENCE_TYPES.map((t) => [t.id, t.label]));
  for (const [idx, corr] of (caseRecord.correspondence || []).entries()) {
    items.push({
      docCode: `DOC-CORR-${String(idx + 1).padStart(2, '0')}`,
      category: corrTypeMap.get(corr.type) || 'Objection Correspondence',
      title: `${corr.authorityDesk || 'Market Licensing Desk'} — ${corr.status || 'Logged'}`,
      referenceMasked: maskDocumentReference(corr.referenceNo || 'DIARY-PENDING'),
      issueDate: corr.date || 'Date not entered',
      completenessStatus: 'correspondence_logged',
      missingDetail: '',
      verificationNote: redactTextForExport(corr.summary || '', { knownPersonalNames: knownNames }),
    });
  }

  for (const [idx, doc] of (caseRecord.extraDocuments || []).entries()) {
    items.push({
      docCode: `DOC-EVID-${String(idx + 1).padStart(2, '0')}`,
      category: docsTypeMap.get(doc.docType) || doc.docType || 'Supporting Evidence',
      title: redactTextForExport(doc.title || `Supporting Document ${idx + 1}`, { knownPersonalNames: knownNames }),
      referenceMasked: maskDocumentReference(doc.referenceNo || 'UNREF'),
      issueDate: doc.issueDate || 'Date not entered',
      completenessStatus: String(doc.pagesMissing || '').trim()
        ? 'missing_schedule_pages'
        : 'logged',
      missingDetail: redactTextForExport(doc.pagesMissing || '', { knownPersonalNames: knownNames }),
      verificationNote: redactTextForExport(doc.notes || '', { knownPersonalNames: knownNames }),
    });
  }

  return items.map((item, idx) => ({
    indexNo: idx + 1,
    ...item,
  }));
}

/**
 * Generates a sorted chronological timeline and recommended next follow-up steps.
 */
export function buildFollowUpChronology(
  caseRecord = {},
  { authority, scheduleComparison, lateRenewal, referenceDate = WORKSPACE_REFERENCE_DATE } = {},
) {
  const knownNames = [caseRecord.traderName].filter(Boolean);
  const events = [];

  if (isValidIsoDate(caseRecord.periodStart)) {
    events.push({
      date: caseRecord.periodStart,
      stage: 'Billing Period',
      title: `Billing period starts (${caseRecord.periodStart} to ${caseRecord.periodEnd || 'end'})`,
      detail: `Authority ruleset ${authority?.rulesetVersion || ''}`,
      sourceLayer: 'official_or_schedule',
    });
  }

  for (const sched of scheduleComparison?.overlappingSchedules || []) {
    if (sched.isMidYearRevision && isValidIsoDate(sched.effectiveFrom)) {
      events.push({
        date: sched.effectiveFrom,
        stage: 'Schedule Revision',
        title: `Mid-year schedule ${sched.scheduleVersion} took effect (${sched.circularRef})`,
        detail: `Published ${sched.publishedDate}; completeness: ${sched.scheduleCompleteness}`,
        sourceLayer: 'official_or_schedule',
      });
    }
  }

  const notice = caseRecord.renewalNotice || {};
  if (isValidIsoDate(notice.noticeDate)) {
    events.push({
      date: notice.noticeDate,
      stage: 'Renewal Notice',
      title: `Demand / renewal notice issued (${maskDocumentReference(notice.noticeRef || 'Notice')})`,
      detail: redactTextForExport(notice.assessmentBasis || 'Assessment notice received.', { knownPersonalNames: knownNames }),
      sourceLayer: 'trader_evidence',
    });
  }

  if (isValidIsoDate(caseRecord.renewalDueDate)) {
    events.push({
      date: caseRecord.renewalDueDate,
      stage: 'Renewal Due Date',
      title: 'Scheduled renewal due date',
      detail: lateRenewal?.graceExpiryDate
        ? `Authority grace period runs ${lateRenewal.gracePeriodDays} day(s) until ${lateRenewal.graceExpiryDate}.`
        : 'Check authority grace-period circular.',
      sourceLayer: 'official_or_schedule',
    });
  }

  for (const receipt of caseRecord.receipts || []) {
    if (isValidIsoDate(receipt.paymentDate)) {
      events.push({
        date: receipt.paymentDate,
        stage: receipt.isPartialPayment ? 'Partial Payment' : 'Payment Receipt',
        title: `Paid INR ${Math.max(0, Number(receipt.amountInr) || 0)} (${maskDocumentReference(receipt.receiptRef)})`,
        detail: `${receipt.creditedInDemand === false ? 'NOT YET CREDITED in notice. ' : ''}${redactTextForExport(receipt.notes || '', { knownPersonalNames: knownNames })}`.trim(),
        sourceLayer: 'trader_evidence',
      });
    }
  }

  if (isValidIsoDate(caseRecord.renewalFilingDate)) {
    events.push({
      date: caseRecord.renewalFilingDate,
      stage: 'Renewal Filing',
      title: 'Renewal / fee filing date recorded',
      detail: lateRenewal?.isLateAfterGrace
        ? `${lateRenewal.daysPastGrace} day(s) past grace period (${lateRenewal.completedOverdueMonths} overdue month(s) reference).`
        : 'Filed on or within grace window.',
      sourceLayer: 'trader_evidence',
    });
  }

  const corrTypeMap = new Map(CORRESPONDENCE_TYPES.map((t) => [t.id, t.label]));
  for (const corr of caseRecord.correspondence || []) {
    if (isValidIsoDate(corr.date)) {
      events.push({
        date: corr.date,
        stage: corrTypeMap.get(corr.type) || 'Correspondence',
        title: `${corr.authorityDesk || 'Licensing Desk'} (${maskDocumentReference(corr.referenceNo || 'Ref')})`,
        detail: redactTextForExport(
          `${corr.summary || ''}${corr.responseDueDate ? ` [Follow-up due: ${corr.responseDueDate}]` : ''}`,
          { knownPersonalNames: knownNames },
        ),
        sourceLayer: 'trader_evidence',
      });
    }
  }

  events.sort((a, b) => a.date.localeCompare(b.date));

  // Build actionable next follow-up checkpoints
  const channels = authority ? getVerifiedChannelsForAuthority(authority.id) : [];
  const nextActions = [];
  const lastCorr = (caseRecord.correspondence || [])
    .filter((c) => isValidIsoDate(c.responseDueDate))
    .sort((a, b) => b.responseDueDate.localeCompare(a.responseDueDate))[0];

  if (lastCorr) {
    const overdueFollowUp = lastCorr.responseDueDate < referenceDate;
    nextActions.push({
      id: 'followup-correspondence-deadline',
      priority: overdueFollowUp ? 'high' : 'normal',
      title: overdueFollowUp
        ? `Follow-up window (${lastCorr.responseDueDate}) elapsed — escalate with diary ref ${maskDocumentReference(lastCorr.referenceNo)}`
        : `Track authority reply before ${lastCorr.responseDueDate}`,
      targetChannel: channels[1]?.officeName || channels[0]?.officeName || 'Official Grievance Portal',
      portalUrl: channels[1]?.portalUrl || channels[0]?.portalUrl || '',
    });
  } else {
    nextActions.push({
      id: 'followup-file-objection',
      priority: 'normal',
      title: 'Submit written objection with Document Index & obtain stamped diary/acknowledgement number',
      targetChannel: channels[0]?.officeName || 'Local Market Licensing Desk',
      portalUrl: channels[0]?.portalUrl || '',
    });
  }

  return {
    events,
    nextActions,
  };
}

/**
 * Generates TXT, JSON, and CSV exports with strict redaction of personal,
 * bank, and tax identifiers, plus formula-injection safety.
 */
export function buildRedactedExports(
  caseRecord = {},
  referenceDate = WORKSPACE_REFERENCE_DATE,
) {
  const safeCase = redactCaseForExport(caseRecord);
  const evaluation = evaluateTraderAssessment(caseRecord, referenceDate);
  const knownNames = [caseRecord.traderName].filter(Boolean);

  const lines = [
    'PUBLIC MARKET TRADER LICENCE FEE REVISION & RENEWAL OBJECTION EVIDENCE BRIEF',
    '============================================================================',
    `Case Reference: ${safeCase.caseId}`,
    `Assessment Notice: ${NON_OFFICIAL_ASSESSMENT_NOTICE}`,
    `Privacy Notice: ${safeCase.redactionNotice}`,
    `Local Authority: ${evaluation.authority.name} (${evaluation.authority.city}, ${evaluation.authority.state})`,
    `Authority Ruleset Version: ${evaluation.rulesetVersion} (Prior: ${evaluation.priorRulesetVersion})`,
    `Stall / Bay Label: ${safeCase.stallLabel || 'Not specified'}`,
    `Claimed Licence Category: ${evaluation.claimedCategory?.label || safeCase.claimedCategoryId}`,
    `Assessed Category on Notice: ${evaluation.assessmentCategory?.label || safeCase.assessmentCategoryId}`,
    `Billing Period: ${safeCase.periodStart} to ${safeCase.periodEnd}`,
    `Renewal Due Date: ${safeCase.renewalDueDate || 'Not entered'} | Filing Date: ${safeCase.renewalFilingDate || 'Not entered'}`,
    `Trader Reference: ${safeCase.traderName}`,
    '',
    '1. FOUR-PART FEE COMPONENT SEPARATION (ESTIMATED COMPARISON — NOT OFFICIAL ASSESSMENT)',
    '---------------------------------------------------------------------------------------',
  ];

  for (const row of evaluation.componentBreakdown) {
    const estText =
      row.estimatedReferenceInr !== null ? `INR ${row.estimatedReferenceInr}` : 'Requires authority verification';
    lines.push(
      `- ${row.label}: Demanded INR ${row.demandedInr} | Reference Estimate: ${estText} | Recorded Payments: INR ${row.paidRecordedInr}`,
    );
  }
  lines.push(
    `Total Demanded: INR ${evaluation.totals.totalDemandedInr} | Total Paid Receipts: INR ${evaluation.totals.totalReceiptsPaidInr} (Uncredited: INR ${evaluation.totals.uncreditedReceiptsInr}) | Net After All Receipts: INR ${evaluation.totals.netClaimedAfterAllReceiptsInr}`,
  );

  lines.push('', '2. SCHEDULE COMPLETENESS, MID-YEAR CHANGES & CONFLICTING CIRCULARS', '-------------------------------------------------------------------');
  if (evaluation.scheduleComparison.midYearSplitEstimate?.spansMidYearRevision) {
    const split = evaluation.scheduleComparison.midYearSplitEstimate;
    lines.push(
      `Mid-Year Split Estimate (NON-OFFICIAL REFERENCE): INR ${split.estimatedSplitFeeInr ?? 'Incomplete pages'} across ${split.segments.length} schedule segments.`,
    );
    for (const seg of split.segments) {
      lines.push(
        `  * ${seg.scheduleVersion} (${seg.circularRef}): ${seg.segmentStart} to ${seg.segmentEnd} (${seg.days}/${seg.totalPeriodDays} days) -> Annual Rate: ${seg.publishedAnnualRateInr !== null ? `INR ${seg.publishedAnnualRateInr}` : 'Missing Page'} | Est. Segment: ${seg.estimatedSegmentFeeInr !== null ? `INR ${seg.estimatedSegmentFeeInr}` : 'Missing'}`,
      );
    }
  }
  if (evaluation.anomalies.missingScheduleAlerts.length === 0) {
    lines.push('Missing Schedule Pages: None flagged in overlapping schedules.');
  } else {
    for (const alert of evaluation.anomalies.missingScheduleAlerts) {
      lines.push(`Missing Schedule Pages [${alert.circularRef}]: ${alert.message}`);
    }
  }
  if (evaluation.anomalies.conflictingCirculars.length === 0) {
    lines.push('Conflicting Circulars: None flagged.');
  } else {
    for (const conf of evaluation.anomalies.conflictingCirculars) {
      lines.push(
        `Conflicting Circulars: ${conf.circularA.ref} vs ${conf.circularB.ref} — ${conf.conflictSummary}`,
      );
    }
  }

  lines.push('', '3. DOCUMENT INDEX (REDACTED)', '----------------------------');
  for (const doc of evaluation.documentIndex) {
    lines.push(
      `${doc.indexNo}. [${doc.docCode}] ${doc.category} — ${doc.title} | Ref: ${doc.referenceMasked} | Date: ${doc.issueDate} | Status: ${doc.completenessStatus}${doc.missingDetail ? ` | Note: ${doc.missingDetail}` : ''}`,
    );
  }

  lines.push('', '4. FOLLOW-UP CHRONOLOGY', '-----------------------');
  for (const ev of evaluation.chronology.events) {
    lines.push(`- ${ev.date} [${ev.stage}] ${ev.title} — ${ev.detail}`);
  }

  lines.push('', '5. VERIFIED OFFICIAL GRIEVANCE & APPEAL CHANNELS', '------------------------------------------------');
  for (const ch of evaluation.verifiedChannels) {
    lines.push(
      `- [${ch.hasVerifiedOfficialLink ? 'VERIFIED OFFICIAL' : 'UNVERIFIED'}] ${ch.officeName} (${ch.appealLevel}) | Portal: ${ch.portalUrl} | Verified: ${ch.lastVerified}`,
    );
  }

  const textExport = redactTextForExport(lines.join('\n'), { knownPersonalNames: knownNames });

  const jsonPayload = sanitizeExportObject(
    {
      schemaVersion: '1.0.0',
      exportedAt: referenceDate,
      isOfficialAssessment: false,
      assessmentAuthorityStatus: evaluation.assessmentAuthorityStatus,
      officialAssessmentDisclaimer: NON_OFFICIAL_ASSESSMENT_NOTICE,
      authority: {
        id: evaluation.authority.id,
        name: evaluation.authority.name,
        rulesetVersion: evaluation.rulesetVersion,
        priorRulesetVersion: evaluation.priorRulesetVersion,
        officialPortalUrl: evaluation.authority.officialPortalUrl,
      },
      caseSummary: safeCase,
      componentBreakdown: evaluation.componentBreakdown,
      totals: evaluation.totals,
      midYearSplitEstimate: evaluation.scheduleComparison.midYearSplitEstimate,
      anomalies: evaluation.anomalies,
      discrepancyFlags: evaluation.discrepancyFlags,
      documentIndex: evaluation.documentIndex,
      chronology: evaluation.chronology,
      verifiedChannels: evaluation.verifiedChannels,
    },
    knownNames,
  );

  const csvRows = [
    ['Section', 'Index/Date', 'Code/Stage', 'Title', 'Reference (Masked)', 'Status', 'Detail'],
    ...evaluation.documentIndex.map((doc) => [
      'DOCUMENT_INDEX',
      String(doc.indexNo),
      doc.docCode,
      doc.title,
      doc.referenceMasked,
      doc.completenessStatus,
      doc.missingDetail || doc.verificationNote,
    ]),
    ...evaluation.chronology.events.map((ev) => [
      'CHRONOLOGY',
      ev.date,
      ev.stage,
      ev.title,
      '',
      ev.sourceLayer,
      ev.detail,
    ]),
  ];

  const csvExport = csvRows
    .map((row) =>
      row
        .map((cell) => escapeCsvCell(redactTextForExport(String(cell ?? ''), { knownPersonalNames: knownNames })))
        .join(','),
    )
    .join('\n');

  return {
    textExport,
    jsonExport: JSON.stringify(jsonPayload, null, 2),
    jsonObject: jsonPayload,
    csvExport,
    redactedCase: safeCase,
  };
}
