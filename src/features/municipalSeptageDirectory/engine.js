/**
 * @file engine.js
 * @description Pure domain logic for source freshness/staleness evaluation,
 * facility & service-area filtering, data-health metrics, state/district/department
 * authority routing, non-authoritative disposal receipt checklist evaluation, and
 * redacted local escalation draft generation (#6476).
 *
 * Reuses `evaluateFreshness` from `src/services/septicDesludgingSafetyService.js`.
 */

import { evaluateFreshness } from '../../services/septicDesludgingSafetyService.js';
import {
  DEFAULT_AS_OF_DATE,
  DEMO_FACILITY_RECORDS,
  DEPARTMENT_VARIATIONS,
  OFFICIAL_SOURCE_REFERENCES,
  RECEIPT_VERIFICATION_CHECKS,
  REPORT_ISSUE_CATEGORIES,
  STALE_AFTER_DAYS,
} from './catalog.js';
import { cleanLine, redactText } from './privacy.js';
import { isValidIsoDate } from './schema.js';

export function evaluateSourceFreshness(
  lastVerifiedAt,
  asOfDate = DEFAULT_AS_OF_DATE,
  staleAfterDays = STALE_AFTER_DAYS
) {
  if (!lastVerifiedAt || !isValidIsoDate(lastVerifiedAt)) {
    return { status: 'unavailable', ageDays: null, isStale: true, label: 'Verification date unavailable' };
  }
  const referenceDate = isValidIsoDate(asOfDate) ? new Date(`${asOfDate}T00:00:00Z`) : new Date();
  const base = evaluateFreshness(lastVerifiedAt, referenceDate);

  if (base.state === 'unknown') {
    return { status: 'unavailable', ageDays: null, isStale: true, label: 'Verification date invalid' };
  }
  if (base.state === 'future-dated') {
    return { status: 'future', ageDays: base.ageDays, isStale: true, label: 'Future-dated — verify source date' };
  }
  if (base.ageDays > staleAfterDays) {
    return {
      status: 'stale',
      ageDays: base.ageDays,
      isStale: true,
      label: `Stale (${base.ageDays} days old — recheck)`,
    };
  }
  if (base.state === 'aging') {
    return {
      status: 'aging',
      ageDays: base.ageDays,
      isStale: false,
      label: `Aging (${base.ageDays} days since check)`,
    };
  }
  return {
    status: 'fresh',
    ageDays: base.ageDays,
    isStale: false,
    label: `Checked ${base.ageDays} day${base.ageDays === 1 ? '' : 's'} ago`,
  };
}

export function resolveEffectiveStatus(record, asOfDate = DEFAULT_AS_OF_DATE) {
  if (!record || typeof record !== 'object') return 'unavailable';
  if (record.verificationStatus === 'superseded') return 'superseded';
  if (record.verificationStatus === 'conflicting') return 'conflicting';
  if (record.verificationStatus === 'unavailable') return 'unavailable';
  const freshness = evaluateSourceFreshness(record.lastVerifiedAt, asOfDate);
  if (freshness.status === 'unavailable') return 'unavailable';
  if (freshness.isStale) return 'stale';
  return record.verificationStatus || 'verified';
}

export function getDistrictOptions(records = DEMO_FACILITY_RECORDS, state = 'all') {
  const seen = new Set();
  for (const rec of Array.isArray(records) ? records : []) {
    if (state !== 'all' && state !== 'All India' && rec.state !== state) continue;
    if (rec.district) seen.add(rec.district);
  }
  return Array.from(seen).sort((a, b) => a.localeCompare(b));
}

