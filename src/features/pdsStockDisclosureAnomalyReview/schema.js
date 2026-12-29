/**
 * @file schema.js
 * @description Configurable data model, enums, workflow state machine, and
 * schema validators for Public Distribution Stock Disclosure and Entitlement
 * Anomaly Review (Issue #7489).
 */

import { containsForbiddenIdentifier, sanitizePlainLine } from './privacy.js';

export const SCHEMA_VERSION = 1;
export const DEFAULT_REFERENCE_DATE = '2026-12-29';

export const PROVENANCE_TYPES = Object.freeze({
  OFFICIAL_SOURCE: 'official_source',
  ILLUSTRATIVE_SAMPLE: 'illustrative_sample',
  USER_ENTERED_REVIEW: 'user_entered_review',
  COMMUNITY_UNVERIFIED: 'community_unverified',
});

export const FRESHNESS_STATES = Object.freeze({
  VERIFIED: 'verified',
  AGING: 'aging',
  STALE: 'stale',
  INCOMPLETE: 'incomplete',
  CONFLICTING: 'conflicting',
  UNAVAILABLE: 'unavailable',
});

export const REVIEW_STATES = Object.freeze({
  INTAKE: 'intake',
  EVIDENCE_PENDING: 'evidence_pending',
  CROSS_CHECK_NEEDED: 'cross_check_needed',
  FLAGGED_FOR_AUTHORITY: 'flagged_for_authority',
  ESCALATED: 'escalated',
  RESOLVED_LOCAL_NOTE: 'resolved_local_note',
  ARCHIVED_STALE: 'archived_stale',
  INSUFFICIENT_DATA: 'insufficient_data',
});

export const REVIEW_STATE_LABELS = Object.freeze({
  [REVIEW_STATES.INTAKE]: { label: 'Intake (Draft)', hi: 'प्रारंभिक प्रविष्टि' },
  [REVIEW_STATES.EVIDENCE_PENDING]: { label: 'Evidence Pending', hi: 'साक्ष्य प्रतीक्षित' },
  [REVIEW_STATES.CROSS_CHECK_NEEDED]: { label: 'Cross-Check Needed', hi: 'सत्यापन आवश्यक' },
  [REVIEW_STATES.FLAGGED_FOR_AUTHORITY]: { label: 'Ready to Flag', hi: 'शिकायत हेतु तैयार' },
  [REVIEW_STATES.ESCALATED]: { label: 'Escalated (User Logged)', hi: 'अधिकारी को संदर्भित' },
  [REVIEW_STATES.RESOLVED_LOCAL_NOTE]: { label: 'Closed (Local Note)', hi: 'स्थानीय रूप से बंद' },
  [REVIEW_STATES.ARCHIVED_STALE]: { label: 'Archived (Stale)', hi: 'पुरालेखित (पुराना)' },
  [REVIEW_STATES.INSUFFICIENT_DATA]: { label: 'Insufficient Data', hi: 'अपर्याप्त डेटा' },
});

