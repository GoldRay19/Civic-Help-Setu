/**
 * @file schema.js
 * @description Shared enums, freshness/expiry thresholds, review workflow states,
 * and structural validators for Issue #7337:
 * Official Notice Translation and Plain-Language Verification Workflow.
 */

export const FEATURE_ID = 'official-notice-translation-verification';
export const ISSUE_NUMBER = 7337;
export const SCHEMA_VERSION = '1.0.0';
export const CATALOG_RULE_VERSION = '2026.12-r1';
export const DEFAULT_REFERENCE_DATE = '2026-12-28';
export const AGING_AFTER_DAYS = 90;
export const STALE_AFTER_DAYS = 180;

export const GOVERNANCE_TIERS = Object.freeze([
  'central',
  'state',
  'district',
  'local_body',
]);

export const GOVERNANCE_TIER_LABELS = Object.freeze({
  central: { en: 'Central / Union', hi: 'केंद्र / संघ सरकार' },
  state: { en: 'State / Union Territory', hi: 'राज्य / केंद्र शासित प्रदेश' },
  district: { en: 'District Administration', hi: 'जिला प्रशासन' },
  local_body: { en: 'Local Body / Municipality / Panchayat', hi: 'स्थानीय निकाय / नगर पालिका / पंचायत' },
});

export const DATA_QUALITY_STATUSES = Object.freeze([
  'verified',
  'aging',
  'stale',
  'missing',
  'conflicting',
  'expired',
  'unavailable',
]);

export const REVIEW_STATUSES = Object.freeze([
  'draft',
  'needs_legal_check',
  'bilingual_reviewed',
  'approved_informational',
  'flagged_ambiguity',
  'superseded',
]);

export const REVIEW_STATUS_LABELS = Object.freeze({
  draft: { en: 'Draft (Unverified)', hi: 'प्रारूप (असत्यापित)' },
  needs_legal_check: { en: 'Needs Legal-Meaning Check', hi: 'कानूनी अर्थ जाँच आवश्यक' },
  bilingual_reviewed: { en: 'Bilingual Reviewed', hi: 'द्विभाषी समीक्षा पूर्ण' },
  approved_informational: { en: 'Approved (Informational Only)', hi: 'स्वीकृत (केवल सूचनात्मक)' },
  flagged_ambiguity: { en: 'Flagged: Ambiguity / Conflict', hi: 'चिह्नित: अस्पष्टता / विरोधाभास' },
  superseded: { en: 'Superseded by Newer Notice', hi: 'नए नोटिस द्वारा प्रतिस्थापित' },
});

export const NOTICE_CATEGORIES = Object.freeze([
  'statutory_deadline',
  'fee_tariff_revision',
  'public_hearing_objection',
  'service_compliance_order',
]);

export const CLAIM_TYPES = Object.freeze([
  'rule',
  'fee',
  'deadline',
  'authority',
]);

export const RECORD_PROVENANCE_TYPES = Object.freeze({
  OFFICIAL_SOURCE_INDEX: 'official_source_index',
  ILLUSTRATIVE_SAMPLE: 'illustrative_sample',
  USER_ENTERED: 'user_entered',
});

export const LEGAL_MEANING_CHECKS = Object.freeze([
  {
    key: 'negationPreserved',
    en: 'Negations preserved ("not", "except", "shall not", "unless")',
    hi: 'नकारात्मक शर्तें सुरक्षित ("नहीं", "सिवाय", "जब तक नहीं")',
  },
  {
    key: 'modalsPreserved',
    en: 'Obligation verbs preserved ("shall/must" vs "may")',
    hi: 'अनिवार्यता/विकल्प क्रियाएँ सुरक्षित ("होगा/अनिवार्य" बनाम "सकता है")',
  },
  {
    key: 'numbersAndDatesExact',
    en: 'All fees, amounts, dates, and day-counts match original exactly',
    hi: 'सभी शुल्क, राशियाँ, तिथियाँ और दिन-सीमाएँ मूल नोटिस से सटीक मेल खाती हैं',
  },
  {
    key: 'exceptionsRetained',
    en: 'Exemptions, provisos, and conditions are not dropped',
    hi: 'छूट, परंतुकों और शर्तों को हटाया नहीं गया है',
  },
  {
    key: 'authorityMatched',
    en: 'Issuing authority, tier, and jurisdiction match original notice',
    hi: 'जारी करने वाला प्राधिकारी, स्तर और क्षेत्राधिकार मूल से मेल खाते हैं',
  },
]);

