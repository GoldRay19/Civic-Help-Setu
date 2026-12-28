/**
 * @file engine.js
 * @description Pure logic for freshness/staleness detection, capacity utilization,
 * mass-balance reconciliation, legacy waste remediation progress, filtering,
 * data-health summaries, jurisdiction routing, and redacted printable draft text (#6477).
 */

import {
  AGING_AFTER_DAYS,
  MASS_BALANCE_TOLERANCE_PCT,
  STALE_AFTER_DAYS,
  STATE_OPTIONS,
} from './catalog.js';
import { redactSwmInput, safeHttpUrl } from './privacy.js';
import { isValidIsoDate } from './schema.js';

const MS_PER_DAY = 86_400_000;

function daysBetween(fromIso, toIso) {
  return Math.floor((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / MS_PER_DAY);
}

/**
 * Evaluates date freshness of a record or official source against asOfDate.
 * @param {{ lastVerifiedAt?: string|null }} item
 * @param {string} asOfDate
 * @returns {{ status: 'fresh'|'aging'|'stale'|'missing'|'future', ageDays: number|null }}
 */
export function evaluateRecordFreshness(item, asOfDate) {
  const checked = item?.lastVerifiedAt;
  if (!checked || !isValidIsoDate(checked) || !isValidIsoDate(asOfDate)) {
    return { status: 'missing', ageDays: null };
  }
  const ageDays = daysBetween(checked, asOfDate);
  if (ageDays < 0) return { status: 'future', ageDays };
  if (ageDays > STALE_AFTER_DAYS) return { status: 'stale', ageDays };
  if (ageDays > AGING_AFTER_DAYS) return { status: 'aging', ageDays };
  return { status: 'fresh', ageDays };
}

function round1(value) {
  return Math.round(value * 10) / 10;
}

/**
 * Computes capacity utilization, mass-balance reconciliation, legacy progress,
 * and plain-language data-quality flags for a facility record.
 * Missing numbers NEVER silently become 0.
 *
 * @param {object} record
 * @param {string} asOfDate
 */
export function computeFacilityMetrics(record, asOfDate) {
  const cap = record?.capacity || {};
  const leg = record?.legacyWaste || {};
  const freshness = evaluateRecordFreshness(record, asOfDate);
  const flags = [];

  const design = typeof cap.designCapacityTpd === 'number' ? cap.designCapacityTpd : null;
  const received = typeof cap.wasteReceivedTpd === 'number' ? cap.wasteReceivedTpd : null;
  const processed = typeof cap.processedTpd === 'number' ? cap.processedTpd : null;
  const rejects = typeof cap.rejectsToLandfillTpd === 'number' ? cap.rejectsToLandfillTpd : null;

  const utilizationPct =
    design !== null && design > 0 && received !== null ? round1((received / design) * 100) : null;
  const overCapacity = utilizationPct !== null && utilizationPct > 100;

  let massBalanceGapTpd = null;
  let massBalanceGapPct = null;
  let massBalanceStatus = 'incomplete';

  if (received !== null && processed !== null && rejects !== null) {
    massBalanceGapTpd = round1(received - (processed + rejects));
    massBalanceGapPct = received > 0 ? round1((Math.abs(massBalanceGapTpd) / received) * 100) : 0;
    if (massBalanceGapTpd < 0 && massBalanceGapPct > MASS_BALANCE_TOLERANCE_PCT) {
      massBalanceStatus = 'over_reported';
    } else if (massBalanceGapPct > MASS_BALANCE_TOLERANCE_PCT) {
      massBalanceStatus = 'unaccounted_gap';
    } else {
      massBalanceStatus = 'balanced';
    }
  }

  const recoveredParts = [cap.compostOutputTpd, cap.rdfOutputTpd, cap.recyclablesOutputTpd].filter(
    (v) => typeof v === 'number',
  );
  const recoveredTotalTpd = recoveredParts.length > 0 ? round1(recoveredParts.reduce((a, b) => a + b, 0)) : null;
  const recoveryRatePct =
    recoveredTotalTpd !== null && received !== null && received > 0
      ? round1((recoveredTotalTpd / received) * 100)
      : null;

  const legacyBaseline = typeof leg.baselineQuantityMt === 'number' ? leg.baselineQuantityMt : null;
  const legacyRemediated = typeof leg.remediatedQuantityMt === 'number' ? leg.remediatedQuantityMt : null;
  const legacyBalanceMt =
    legacyBaseline !== null && legacyRemediated !== null
      ? Math.max(0, round1(legacyBaseline - legacyRemediated))
      : null;
  const legacyProgressPct =
    legacyBaseline !== null && legacyBaseline > 0 && legacyRemediated !== null
      ? round1((legacyRemediated / legacyBaseline) * 100)
      : null;

  const areaTotal = typeof leg.totalAreaAcres === 'number' ? leg.totalAreaAcres : null;
  const areaReclaimed = typeof leg.reclaimedAreaAcres === 'number' ? leg.reclaimedAreaAcres : null;
  const areaReclaimedPct =
    areaTotal !== null && areaTotal > 0 && areaReclaimed !== null
      ? round1((areaReclaimed / areaTotal) * 100)
      : null;

  if (record?.verificationStatus === 'superseded') {
    flags.push({
      code: 'superseded',
      severity: 'info',
      message: 'Superseded by a newer disclosure version; excluded from active totals.',
    });
  }
  if (record?.verificationStatus === 'unavailable' || !safeHttpUrl(record?.sourceUrl)) {
    flags.push({
      code: 'source_unavailable',
      severity: 'danger',
      message: 'Primary source URL is unavailable or missing. Verify directly via ULB/SPCB portal.',
    });
  }
  if (freshness.status === 'stale') {
    flags.push({
      code: 'stale_data',
      severity: 'warning',
      message: `Last verified ${freshness.ageDays} days ago (exceeds ${STALE_AFTER_DAYS}-day threshold).`,
    });
  }
  if (record?.verificationStatus === 'conflicting') {
    flags.push({
      code: 'conflicting_sources',
      severity: 'danger',
      message: 'Conflicting quantities or timelines reported across sources. Both should be checked.',
    });
  }
  if (!record?.periodStart || !record?.periodEnd) {
    flags.push({
      code: 'missing_reporting_period',
      severity: 'warning',
      message: 'Reporting period start/end dates are not disclosed.',
    });
  }
  if (overCapacity) {
    flags.push({
      code: 'over_capacity',
      severity: 'danger',
      message: `Waste received (${received} TPD) exceeds published design capacity (${design} TPD).`,
    });
  }
  if (massBalanceStatus === 'over_reported') {
    flags.push({
      code: 'mass_balance_over_reported',
      severity: 'danger',
      message: `Processed + rejects (${round1(processed + rejects)} TPD) exceed waste received (${received} TPD) by ${Math.abs(massBalanceGapTpd)} TPD.`,
    });
  } else if (massBalanceStatus === 'unaccounted_gap') {
    flags.push({
      code: 'mass_balance_gap',
      severity: 'warning',
      message: `Unaccounted gap of ${massBalanceGapTpd} TPD (${massBalanceGapPct}%) between intake and reported processed + rejects.`,
    });
  } else if (massBalanceStatus === 'incomplete') {
    flags.push({
      code: 'mass_balance_incomplete',
      severity: 'warning',
      message: 'Mass-balance check incomplete because intake, processed, or reject tonnage is missing.',
    });
  }
  if (legacyProgressPct !== null && legacyProgressPct > 100) {
    flags.push({
      code: 'legacy_exceeds_baseline',
      severity: 'warning',
      message: 'Reported legacy waste cleared exceeds baseline quantity — confirm revised survey or units.',
    });
  }
  if (Array.isArray(record?.inspections) && record.inspections.some((i) => i.correctiveStatus === 'open' && !i.followUpDue)) {
    flags.push({
      code: 'missing_inspection_followup',
      severity: 'warning',
      message: 'One or more open inspection findings lack a published follow-up date.',
    });
  }

  const hasWarningOrDanger = flags.some((f) => f.severity === 'warning' || f.severity === 'danger');

  return {
    freshness,
    utilizationPct,
    overCapacity,
    massBalanceGapTpd,
    massBalanceGapPct,
    massBalanceStatus,
    recoveredTotalTpd,
    recoveryRatePct,
    legacyBalanceMt,
    legacyProgressPct,
    areaReclaimedPct,
    flags,
    hasWarningOrDanger,
  };
}

/**
 * Filters facility records by query, locality, type, status, and flagged state.
 * @param {Array<object>} records
 * @param {object} filters
 * @param {string} asOfDate
 */
export function filterRecords(records, filters = {}, asOfDate) {
  const query = String(filters.query || '').trim().toLowerCase();
  const state = filters.state || 'all';
  const district = filters.district || 'all';
  const facilityType = filters.facilityType || 'all';
  const verificationStatus = filters.verificationStatus || 'all';
  const onlyFlagged = Boolean(filters.onlyFlagged);

  return (Array.isArray(records) ? records : []).filter((rec) => {
    if (state !== 'all' && rec.state !== state) return false;
    if (district !== 'all' && rec.district !== district) return false;
    if (facilityType !== 'all' && rec.facilityType !== facilityType) return false;
    if (verificationStatus !== 'all' && rec.verificationStatus !== verificationStatus) return false;
    if (onlyFlagged) {
      const m = computeFacilityMetrics(rec, asOfDate);
      if (!m.hasWarningOrDanger) return false;
    }
    if (query) {
      const haystack = [
        rec.facilityName,
        rec.ulbName,
        rec.department,
        rec.state,
        rec.district,
        rec.zoneOrWard,
        rec.reportingPeriod,
        rec.plainLanguageNote,
        rec.conflictNote,
        rec.missingFieldsNote,
        ...(rec.inspections || []).map((i) => i.summary),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

/**
 * Aggregates high-level monitor metrics across non-superseded active records.
 * @param {Array<object>} records
 * @param {string} asOfDate
 */
export function summarizeMonitorHealth(records, asOfDate) {
  const list = Array.isArray(records) ? records : [];
  const active = list.filter((r) => r.verificationStatus !== 'superseded');

  let designCapacityTpd = 0;
  let hasCapacityValue = false;
  let legacyBaselineMt = 0;
  let legacyRemediatedMt = 0;
  let hasLegacyValue = false;
  let attentionCount = 0;
  let openInspections = 0;
  const byStatus = {};

  for (const rec of list) {
    byStatus[rec.verificationStatus] = (byStatus[rec.verificationStatus] || 0) + 1;
  }

  for (const rec of active) {
    const metrics = computeFacilityMetrics(rec, asOfDate);
    if (typeof rec.capacity?.designCapacityTpd === 'number') {
      designCapacityTpd += rec.capacity.designCapacityTpd;
      hasCapacityValue = true;
    }
    if (typeof rec.legacyWaste?.baselineQuantityMt === 'number') {
      legacyBaselineMt += rec.legacyWaste.baselineQuantityMt;
      hasLegacyValue = true;
    }
    if (typeof rec.legacyWaste?.remediatedQuantityMt === 'number') {
      legacyRemediatedMt += rec.legacyWaste.remediatedQuantityMt;
    }
    if (
      ['stale', 'unavailable', 'conflicting', 'incomplete'].includes(rec.verificationStatus) ||
      metrics.hasWarningOrDanger
    ) {
      attentionCount += 1;
    }
    if (Array.isArray(rec.inspections)) {
      openInspections += rec.inspections.filter((i) => i.correctiveStatus === 'open').length;
    }
  }

  return {
    totalRecords: list.length,
    activeRecords: active.length,
    supersededRecords: list.length - active.length,
    designCapacityTpd: hasCapacityValue ? round1(designCapacityTpd) : null,
    legacyBaselineMt: hasLegacyValue ? round1(legacyBaselineMt) : null,
    legacyRemediatedMt: hasLegacyValue ? round1(legacyRemediatedMt) : null,
    attentionCount,
    openInspections,
    byStatus,
  };
}

/**
 * Groups rules by jurisdiction tier with optional state filtering.
 * @param {Array<object>} rules
 * @param {string} stateFilter
 */
export function groupRulesByJurisdiction(rules, stateFilter = 'all') {
  const grouped = {};
  for (const rule of Array.isArray(rules) ? rules : []) {
    if (stateFilter !== 'all' && rule.state !== 'All States' && rule.state !== stateFilter) {
      continue;
    }
    if (!grouped[rule.tier]) grouped[rule.tier] = [];
    grouped[rule.tier].push(rule);
  }
  return grouped;
}

/**
 * Resolves state-aware escalation ladder for missing/inconsistent SWM plant data.
 * @param {string} stateName
 */
export function getAuthorityRouting(stateName) {
  const stateInfo = STATE_OPTIONS.find((s) => s.name === stateName) || null;
  return [
    {
      level: '1. Primary Record Keeper (ULB)',
      authority: stateInfo ? stateInfo.ulbPortalLabel : 'Urban Local Body (ULB) — SWM Department',
      purpose: 'Daily weighbridge logs, processing output sheets, legacy waste DPRs, and inspection action-taken reports.',
      url: stateInfo ? safeHttpUrl(stateInfo.ulbPortalUrl) : 'https://sbmurban.org/',
      secondaryUrl: stateInfo?.secondaryUlbPortalUrl ? safeHttpUrl(stateInfo.secondaryUlbPortalUrl) : '',
    },
    {
      level: '2. State Regulator (SPCB / PCC)',
      authority: stateInfo ? stateInfo.spcbName : 'Concerned State Pollution Control Board (SPCB/PCC)',
      purpose: 'Facility authorization/consent validity, Form IV annual returns, inspection memos, and environmental monitoring reports.',
      url: stateInfo ? safeHttpUrl(stateInfo.spcbUrl) : 'https://cpcb.gov.in/',
      secondaryUrl: '',
    },
    {
      level: '3. National Dashboards & Escalation',
      authority: 'MoHUA SBM-U 2.0 / CPCB / CPGRAMS',
      purpose: 'National dumpsite remediation (DRAP) totals, consolidated annual SWM reports, and unresolved public grievances.',
      url: 'https://sbmurban.org/',
      secondaryUrl: 'https://pgportal.gov.in/',
    },
  ];
}

/**
 * Builds a privacy-safe, printable plain-text summary for a local draft note.
 * @param {object} draft
 * @param {string} asOfDate
 */
export function buildRedactedDraftSummary(draft, asOfDate) {
  const safeState = redactSwmInput(draft?.state || 'Not selected', { max: 80, multiline: false });
  const safeDistrict = redactSwmInput(draft?.district || 'Not selected', { max: 80, multiline: false });
  const safeFacility = redactSwmInput(draft?.facilityLabel || 'Not specified', { max: 140, multiline: false });
  const safePeriod = redactSwmInput(draft?.reportingPeriod || 'Period not published', { max: 100, multiline: false });
  const safeIssue = redactSwmInput(draft?.issueType || 'data_gap', { max: 80, multiline: false });
  const safeSummary = redactSwmInput(draft?.summary || '', { max: 1200, multiline: true });
  const safeRefUrl = safeHttpUrl(draft?.officialReferenceUrl || '');

  return [
    '=== CIVIC HELP SETU — LOCAL SWM DISCLOSURE NOTE DRAFT ===',
    'STATUS: NOT SUBMITTED — LOCAL DRAFT ONLY — VERIFY WITH OFFICIAL PORTAL',
    `Date prepared: ${asOfDate}`,
    `State / District: ${safeState} / ${safeDistrict}`,
    `Facility / Dumpsite label: ${safeFacility}`,
    `Reporting period: ${safePeriod}`,
    `Issue category: ${safeIssue}`,
    `Official portal reference: ${safeRefUrl || 'None provided'}`,
    '',
    'Redacted observation / question:',
    safeSummary || '(empty)',
    '',
    'Privacy note: Aadhaar, PAN, phone, email, OTP, bank/IFSC/UPI, vehicle plates, GPS coordinates, and grievance/RTI reference IDs are redacted automatically.',
  ].join('\n');
}