export const ALLOWED_REVIEW_TRANSITIONS = Object.freeze({
  [REVIEW_STATES.INTAKE]: [
    REVIEW_STATES.EVIDENCE_PENDING,
    REVIEW_STATES.CROSS_CHECK_NEEDED,
    REVIEW_STATES.INSUFFICIENT_DATA,
    REVIEW_STATES.ARCHIVED_STALE,
  ],
  [REVIEW_STATES.EVIDENCE_PENDING]: [
    REVIEW_STATES.CROSS_CHECK_NEEDED,
    REVIEW_STATES.FLAGGED_FOR_AUTHORITY,
    REVIEW_STATES.INSUFFICIENT_DATA,
    REVIEW_STATES.ARCHIVED_STALE,
  ],
  [REVIEW_STATES.CROSS_CHECK_NEEDED]: [
    REVIEW_STATES.FLAGGED_FOR_AUTHORITY,
    REVIEW_STATES.EVIDENCE_PENDING,
    REVIEW_STATES.INSUFFICIENT_DATA,
    REVIEW_STATES.RESOLVED_LOCAL_NOTE,
    REVIEW_STATES.ARCHIVED_STALE,
  ],
  [REVIEW_STATES.FLAGGED_FOR_AUTHORITY]: [
    REVIEW_STATES.ESCALATED,
    REVIEW_STATES.CROSS_CHECK_NEEDED,
    REVIEW_STATES.RESOLVED_LOCAL_NOTE,
    REVIEW_STATES.ARCHIVED_STALE,
  ],
  [REVIEW_STATES.ESCALATED]: [
    REVIEW_STATES.RESOLVED_LOCAL_NOTE,
    REVIEW_STATES.CROSS_CHECK_NEEDED,
    REVIEW_STATES.ARCHIVED_STALE,
  ],
  [REVIEW_STATES.INSUFFICIENT_DATA]: [
    REVIEW_STATES.EVIDENCE_PENDING,
    REVIEW_STATES.CROSS_CHECK_NEEDED,
    REVIEW_STATES.ARCHIVED_STALE,
  ],
  [REVIEW_STATES.RESOLVED_LOCAL_NOTE]: [
    REVIEW_STATES.CROSS_CHECK_NEEDED,
    REVIEW_STATES.ARCHIVED_STALE,
  ],
  [REVIEW_STATES.ARCHIVED_STALE]: [
    REVIEW_STATES.CROSS_CHECK_NEEDED,
  ],
});

export const ANOMALY_SEVERITIES = Object.freeze({
  CRITICAL: 'critical',
  HIGH: 'high',
  MEDIUM: 'medium',
  LOW: 'low',
  INDETERMINATE: 'indeterminate',
});

export const WORKFLOW_STAGES = Object.freeze([
  {
    id: 'stage-1-jurisdiction',
    order: 1,
    title: 'Jurisdiction & Rule Baseline',
    hiTitle: 'क्षेत्राधिकार और नियम आधार',
    summary: 'Confirm state/UT Food & Civil Supplies authority, card category norm, and source freshness before comparing quantities.',
    exitCriteria: 'State profile selected and rule uncertainty/conflict flags acknowledged.',
    requiredRole: 'Citizen / Volunteer Helper',
  },
  {
    id: 'stage-2-disclosure',
    order: 2,
    title: 'Stock Disclosure Capture',
    hiTitle: 'स्टॉक प्रकटीकरण संग्रह',
    summary: 'Record publicly displayed opening balance, monthly allocation, distributed quantity, and closing balance without guessing missing values.',
    exitCriteria: 'Known values entered; missing entries left blank as indeterminate.',
    requiredRole: 'Citizen / Social Audit Volunteer',
  },
  {
    id: 'stage-3-reconcile',
    order: 3,
    title: 'Entitlement & Balance Check',
    hiTitle: 'पात्रता एवं शेष जांच',
    summary: 'Compare observed receipt, weighment, and pricing against verified statutory norms and check e-PoS balance arithmetic.',
    exitCriteria: 'Computed variances tagged with confidence level and rule provenance.',
    requiredRole: 'Configurable Review Engine (Local)',
  },
  {
    id: 'stage-4-corroborate',
    order: 4,
    title: 'Community Cross-Check (Separated)',
    hiTitle: 'सामुदायिक सत्यापन (पृथक)',
    summary: 'Review fresh unverified citizen observations (<=48h) separately. Community reports never rewrite official stock figures.',
    exitCriteria: 'Unverified signals kept quarantined with decay timestamp.',
    requiredRole: 'Peer / Vigilance Committee',
  },
  {
    id: 'stage-5-route',
    order: 5,
    title: 'Authority Routing & Preparation',
    hiTitle: 'प्राधिकरण मार्ग और तैयारी',
    summary: 'Map the anomaly to the competent tier (Supply Inspector, SDM, DSO, or State Food Commission) with privacy-safe evidence notes.',
    exitCriteria: 'PII removed, acknowledgement placeholders prepared, escalation tier identified.',
    requiredRole: 'Citizen / Legal Aid Support',
  },
  {
    id: 'stage-6-track',
    order: 6,
    title: 'Follow-Up & Audit Trail',
    hiTitle: 'अनुवर्तन एवं ऑडिट रिकॉर्ड',
    summary: 'Log user-maintained review states locally, export printable or CSV briefs, and record source corrections if official circulars changed.',
    exitCriteria: 'Review state clearly marked as local/unconfirmed until authority resolves.',
    requiredRole: 'Citizen (Local Device Storage)',
  },
]);

