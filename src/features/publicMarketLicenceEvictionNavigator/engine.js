/**
 * @file engine.js
 * @description Pure, deterministic, jurisdiction-aware routing, checklist,
 * notice-timeline, fee-dispute assessment, escalation, and privacy-safe export
 * engine for the Public Market Licence Renewal and Eviction Grievance Navigator
 * (#7333). Never invents government fees or deadlines and never implies live status.
 */

import {
  DOCUMENT_CHECKLIST_ITEMS,
  ESCALATION_STEPS,
  GUIDE_META,
  ISSUE_TYPES,
  JURISDICTION_PROFILES,
  MARKET_TYPES,
  NOTICE_TYPES,
  OFFICIAL_SOURCES,
} from './catalog.js';
import { detectSensitiveData, redactNavigatorText } from './privacy.js';
import { isValidIsoDate, validateFeeInput, validateNoticeInput } from './schema.js';

const SOURCE_MAP = new Map(OFFICIAL_SOURCES.map((s) => [s.id, s]));
const JURISDICTION_MAP = new Map(JURISDICTION_PROFILES.map((j) => [j.id, j]));
const MARKET_MAP = new Map(MARKET_TYPES.map((m) => [m.id, m]));
const ISSUE_MAP = new Map(ISSUE_TYPES.map((i) => [i.id, i]));
const NOTICE_MAP = new Map(NOTICE_TYPES.map((n) => [n.id, n]));

const MS_PER_DAY = 86_400_000;

