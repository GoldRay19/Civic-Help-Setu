/**
 * @file schema.js
 * @description Validation schemas for dock records, jurisdiction rules, and
 * privacy-safe safety defect drafts (#6108).
 */

import {
  DEFECT_CATEGORIES,
  JURISDICTION_TIERS,
  VERIFICATION_STATUSES,
} from './catalog.js';
import { detectSensitiveData, isSafeHttpUrl } from './privacy.js';

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseIsoDateStrict(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  const match = ISO_DATE_RE.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return dt;
}

function validateProvenanceBase(record = {}) {
  const errors = [];
  const warnings = [];

  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object.'], warnings: [] };
  }

  if (!String(record.id || '').trim()) errors.push('Missing record id.');
  if (!String(record.issuingAuthority || '').trim()) {
    errors.push('Missing issuingAuthority.');
  }
  if (!JURISDICTION_TIERS.includes(record.jurisdiction)) {
    errors.push(
      `Invalid jurisdiction "${record.jurisdiction}". Expected one of: ${JURISDICTION_TIERS.join(', ')}.`,
    );
  }
  if (!VERIFICATION_STATUSES.includes(record.verificationStatus)) {
    errors.push(
      `Invalid verificationStatus "${record.verificationStatus}".`,
    );
  }

  if (!record.sourceUrl) {
    errors.push('Missing sourceUrl.');
  } else if (!isSafeHttpUrl(record.sourceUrl)) {
    errors.push('Unsafe or malformed sourceUrl (only http/https URLs allowed).');
  }

  const pubDate = parseIsoDateStrict(record.publicationDate);
  if (!pubDate) warnings.push('Missing or invalid publicationDate (YYYY-MM-DD).');

  const effDate = parseIsoDateStrict(record.effectiveDate);
  if (!effDate) warnings.push('Missing or invalid effectiveDate (YYYY-MM-DD).');

  if (pubDate && effDate && effDate.getTime() < pubDate.getTime()) {
    warnings.push('effectiveDate is earlier than publicationDate; review record timeline.');
  }

  const verifiedDate = parseIsoDateStrict(record.lastVerifiedAt);
  if (!verifiedDate) {
    warnings.push('Missing or invalid lastVerifiedAt (YYYY-MM-DD).');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

export function validateDockRecord(dock = {}) {
  const base = validateProvenanceBase(dock);
  const errors = [...base.errors];
  const warnings = [...base.warnings];

  if (!String(dock.dockCode || '').trim()) errors.push('Missing dockCode.');
  if (!String(dock.name || '').trim()) errors.push('Missing dock station name.');
  if (!String(dock.corridor || '').trim()) warnings.push('Missing corridor label.');

  if (dock.liveFeedStatus && dock.liveFeedStatus !== 'not_connected') {
    errors.push('Fabricated live feed status is not permitted without an official live integration.');
  }

  if (dock.publishedCapacity === null || dock.publishedCapacity === undefined) {
    warnings.push('publishedCapacity is missing; record should be flagged incomplete.');
  } else if (!Number.isInteger(dock.publishedCapacity) || dock.publishedCapacity < 0) {
    errors.push('publishedCapacity must be a non-negative integer or null.');
  }

  if (dock.verificationStatus === 'superseded' && !dock.supersededById) {
    warnings.push('Superseded dock record should link to supersededById.');
  }

  return {
    valid: errors.length === 0,
    incomplete: warnings.some((w) => /missing|incomplete/i.test(w)) || dock.verificationStatus === 'incomplete',
    errors,
    warnings,
  };
}

export function validateRuleRecord(rule = {}) {
  const base = validateProvenanceBase(rule);
  const errors = [...base.errors];
  const warnings = [...base.warnings];

  if (!String(rule.title || '').trim()) errors.push('Missing rule title.');
  if (!String(rule.summary || '').trim()) errors.push('Missing plain-language rule summary.');
  if (!Array.isArray(rule.amendmentHistory) || rule.amendmentHistory.length === 0) {
    warnings.push('amendmentHistory is empty; add at least one baseline version entry.');
  }
  if (rule.verificationStatus === 'superseded' && !rule.supersededById) {
    warnings.push('Superseded rule record should reference supersededById.');
  }
  if (rule.verificationStatus === 'conflicting' && !rule.conflictWithId) {
    warnings.push('Conflicting rule record should reference conflictWithId.');
  }

  return {
    valid: errors.length === 0,
    incomplete: warnings.some((w) => /missing|empty/i.test(w)) || rule.verificationStatus === 'incomplete',
    errors,
    warnings,
  };
}

const VALID_CATEGORY_IDS = new Set(DEFECT_CATEGORIES.map((c) => c.id));
const VALID_SEVERITIES = new Set(['critical_safety', 'moderate_safety', 'maintenance']);

export function validateDefectDraft(draft = {}) {
  const errors = [];
  const warnings = [];

  if (!String(draft.dockId || '').trim() && !String(draft.dockCode || '').trim()) {
    errors.push('Select a dock station or enter a dock code.');
  }

  if (!parseIsoDateStrict(draft.observedAt)) {
    errors.push('Enter a valid observation date (YYYY-MM-DD).');
  }

  if (!VALID_CATEGORY_IDS.has(draft.categoryId)) {
    errors.push('Choose a valid defect category.');
  }

  if (!VALID_SEVERITIES.has(draft.severity)) {
    errors.push('Choose a valid safety severity level.');
  }

  const summary = String(draft.summary || '').trim();
  if (summary.length < 10) {
    errors.push('Describe the defect in at least 10 characters.');
  } else if (summary.length > 600) {
    errors.push('Keep the defect summary under 600 characters.');
  }

  const combinedText = [
    draft.summary,
    draft.safetyRiskNote,
    draft.evidenceDescription,
    draft.operatorRefNote,
  ]
    .filter(Boolean)
    .join(' ');

  const sensitivity = detectSensitiveData(combinedText);
  if (!sensitivity.safe) {
    warnings.push(
      `Sensitive patterns detected and redacted: ${sensitivity.findings.join(', ')}.`,
    );
  }

  if (draft.officialStatus && draft.officialStatus !== 'not_confirmed_by_authority') {
    errors.push('User-entered defect drafts cannot set an official confirmed status.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    sensitivityFindings: sensitivity.findings,
  };
}