export const DEFAULT_CONFIG = Object.freeze({
  balanceToleranceKg: 2,
  freshnessVerifiedMaxDays: 90,
  freshnessAgingMaxDays: 180,
  stockBoardStaleDays: 31,
  communityDecayHours: 48,
  communityConsensusMinCount: 2,
});

export function isIsoDateString(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isIsoTimestampString(value) {
  if (typeof value !== 'string' || value.length < 10) return false;
  const date = new Date(value);
  return !Number.isNaN(date.getTime());
}

export function parseOptionalNonNegativeNumber(raw) {
  if (raw === '' || raw === null || raw === undefined) return { value: null, valid: true };
  const num = typeof raw === 'number' ? raw : Number(String(raw).trim());
  if (!Number.isFinite(num) || num < 0) return { value: null, valid: false };
  return { value: Math.round(num * 100) / 100, valid: true };
}

export function validateStockSnapshotInput(input = {}) {
  const errors = [];
  const opening = parseOptionalNonNegativeNumber(input.openingKg);
  const received = parseOptionalNonNegativeNumber(input.receivedKg);
  const distributed = parseOptionalNonNegativeNumber(input.distributedKg);
  const closing = parseOptionalNonNegativeNumber(input.closingKg);
  const eposClosing = parseOptionalNonNegativeNumber(input.eposClosingKg);

  if (!opening.valid) errors.push('Opening stock (kg) must be a non-negative number or left blank.');
  if (!received.valid) errors.push('Monthly allocation received (kg) must be a non-negative number or left blank.');
  if (!distributed.valid) errors.push('Distributed quantity (kg) must be a non-negative number or left blank.');
  if (!closing.valid) errors.push('Displayed closing balance (kg) must be a non-negative number or left blank.');
  if (!eposClosing.valid) errors.push('e-PoS closing balance (kg) must be a non-negative number or left blank.');

  const disclosureDate = sanitizePlainLine(input.disclosureDate, 10);
  if (disclosureDate && !isIsoDateString(disclosureDate)) {
    errors.push('Disclosure date must use YYYY-MM-DD format or be left blank.');
  }

  return {
    valid: errors.length === 0,
    errors,
    normalized: {
      commodityId: sanitizePlainLine(input.commodityId, 40) || 'rice',
      disclosureDate: disclosureDate || null,
      openingKg: opening.value,
      receivedKg: received.value,
      distributedKg: distributed.value,
      closingKg: closing.value,
      eposClosingKg: eposClosing.value,
    },
  };
}

export function validateReviewRecordSchema(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Review record must be an object.'] };
  }

  const ref = sanitizePlainLine(record.maskedRef, 40);
  if (!ref || ref.length < 4 || !/^[A-Z0-9][A-Z0-9-_]{3,39}$/i.test(ref)) {
    errors.push('Masked review reference must be 4–40 letters, digits, hyphens, or underscores.');
  } else if (containsForbiddenIdentifier(ref)) {
    errors.push('Do not use a phone number, Aadhaar, PAN, email, or raw ration card number as the review reference.');
  }

  const shopCode = sanitizePlainLine(record.maskedShopCode, 32);
  if (!shopCode || shopCode.length < 3 || !/^[A-Z0-9][A-Z0-9-_]{2,31}$/i.test(shopCode)) {
    errors.push('Masked FPS code must be 3–32 characters (e.g., FPS-UP-LKO-014).');
  } else if (containsForbiddenIdentifier(shopCode)) {
    errors.push('Masked FPS code cannot contain a personal identifier.');
  }

  if (!sanitizePlainLine(record.stateCode, 10)) {
    errors.push('State/UT jurisdiction code is required.');
  }

  if (!isIsoDateString(record.observedDate)) {
    errors.push('Observed date must use YYYY-MM-DD format.');
  }

  if (!Object.values(REVIEW_STATES).includes(record.reviewState)) {
    errors.push('Invalid review state.');
  }

  if (!Object.values(ANOMALY_SEVERITIES).includes(record.severity)) {
    errors.push('Invalid anomaly severity.');
  }

  if (
    record.provenance !== PROVENANCE_TYPES.USER_ENTERED_REVIEW &&
    record.provenance !== PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE
  ) {
    errors.push('Local review records cannot claim official_source provenance.');
  }

  if (record.officiallyConfirmed !== false) {
    errors.push('Local review records must keep officiallyConfirmed set to false.');
  }

  const summary = sanitizePlainLine(record.summary, 160);
  if (!summary || summary.length < 6) {
    errors.push('Short summary must be at least 6 characters.');
  }

  return { valid: errors.length === 0, errors };
}