function parseIsoUtc(isoDate) {
  if (!isValidIsoDate(isoDate)) return null;
  const [y, m, d] = isoDate.trim().split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function getTodayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function getSourceById(sourceId) {
  return SOURCE_MAP.get(sourceId) || null;
}

export function evaluateSourceFreshness(source, asOfDate = getTodayIso()) {
  if (!source) {
    return { effectiveState: 'unavailable', ageDays: null, isStaleByAge: false };
  }
  const refMs = parseIsoUtc(asOfDate);
  const verifiedMs = parseIsoUtc(source.lastVerifiedAt);
  const ageDays =
    refMs !== null && verifiedMs !== null
      ? Math.max(0, Math.floor((refMs - verifiedMs) / MS_PER_DAY))
      : null;

  const isStaleByAge = ageDays !== null && ageDays > GUIDE_META.staleThresholdDays;
  const effectiveState =
    source.freshnessState === 'verified' && isStaleByAge
      ? 'outdated'
      : source.freshnessState;

  return { effectiveState, ageDays, isStaleByAge };
}

export function resolveMarketPathway({
  jurisdictionId = 'national_framework',
  marketTypeId = 'municipal_retail',
  issueTypeId = 'licence_renewal',
  noticeTypeId = 'none',
  asOfDate = getTodayIso(),
} = {}) {
  const fallbackFlags = [];
  const jurisdiction = JURISDICTION_MAP.get(jurisdictionId);
  const marketType = MARKET_MAP.get(marketTypeId);
  const issueType = ISSUE_MAP.get(issueTypeId);
  const noticeType = NOTICE_MAP.get(noticeTypeId);

  const safeJurisdiction = jurisdiction || JURISDICTION_MAP.get('national_framework');
  const safeMarket = marketType || MARKET_MAP.get('municipal_retail');
  const safeIssue = issueType || ISSUE_MAP.get('licence_renewal');
  const safeNotice = noticeType || NOTICE_MAP.get('none');

  if (!jurisdiction) fallbackFlags.push('unknown_jurisdiction_fallback');
  if (!marketType) fallbackFlags.push('unknown_market_type_fallback');
  if (!issueType) fallbackFlags.push('unknown_issue_type_fallback');
  if (!noticeType) fallbackFlags.push('unknown_notice_type_fallback');

  const sourceIds = Array.from(
    new Set([
      ...safeJurisdiction.primarySourceIds,
      safeMarket.sourceId,
      safeIssue.sourceId,
      safeNotice.sourceId,
      safeJurisdiction.recordsSourceId,
      safeJurisdiction.grievanceSourceId,
      safeJurisdiction.legalAidSourceId,
    ])
  );

  const sources = sourceIds
    .map((id) => getSourceById(id))
    .filter(Boolean)
    .map((source) => ({
      ...source,
      freshness: evaluateSourceFreshness(source, asOfDate),
    }));

  const warnings = [];
  if (safeJurisdiction.coverageStatus === 'unavailable') {
    warnings.push(
      'Local market bylaws, stall fee schedules, and ward-level renewal deadlines are UNAVAILABLE for this local body. Do not assume rules from another city.'
    );
  }
  if (safeJurisdiction.coverageStatus === 'conflicting') {
    warnings.push(
      'CONFLICTING OR CHANGING CIRCULARS: Separate authorities/circulars operate here. Confirm the exact issuing body and latest notification date before paying arrears or penalties.'
    );
  }
  if (safeJurisdiction.coverageStatus === 'outdated') {
    warnings.push(
      'OUTDATED SOURCE LINK: One or more primary municipal sources were last verified over 180 days ago. Re-check the live official portal before relying on fee or redevelopment terms.'
    );
  }
  if (safeJurisdiction.coverageStatus === 'incomplete') {
    warnings.push(
      'INCOMPLETE DATA: Zone-specific fee orders and resolution numbers are not centrally indexed. Verify exact amounts directly with the local market office.'
    );
  }
  if (safeMarket.id === 'wholesale_mandi') {
    warnings.push(
      'APMC regulated mandis follow State Agricultural Produce Marketing Acts. Mandi Samiti renewal fees and committee appeals differ from municipal retail markets.'
    );
  }
  if (safeMarket.id === 'public_premises_special') {
    warnings.push(
      'Central public premises may invoke the Public Premises (Eviction of Unauthorised Occupants) Act, 1971, with strict Estate Officer and District Judge appeal timelines.'
    );
  }
  if (safeNotice.severity === 'urgent') {
    warnings.push(
      'URGENT NOTICE TYPE: If eviction, sealing, or cancellation is imminent, preserve all records and seek immediate legal review (DLSA/NALSA or independent counsel). This guide cannot pause or stay official action.'
    );
  }
  if (fallbackFlags.length > 0) {
    warnings.push(
      'One or more selections were invalid and defaulted to baseline values. Please re-select your jurisdiction, market type, issue, or notice type.'
    );
  }

  const nextSteps = buildFollowUpSteps({
    jurisdiction: safeJurisdiction,
    marketType: safeMarket,
    issueType: safeIssue,
    noticeType: safeNotice,
  });

  const primaryAuthority =
    safeMarket.id === 'street_vending_zone'
      ? `${safeMarket.authorityLabel} (${safeJurisdiction.shortLabel})`
      : `${safeMarket.authorityLabel} — ${safeJurisdiction.shortLabel}`;

  return {
    jurisdiction: safeJurisdiction,
    marketType: safeMarket,
    issueType: safeIssue,
    noticeType: safeNotice,
    primaryAuthority,
    feeStatus: 'source_dependent_unverified',
    feeStatusMessage:
      'Exact stall licence fee, tehbazari/rent, penalty, and transfer charges are NOT hardcoded here because they vary by official circular, zone, stall size, and year. Verify against the cited official source.',
    deadlineStatus:
      safeNotice.id === 'verbal_or_undated'
        ? 'missing_written_notice'
        : safeNotice.id === 'none'
          ? 'check_licence_card'
          : 'verify_printed_notice_deadline',
    sources,
    warnings,
    nextSteps,
    fallbackFlags,
    isLiveStatus: false,
    asOfDate: isValidIsoDate(asOfDate) ? asOfDate : getTodayIso(),
  };
}

function buildFollowUpSteps({ jurisdiction, marketType, issueType, noticeType }) {
  const steps = [
    `Confirm which exact authority (${marketType.authorityLabel}) issued your allotment or notice in ${jurisdiction.shortLabel}.`,
    'Compile original/photocopy allotment papers, past payment receipts, and any cited fee or renewal circular without sharing sensitive IDs in untrusted forms.',
  ];

  if (issueType.id === 'fee_dispute') {
    steps.push(
      'Ask the issuing desk for an itemised written demand breakup separating licence fee, rent/tehbazari, arrears period, and penalty with the circular date/number.'
    );
  } else if (issueType.id === 'eviction_notice' || noticeType.severity === 'urgent') {
    steps.push(
      'Submit a written, point-by-point reply inside the printed notice deadline and keep a stamped inward acknowledgement copy.'
    );
  } else if (issueType.id === 'allotment_record') {
    steps.push(
      'File a certified-copy request or RTI application with the local PIO if your allotment ledger, survey entry, or inspection memo is missing.'
    );
  } else {
    steps.push(
      'Verify on the official portal whether your renewal cycle requires an online filing, physical desk verification, or provisional receipt during redevelopment.'
    );
  }

  if (noticeType.id === 'verbal_or_undated') {
    steps.push(
      'Request a signed, numbered written order on official letterhead before vacating or paying unverified amounts.'
    );
  }

  steps.push(
    'If unresolved or urgent eviction is threatened, escalate through the structured Appeal & Grievance Ladder and consider DLSA/NALSA free legal aid eligibility.'
  );

  return steps;
}

export function buildDocumentChecklist({
  marketTypeId = 'municipal_retail',
  issueTypeId = 'licence_renewal',
  checkedDocIds = [],
} = {}) {
  const checkedSet = new Set(Array.isArray(checkedDocIds) ? checkedDocIds : []);
  const items = DOCUMENT_CHECKLIST_ITEMS.filter(
    (item) =>
      item.requiredForMarkets.includes(marketTypeId) &&
      item.requiredForIssues.includes(issueTypeId)
  ).map((item) => ({
    ...item,
    checked: checkedSet.has(item.id),
    source: getSourceById(item.sourceId),
  }));

  const completedCount = items.filter((i) => i.checked).length;
  const mandatoryItems = items.filter((i) => i.mandatory);
  const mandatoryCompleted = mandatoryItems.filter((i) => i.checked).length;

  return {
    items,
    totalCount: items.length,
    completedCount,
    mandatoryCount: mandatoryItems.length,
    mandatoryCompleted,
    completionPercent:
      items.length === 0 ? 0 : Math.round((completedCount / items.length) * 100),
  };
}

export function calculateNoticeTimeline({
  noticeDate = '',
  responseDeadlineDate = '',
  noticeTypeId = 'none',
  asOfDate = getTodayIso(),
} = {}) {
  const validation = validateNoticeInput({ noticeDate, responseDeadlineDate });
  if (!validation.valid) {
    return {
      status: 'invalid_input',
      errors: validation.errors,
      daysElapsedSinceNotice: null,
      daysRemainingToDeadline: null,
      windowDays: null,
      summary: 'Fix the date validation errors to compute an informational timeline.',
      isLiveStatus: false,
    };
  }

  const noticeType = NOTICE_MAP.get(noticeTypeId) || NOTICE_MAP.get('none');
  const todayMs = parseIsoUtc(asOfDate) ?? parseIsoUtc(getTodayIso());
  const noticeMs = parseIsoUtc(validation.sanitized.noticeDate);
  const deadlineMs = parseIsoUtc(validation.sanitized.responseDeadlineDate);

  if (noticeType.id === 'verbal_or_undated' && !noticeMs && !deadlineMs) {
    return {
      status: 'undated_notice',
      errors: [],
      daysElapsedSinceNotice: null,
      daysRemainingToDeadline: null,
      windowDays: null,
      summary:
        'No written date available. Request a signed, numbered, dated notice on official letterhead and document the date/time of the verbal communication.',
      isLiveStatus: false,
    };
  }

  if (!noticeMs && !deadlineMs) {
    return {
      status: 'missing_dates',
      errors: [],
      daysElapsedSinceNotice: null,
      daysRemainingToDeadline: null,
      windowDays: null,
      summary:
        'No notice dates entered. This tool does not assume statutory notice periods because deadlines vary by Act, state rule, and notice text.',
      isLiveStatus: false,
    };
  }

  const daysElapsedSinceNotice =
    noticeMs !== null ? Math.floor((todayMs - noticeMs) / MS_PER_DAY) : null;
  const daysRemainingToDeadline =
    deadlineMs !== null ? Math.ceil((deadlineMs - todayMs) / MS_PER_DAY) : null;
  const windowDays =
    noticeMs !== null && deadlineMs !== null
      ? Math.round((deadlineMs - noticeMs) / MS_PER_DAY)
      : null;

  let status;
  let summary;

  if (deadlineMs === null) {
    status = 'missing_deadline';
    summary =
      'Notice issue date recorded, but no response deadline entered. Check the final paragraph of the printed notice for the exact submission or hearing date.';
  } else if (daysRemainingToDeadline < 0) {
    status = 'expired_deadline';
    summary = `Printed deadline appears to have passed ${Math.abs(daysRemainingToDeadline)} day(s) ago (relative to ${asOfDate}). Verify whether a final order has been issued and consult legal aid/counsel regarding late reply or appeal options.`;
  } else if (daysRemainingToDeadline <= 7) {
    status = 'urgent_window';
    summary = `Only ${daysRemainingToDeadline} day(s) remain until the entered deadline (relative to ${asOfDate}). Prepare a written reply with stamped acknowledgement urgently. Confirm the official working day/office hours directly.`;
  } else {
    status = 'active_window';
    summary = `${daysRemainingToDeadline} day(s) remain until the entered deadline (relative to ${asOfDate}). Informational calculation only — verify official holidays and hearing dates directly with the issuing office.`;
  }

  return {
    status,
    errors: [],
    daysElapsedSinceNotice,
    daysRemainingToDeadline,
    windowDays,
    summary,
    isLiveStatus: false,
  };
}

export function assessFeeDispute({
  previousFee = '',
  demandedFee = '',
  hasCircularCitation = 'unknown',
  jurisdictionId = 'national_framework',
} = {}) {
  const validation = validateFeeInput({ previousFee, demandedFee, hasCircularCitation });
  if (!validation.valid) {
    return {
      status: 'invalid_input',
      errors: validation.errors,
      difference: null,
      percentChange: null,
      flags: [],
      summary: 'Enter valid non-negative numbers without currency symbols to compare user-provided amounts.',
      isVerifiedAgainstOfficialSchedule: false,
      isLiveStatus: false,
    };
  }

  const jurisdiction = JURISDICTION_MAP.get(jurisdictionId) || JURISDICTION_MAP.get('national_framework');
  const { previousFee: prev, demandedFee: demanded, hasCircularCitation: circular } =
    validation.sanitized;

  const flags = [];
  if (jurisdiction.coverageStatus !== 'verified') {
    flags.push(`jurisdiction_source_${jurisdiction.coverageStatus}`);
  }
  if (circular === 'no') {
    flags.push('missing_circular_citation');
  } else if (circular === 'unknown') {
    flags.push('circular_citation_unverified');
  }

  let difference = null;
  let percentChange = null;
  let status;
  let summary;

  if (prev === null || demanded === null) {
    status = 'insufficient_inputs';
    summary =
      'Both previous and demanded amounts are needed for an arithmetic comparison. This guide never substitutes estimated or default fee rates.';
  } else {
    difference = Number((demanded - prev).toFixed(2));
    if (prev === 0) {
      percentChange = null;
      flags.push('zero_baseline_percent_unavailable');
    } else {
      percentChange = Number(((difference / prev) * 100).toFixed(1));
    }

    if (difference > 0) {
      status = circular === 'no' ? 'dispute_priority_high' : 'increase_detected';
      const pctText = percentChange !== null ? ` (+${percentChange}%)` : '';
      summary = `Entered demand is higher by ${difference}${pctText} compared with your entered previous fee. Verify every component (base fee, rent, penalty, interest, arrears) against the official circular before paying.`;
    } else if (difference === 0) {
      status = 'unchanged_amount';
      summary =
        'Entered amounts are equal. If arrears or penalties are still disputed, check the billing period, unposted receipts, and circular applicability.';
    } else {
      status = 'decrease_detected';
      const pctText = percentChange !== null ? ` (${percentChange}%)` : '';
      summary = `Entered demand is lower by ${Math.abs(difference)}${pctText}. Confirm it covers the full renewal period and is not a partial/provisional demand.`;
    }
  }

  if (circular === 'no') {
    summary +=
      ' Warning: Demand lacks a cited fee circular/order number — request a certified copy in writing or via RTI.';
  }

  return {
    status,
    errors: [],
    difference,
    percentChange,
    flags,
    summary,
    isVerifiedAgainstOfficialSchedule: false,
    isLiveStatus: false,
  };
}

export function buildEscalationLadder({
  marketTypeId = 'municipal_retail',
  jurisdictionId = 'national_framework',
} = {}) {
  const jurisdiction = JURISDICTION_MAP.get(jurisdictionId) || JURISDICTION_MAP.get('national_framework');
  return ESCALATION_STEPS.filter((step) => step.applicableMarkets.includes(marketTypeId)).map(
    (step) => {
      let sourceId = step.sourceId;
      if (step.id === 'esc_records_rti') sourceId = jurisdiction.recordsSourceId;
      if (step.id === 'esc_cpgrams_ombudsman') sourceId = jurisdiction.grievanceSourceId;
      if (step.id === 'esc_legal_aid_court') sourceId = jurisdiction.legalAidSourceId;
      const source = getSourceById(sourceId);
      return {
        ...step,
        source,
        jurisdictionLabel: jurisdiction.shortLabel,
      };
    }
  );
}

export function filterSources({
  sources = OFFICIAL_SOURCES,
  freshness = 'all',
  category = 'all',
  query = '',
  asOfDate = getTodayIso(),
} = {}) {
  const normalizedQuery = typeof query === 'string' ? query.trim().toLowerCase() : '';
  return sources
    .map((source) => ({
      ...source,
      freshness: evaluateSourceFreshness(source, asOfDate),
    }))
    .filter((source) => {
      if (freshness !== 'all' && source.freshness.effectiveState !== freshness) return false;
      if (category !== 'all' && source.category !== category) return false;
      if (!normalizedQuery) return true;
      const haystack = [
        source.title,
        source.authority,
        source.geography,
        source.ruleVersion,
        source.coverageNote,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
}

export function validateDraftPrivacy(fields = {}) {
  const flaggedFields = [];
  for (const [key, value] of Object.entries(fields)) {
    if (typeof value !== 'string' || !value.trim()) continue;
    const detection = detectSensitiveData(value);
    if (detection.hasSensitive) {
      flaggedFields.push({ field: key, categories: detection.categories });
    }
  }
  return {
    clean: flaggedFields.length === 0,
    flaggedFields,
  };
}

export function buildExportText({
  pathway,
  checklist,
  noticeTimeline,
  feeAssessment,
  notes = '',
} = {}) {
  const lines = [
    `${GUIDE_META.title} — Offline Preparation Summary`,
    `Generated on: ${getTodayIso()} | Catalog version: ${GUIDE_META.version}`,
    `DISCLAIMER: ${GUIDE_META.disclaimer}`,
    `STATUS BOUNDARY: Live status = false. ${GUIDE_META.dataBoundaryNotice}`,
    '',
  ];

  if (pathway) {
    lines.push(
      `Jurisdiction: ${pathway.jurisdiction.label} [source status: ${pathway.jurisdiction.coverageStatus.toUpperCase()}]`,
      `Market Type: ${pathway.marketType.label}`,
      `Issue: ${pathway.issueType.label}`,
      `Authority: ${pathway.primaryAuthority}`,
      `Notice Type: ${pathway.noticeType.label}`,
      `Fee Schedule Status: ${pathway.feeStatus} (no hardcoded municipal fees)`,
      ''
    );
    if (pathway.warnings.length > 0) {
      lines.push('Warnings & Data Gaps:');
      pathway.warnings.forEach((w) => lines.push(`- ${w}`));
      lines.push('');
    }
    lines.push('Follow-Up Steps:');
    pathway.nextSteps.forEach((s, idx) => lines.push(`${idx + 1}. ${s}`));
    lines.push('');
  }

  if (checklist) {
    lines.push(`Evidence Checklist (${checklist.completedCount}/${checklist.totalCount} ready):`);
    checklist.items.forEach((item) => {
      lines.push(`- [${item.checked ? 'x' : ' '}] ${item.label}`);
    });
    lines.push('');
  }

  if (noticeTimeline) {
    lines.push(`Notice Timeline (${noticeTimeline.status}): ${noticeTimeline.summary}`, '');
  }

  if (feeAssessment) {
    lines.push(`Fee Comparison (${feeAssessment.status}): ${feeAssessment.summary}`, '');
  }

  if (notes && notes.trim()) {
    lines.push('Personal Notes (redacted):', redactNavigatorText(notes), '');
  }

  if (pathway && pathway.sources.length > 0) {
    lines.push('Cited Official Sources:');
    pathway.sources.forEach((s) => {
      lines.push(
        `- ${s.title} | ${s.sourceUrl} | Verified: ${s.lastVerifiedAt} | Status: ${s.freshness.effectiveState.toUpperCase()}`
      );
    });
  }

  return lines.join('\n');
}

export function buildExportJson({
  pathway,
  checklist,
  noticeTimeline,
  feeAssessment,
  notes = '',
} = {}) {
  return {
    tool: GUIDE_META.slug,
    version: GUIDE_META.version,
    generatedAt: getTodayIso(),
    isLiveStatus: false,
    disclaimer: GUIDE_META.disclaimer,
    jurisdiction: pathway?.jurisdiction?.id || null,
    jurisdictionCoverageStatus: pathway?.jurisdiction?.coverageStatus || null,
    marketType: pathway?.marketType?.id || null,
    issueType: pathway?.issueType?.id || null,
    noticeType: pathway?.noticeType?.id || null,
    warnings: pathway?.warnings || [],
    nextSteps: pathway?.nextSteps || [],
    checklistProgress: checklist
      ? {
          completed: checklist.completedCount,
          total: checklist.totalCount,
          mandatoryCompleted: checklist.mandatoryCompleted,
          mandatoryTotal: checklist.mandatoryCount,
        }
      : null,
    noticeTimeline: noticeTimeline || null,
    feeAssessment: feeAssessment || null,
    redactedNotes: redactNavigatorText(notes),
    officialSources: (pathway?.sources || []).map((s) => ({
      id: s.id,
      title: s.title,
      authority: s.authority,
      geography: s.geography,
      sourceUrl: s.sourceUrl,
      lastVerifiedAt: s.lastVerifiedAt,
      freshnessState: s.freshness.effectiveState,
      dataKind: s.dataKind,
    })),
  };
}