export const REVIEW_ALLOWED_TRANSITIONS = Object.freeze({
  draft: ['needs_legal_check', 'flagged_ambiguity'],
  needs_legal_check: ['bilingual_reviewed', 'flagged_ambiguity', 'draft'],
  bilingual_reviewed: ['approved_informational', 'needs_legal_check', 'flagged_ambiguity'],
  approved_informational: ['flagged_ambiguity', 'superseded'],
  flagged_ambiguity: ['needs_legal_check', 'superseded'],
  superseded: [],
});

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_PATTERN.test(value.trim())) {
    return false;
  }
  const trimmed = value.trim();
  const parsed = new Date(`${trimmed}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(trimmed);
}

export function validateSourceMetadata(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source entry must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') errors.push('Missing source id.');
  if (!source.title || typeof source.title !== 'string') errors.push('Missing source title.');
  if (!source.authority || typeof source.authority !== 'string') errors.push('Missing authority name.');
  if (!GOVERNANCE_TIERS.includes(source.tier)) {
    errors.push(`Invalid governance tier: ${String(source.tier)}.`);
  }
  if (!source.geography || typeof source.geography !== 'string') errors.push('Missing geography scope.');
  if (!source.ruleVersion || typeof source.ruleVersion !== 'string') errors.push('Missing ruleVersion.');
  if (source.sourceUrl !== null && typeof source.sourceUrl !== 'string') {
    errors.push('sourceUrl must be a string or null.');
  }
  if (source.lastVerifiedDate !== null && !isIsoDate(source.lastVerifiedDate)) {
    errors.push(`Invalid lastVerifiedDate: ${String(source.lastVerifiedDate)}.`);
  }
  if (source.expiryDate !== null && source.expiryDate !== undefined && !isIsoDate(source.expiryDate)) {
    errors.push(`Invalid expiryDate: ${String(source.expiryDate)}.`);
  }
  if (
    source.declaredStatus &&
    !['verified', 'stale', 'missing', 'conflicting', 'expired', 'unavailable'].includes(
      source.declaredStatus,
    )
  ) {
    errors.push(`Invalid declaredStatus: ${String(source.declaredStatus)}.`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateClaimItem(claim, sourceIds) {
  const errors = [];
  if (!claim || typeof claim !== 'object') {
    return { valid: false, errors: ['Claim item must be an object.'] };
  }
  if (!CLAIM_TYPES.includes(claim.type)) {
    errors.push(`Invalid claim type: ${String(claim.type)}.`);
  }
  if (!claim.label || typeof claim.label !== 'string') {
    errors.push('Claim label is required.');
  }
  if (!claim.value || typeof claim.value !== 'string') {
    errors.push('Claim value is required.');
  }
  if (!claim.sourceId || typeof claim.sourceId !== 'string') {
    errors.push(`Claim "${claim.label || 'unnamed'}" is missing a sourceId link.`);
  } else if (sourceIds && !sourceIds.has(claim.sourceId)) {
    errors.push(`Claim "${claim.label || 'unnamed'}" references unknown sourceId: ${claim.sourceId}.`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateNoticeEntry(notice, sourceIds) {
  const errors = [];
  if (!notice || typeof notice !== 'object') {
    return { valid: false, errors: ['Notice must be an object.'] };
  }
  if (!notice.id || typeof notice.id !== 'string') errors.push('Missing notice id.');
  if (!notice.title?.en || !notice.title?.hi) errors.push('Bilingual notice title (en & hi) is required.');
  if (!GOVERNANCE_TIERS.includes(notice.tier)) errors.push(`Invalid notice tier: ${String(notice.tier)}.`);
  if (!NOTICE_CATEGORIES.includes(notice.category)) {
    errors.push(`Invalid notice category: ${String(notice.category)}.`);
  }
  if (!REVIEW_STATUSES.includes(notice.reviewStatus)) {
    errors.push(`Invalid review status: ${String(notice.reviewStatus)}.`);
  }
  if (!notice.authoritativeLanguage) errors.push('authoritativeLanguage is required.');
  if (!notice.sourceId || (sourceIds && !sourceIds.has(notice.sourceId))) {
    errors.push(`Notice primary sourceId missing or unknown: ${String(notice.sourceId)}.`);
  }
  if (!Array.isArray(notice.clauses) || notice.clauses.length === 0) {
    errors.push('At least one clause is required.');
  } else {
    notice.clauses.forEach((clause, idx) => {
      if (!clause.originalText) errors.push(`Clause ${idx + 1} missing originalText.`);
      if (!clause.plainEn || !clause.plainHi) {
        errors.push(`Clause ${idx + 1} requires bilingual plain-language summaries (en & hi).`);
      }
      if (!Array.isArray(clause.claims) || clause.claims.length === 0) {
        errors.push(`Clause ${idx + 1} must declare traceable claims.`);
      } else {
        clause.claims.forEach((claim) => {
          errors.push(...validateClaimItem(claim, sourceIds).errors);
        });
      }
    });
  }
  if (!Array.isArray(notice.versionHistory) || notice.versionHistory.length === 0) {
    errors.push('Notice must include immutable versionHistory.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateDraftSchema(draft) {
  const errors = [];
  if (!draft || typeof draft !== 'object') {
    return { valid: false, errors: ['Draft must be an object.'] };
  }
  if (!draft.id || typeof draft.id !== 'string') errors.push('Missing draft id.');
  if (!draft.noticeRefMasked || typeof draft.noticeRefMasked !== 'string') {
    errors.push('Missing masked notice reference.');
  }
  if (!draft.stateCode || typeof draft.stateCode !== 'string') errors.push('Missing stateCode.');
  if (!GOVERNANCE_TIERS.includes(draft.tier)) errors.push('Invalid tier.');
  if (!REVIEW_STATUSES.includes(draft.reviewStatus)) errors.push('Invalid reviewStatus.');
  if (draft.lastVerifiedDate && !isIsoDate(draft.lastVerifiedDate)) {
    errors.push('Invalid lastVerifiedDate.');
  }
  if (!draft.plainEn || typeof draft.plainEn !== 'string') errors.push('Missing plainEn summary.');
  if (!draft.plainHi || typeof draft.plainHi !== 'string') errors.push('Missing plainHi summary.');
  return { valid: errors.length === 0, errors };
}