export function validateCommunityReportSchema(report) {
  const errors = [];
  if (!report || typeof report !== 'object') {
    return { valid: false, errors: ['Community observation must be an object.'] };
  }

  const shopCode = sanitizePlainLine(report.maskedShopCode, 32);
  if (!shopCode || !/^[A-Z0-9][A-Z0-9-_]{2,31}$/i.test(shopCode)) {
    errors.push('Masked FPS code must be 3–32 characters.');
  } else if (containsForbiddenIdentifier(shopCode)) {
    errors.push('Do not include personal identifiers in the FPS code.');
  }

  if (!sanitizePlainLine(report.stateCode, 10)) {
    errors.push('State/UT jurisdiction is required.');
  }

  if (!sanitizePlainLine(report.observationType, 48)) {
    errors.push('Observation category is required.');
  }

  if (!isIsoTimestampString(report.reportedAt)) {
    errors.push('Valid ISO observation timestamp is required.');
  }

  if (report.provenance !== PROVENANCE_TYPES.COMMUNITY_UNVERIFIED) {
    errors.push('Community reports must carry community_unverified provenance.');
  }

  if (report.officiallyConfirmed !== false || report.altersOfficialRecord !== false) {
    errors.push('Community reports can never be marked officially confirmed or alter official records.');
  }

  const note = sanitizePlainLine(report.note, 400);
  if (!note || note.length < 8) {
    errors.push('Observation note must be at least 8 characters describing the factual event.');
  }

  return { valid: errors.length === 0, errors };
}

export function validateConfigOverrides(raw = {}) {
  const errors = [];
  const merged = { ...DEFAULT_CONFIG };

  if (raw.balanceToleranceKg !== undefined) {
    const val = Number(raw.balanceToleranceKg);
    if (!Number.isFinite(val) || val < 0 || val > 500) {
      errors.push('Balance tolerance must be between 0 and 500 kg.');
    } else {
      merged.balanceToleranceKg = Math.round(val * 100) / 100;
    }
  }

  if (raw.communityDecayHours !== undefined) {
    const val = Number(raw.communityDecayHours);
    if (!Number.isFinite(val) || val < 6 || val > 336) {
      errors.push('Community report decay window must be between 6 and 336 hours.');
    } else {
      merged.communityDecayHours = Math.round(val);
    }
  }

  if (raw.stockBoardStaleDays !== undefined) {
    const val = Number(raw.stockBoardStaleDays);
    if (!Number.isFinite(val) || val < 7 || val > 180) {
      errors.push('Stock board stale threshold must be between 7 and 180 days.');
    } else {
      merged.stockBoardStaleDays = Math.round(val);
    }
  }

  if (raw.communityConsensusMinCount !== undefined) {
    const val = Number(raw.communityConsensusMinCount);
    if (!Number.isFinite(val) || val < 2 || val > 20) {
      errors.push('Consensus signal threshold must be between 2 and 20 reports.');
    } else {
      merged.communityConsensusMinCount = Math.round(val);
    }
  }

  return { valid: errors.length === 0, errors, config: merged };
}