export function filterFacilityRecords(records = DEMO_FACILITY_RECORDS, filters = {}, asOfDate = DEFAULT_AS_OF_DATE) {
  if (!Array.isArray(records)) return [];
  const query = cleanLine(filters.query || '', 120).toLowerCase();
  const state = filters.state || 'all';
  const district = filters.district || 'all';
  const facilityType = filters.facilityType || 'all';
  const wasteCategory = filters.wasteCategory || 'all';
  const verificationStatus = filters.verificationStatus || 'all';

  return records.filter((rec) => {
    if (state !== 'all' && state !== 'All India' && rec.state !== state) return false;
    if (district !== 'all' && rec.district !== district) return false;
    if (facilityType !== 'all' && rec.facilityType !== facilityType) return false;
    if (
      wasteCategory !== 'all' &&
      !(Array.isArray(rec.acceptedWaste) && rec.acceptedWaste.includes(wasteCategory))
    ) {
      return false;
    }
    const effective = resolveEffectiveStatus(rec, asOfDate);
    if (verificationStatus !== 'all' && effective !== verificationStatus) return false;
    if (query) {
      const hay = [
        rec.name,
        rec.state,
        rec.district,
        rec.ulbOrAuthority,
        rec.serviceArea,
        rec.receiptFormat,
        rec.operatingNote,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });
}

export function summarizeDataHealth(records = DEMO_FACILITY_RECORDS, asOfDate = DEFAULT_AS_OF_DATE) {
  const list = Array.isArray(records) ? records : [];
  let verified = 0;
  let needsReview = 0;
  let unavailable = 0;

  for (const rec of list) {
    const status = resolveEffectiveStatus(rec, asOfDate);
    if (status === 'verified') verified += 1;
    else if (status === 'unavailable') unavailable += 1;
    else needsReview += 1;
  }

  return {
    total: list.length,
    verified,
    needsReview,
    unavailable,
  };
}

export function routeAuthority({ state = 'All India', areaType = 'municipal', concern = 'operator_check' } = {}) {
  let primaryDepartmentId = 'municipal_ulb';
  if (areaType === 'rural') {
    primaryDepartmentId = concern === 'unsafe_dumping' || concern === 'industrial_mixing' ? 'spcb_pcc' : 'gram_panchayat';
  } else if (concern === 'unsafe_dumping' || concern === 'industrial_mixing') {
    primaryDepartmentId = 'spcb_pcc';
  } else if (concern === 'manual_entry') {
    primaryDepartmentId = 'district_sanitation';
  } else if (concern === 'inter_ulb_cluster') {
    primaryDepartmentId = 'state_udd';
  }

  const primaryDepartment =
    DEPARTMENT_VARIATIONS.find((item) => item.id === primaryDepartmentId) || DEPARTMENT_VARIATIONS[0];
  const supportingDepartments = DEPARTMENT_VARIATIONS.filter((item) => item.id !== primaryDepartment.id);

  const matchingSources = OFFICIAL_SOURCE_REFERENCES.filter((src) => {
    if (src.jurisdiction === 'All India') return true;
    return state !== 'All India' && state !== 'all' && src.jurisdiction === state;
  });

  const hasStateSpecific =
    state !== 'All India' &&
    state !== 'all' &&
    matchingSources.some((src) => src.jurisdiction === state);

  return {
    primaryDepartment,
    supportingDepartments,
    matchingSources,
    stateNote: hasStateSpecific
      ? `Showing official national and ${state} references. Always confirm ward-level assignments with your local body.`
      : state !== 'All India' && state !== 'all'
        ? `No state-specific portal is preloaded for ${state}. Use the national references below and confirm your state Urban Development / SPCB portal directly.`
        : 'Select a State or UT to narrow official references alongside national guidelines.',
  };
}

export function evaluateReceiptChecklist(checkedIds = [], redFlagCount = 0) {
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const requiredChecks = RECEIPT_VERIFICATION_CHECKS.filter((item) => item.required);
  const requiredPassed = requiredChecks.filter((item) => checkedSet.has(item.id)).length;
  const totalChecked = RECEIPT_VERIFICATION_CHECKS.filter((item) => checkedSet.has(item.id)).length;
  const missingRequired = requiredChecks.filter((item) => !checkedSet.has(item.id));
  const safeRedFlags = Math.max(0, Number(redFlagCount) || 0);

  let status;
  let summary = 'Complete the checklist to review your receipt details before asking the municipality to verify it.';

  if (safeRedFlags > 0) {
    status = 'escalate';
    summary = `${safeRedFlags} red flag${safeRedFlags === 1 ? '' : 's'} noted. Treat this receipt as unverified and ask the ULB sanitation engineer to check the plant gate log.`;
  } else if (totalChecked === 0) {
    status = 'incomplete';
  } else if (requiredPassed === requiredChecks.length) {
    status = 'ready_to_cross_check';
    summary = 'All required visual fields are present on your copy. This checklist does NOT certify authenticity—cross-check directly with the ULB or plant portal if in doubt.';
  } else {
    status = 'missing_fields';
    summary = `${missingRequired.length} required disposal-proof item${missingRequired.length === 1 ? ' is' : 's are'} missing. A payment bill alone does not prove legal treatment.`;
  }

  return {
    status,
    summary,
    total: RECEIPT_VERIFICATION_CHECKS.length,
    totalChecked,
    requiredTotal: requiredChecks.length,
    requiredPassed,
    missingRequired,
    redFlagCount: safeRedFlags,
    percent: Math.round((totalChecked / RECEIPT_VERIFICATION_CHECKS.length) * 100),
    officialVerification: false,
  };
}

export function buildEscalationSummary(input = {}) {
  const category =
    REPORT_ISSUE_CATEGORIES.find((item) => item.id === input.issueCategory) ||
    REPORT_ISSUE_CATEGORIES[0];
  const state = redactText(input.state || 'Not specified', 80);
  const locality = redactText(input.locality || 'Not specified', 120);
  const observedDate = redactText(input.observedDate || 'Not specified', 20);
  const operatorLabel = redactText(input.operatorLabel || 'Unknown / not provided', 100);
  const maskedReference = redactText(input.maskedReference || 'None entered', 80);
  const summary = redactText(input.summary || 'No description entered.', 600);
  const referenceUrl = cleanLine(input.referenceUrl || '', 200);

  return [
    'MUNICIPAL SEPTAGE FOLLOW-UP & ESCALATION DRAFT (LOCAL ONLY — NOT SUBMITTED)',
    `Issue type: ${category.label}`,
    `Urgency indicator: ${category.urgency.toUpperCase()}`,
    `Suggested official authority: ${category.defaultAuthority}`,
    `State / UT: ${state}`,
    `General ward / landmark: ${locality}`,
    `Observed / service date: ${observedDate}`,
    `Operator / firm label: ${operatorLabel}`,
    `Masked acknowledgement note: ${maskedReference}`,
    `Factual observation: ${summary}`,
    referenceUrl ? `Public notice link noted: ${referenceUrl}` : null,
    'Privacy note: Sensitive IDs, phone numbers, emails, bank/UPI details, credentials, and raw reference tokens are redacted.',
    'Important: Nothing has been sent or verified by this page. Submit manually through your official ULB, SPCB/PCC, or CPGRAMS channel.',
  ]
    .filter(Boolean)
    .join('\n');
}
