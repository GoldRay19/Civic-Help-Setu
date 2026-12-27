/**
 * @file schemas.js
 * @description Explicit schema parsers and validators for the Public Mine Rehabilitation
 * and Resettlement Entitlement Document Navigator (#6211).
 *
 * Enforces strict separation between authoritative source records and editorial
 * explanations, validates ISO calendar dates, requires explicit jurisdiction and
 * date metadata fields, and flags missing or malformed records for review.
 */

import { validateOfficialUrl } from './privacy.js';

export const IMPACT_PATHWAYS = ['land_acquisition', 'displacement', 'livelihood'];

export const DOCUMENT_STATUSES = [
  'current',
  'superseded',
  'corrected',
  'draft',
  'conflicting',
  'unavailable',
];

export const AVAILABILITY_STATUSES = [
  'available',
  'restricted',
  'missing',
  'broken_link',
  'pending_gazette',
];

export const REVIEW_STATUSES = [
  'reviewed',
  'draft',
  'pending_review',
  'needs_translation_review',
];

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Strictly parses an ISO YYYY-MM-DD date string into a UTC timestamp (ms).
 * Rejects rollover dates such as 2026-02-30.
 *
 * @param {string} dateStr
 * @returns {{ valid: boolean, timestamp: number | null, iso: string }}
 */
export function parseIsoDateStrict(dateStr) {
  if (typeof dateStr !== 'string') {
    return { valid: false, timestamp: null, iso: '' };
  }
  const trimmed = dateStr.trim();
  const match = ISO_DATE_RE.exec(trimmed);
  if (!match) {
    return { valid: false, timestamp: null, iso: '' };
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day));
  const roundTrips =
    utc.getUTCFullYear() === year &&
    utc.getUTCMonth() === month - 1 &&
    utc.getUTCDate() === day;
  if (!roundTrips) {
    return { valid: false, timestamp: null, iso: '' };
  }
  return { valid: true, timestamp: utc.getTime(), iso: trimmed };
}

/**
 * Validates a single authoritative source document record.
 * Required explicit metadata: jurisdiction, sourceUrl, effectiveDate, publicationDate, lastVerifiedDate.
 *
 * @param {object} doc
 * @returns {{ valid: boolean, errors: string[], warnings: string[], urlCheck: object }}
 */
export function validateSourceDocument(doc) {
  const errors = [];
  const warnings = [];

  if (!doc || typeof doc !== 'object') {
    return {
      valid: false,
      errors: ['Source document must be an object.'],
      warnings: [],
      urlCheck: validateOfficialUrl(''),
    };
  }

  const requiredStrings = [
    'id',
    'projectId',
    'phaseId',
    'title',
    'documentNumber',
    'version',
    'issuingAuthority',
    'jurisdiction',
    'clauseRef',
  ];
  for (const field of requiredStrings) {
    if (typeof doc[field] !== 'string' || !doc[field].trim()) {
      errors.push(`Missing required field: ${field}`);
    }
  }

  if (typeof doc.pageNumber !== 'number' || !Number.isInteger(doc.pageNumber) || doc.pageNumber < 1) {
    errors.push('pageNumber must be a positive integer.');
  }

  if (!DOCUMENT_STATUSES.includes(doc.status)) {
    errors.push(`Invalid document status: ${String(doc.status)}`);
  }

  if (!AVAILABILITY_STATUSES.includes(doc.availability)) {
    errors.push(`Invalid availability status: ${String(doc.availability)}`);
  }

  if (!Array.isArray(doc.pathways) || doc.pathways.length === 0) {
    errors.push('pathways must be a non-empty array.');
  } else {
    for (const p of doc.pathways) {
      if (!IMPACT_PATHWAYS.includes(p)) {
        errors.push(`Unknown impact pathway: ${String(p)}`);
      }
    }
  }

  const pub = parseIsoDateStrict(doc.publicationDate);
  const eff = parseIsoDateStrict(doc.effectiveDate);
  const ver = parseIsoDateStrict(doc.lastVerifiedDate);

  if (!pub.valid) errors.push(`Invalid publicationDate: ${String(doc.publicationDate)}`);
  if (!eff.valid) errors.push(`Invalid effectiveDate: ${String(doc.effectiveDate)}`);
  if (!ver.valid) errors.push(`Invalid lastVerifiedDate: ${String(doc.lastVerifiedDate)}`);

  if (pub.valid && eff.valid && eff.timestamp < pub.timestamp) {
    warnings.push('effectiveDate precedes publicationDate (retrospective order — confirm in gazette).');
  }
  if (pub.valid && ver.valid && ver.timestamp < pub.timestamp) {
    errors.push('lastVerifiedDate cannot precede publicationDate.');
  }

  const urlCheck = validateOfficialUrl(doc.sourceUrl);
  if (doc.availability === 'missing' || doc.availability === 'broken_link') {
    if (!urlCheck.isOfficialDomain) {
      warnings.push(`Source URL status is "${urlCheck.status}" for unavailable record; flagged for editorial follow-up.`);
    }
  } else if (!urlCheck.valid) {
    errors.push(`Invalid or non-official sourceUrl (${urlCheck.status}).`);
  }

  if (doc.status === 'superseded' && !doc.supersededBy) {
    warnings.push('Superseded document does not specify supersededBy reference.');
  }
  if (doc.status === 'corrected' && !doc.correctsDocId) {
    warnings.push('Corrected document does not specify correctsDocId reference.');
  }
  if (doc.status === 'conflicting' && !doc.conflictNote) {
    warnings.push('Conflicting document lacks a conflictNote describing the discrepancy.');
  }

  return { valid: errors.length === 0, errors, warnings, urlCheck };
}

/**
 * Validates an editorial explanation record (must remain separate from source records
 * and link back to an exact sourceId, clauseRef, and pageNumber).
 *
 * @param {object} explanation
 * @param {Set<string>} knownSourceIds
 * @returns {{ valid: boolean, errors: string[], warnings: string[] }}
 */
export function validateEditorialExplanation(explanation, knownSourceIds = new Set()) {
  const errors = [];
  const warnings = [];

  if (!explanation || typeof explanation !== 'object') {
    return { valid: false, errors: ['Editorial explanation must be an object.'], warnings: [] };
  }

  for (const field of ['id', 'sourceId', 'pathway', 'category', 'title', 'clauseRef', 'plainSummary']) {
    if (typeof explanation[field] !== 'string' || !explanation[field].trim()) {
      errors.push(`Missing required editorial field: ${field}`);
    }
  }

  if (!IMPACT_PATHWAYS.includes(explanation.pathway)) {
    errors.push(`Invalid pathway on editorial record: ${String(explanation.pathway)}`);
  }

  if (
    typeof explanation.pageNumber !== 'number' ||
    !Number.isInteger(explanation.pageNumber) ||
    explanation.pageNumber < 1
  ) {
    errors.push('Editorial pageNumber must be a positive integer.');
  }

  if (!REVIEW_STATUSES.includes(explanation.reviewStatus)) {
    errors.push(`Invalid reviewStatus: ${String(explanation.reviewStatus)}`);
  }

  if (knownSourceIds.size > 0 && !knownSourceIds.has(explanation.sourceId)) {
    warnings.push(`Editorial record references unknown sourceId: ${explanation.sourceId}`);
  }

  if (explanation.recordLayer !== 'editorial') {
    errors.push('Editorial explanation must declare recordLayer="editorial".');
  }

  if (explanation.reviewStatus === 'reviewed' && !parseIsoDateStrict(explanation.lastReviewedDate).valid) {
    warnings.push('Reviewed editorial explanation is missing a valid lastReviewedDate.');
  }

  return { valid: errors.length === 0, errors, warnings };
}

/**
 * Validates a community meeting summary record.
 * Enforces separate arrays for verifiedFacts and residentFeedback.
 *
 * @param {object} meeting
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateMeetingSummary(meeting) {
  const errors = [];
  if (!meeting || typeof meeting !== 'object') {
    return { valid: false, errors: ['Meeting summary must be an object.'] };
  }
  for (const field of ['id', 'projectId', 'phaseId', 'title', 'jurisdiction']) {
    if (typeof meeting[field] !== 'string' || !meeting[field].trim()) {
      errors.push(`Missing required meeting field: ${field}`);
    }
  }
  if (!parseIsoDateStrict(meeting.meetingDate).valid) {
    errors.push(`Invalid meetingDate: ${String(meeting.meetingDate)}`);
  }
  if (!Array.isArray(meeting.verifiedFacts)) {
    errors.push('verifiedFacts must be an array.');
  }
  if (!Array.isArray(meeting.residentFeedback)) {
    errors.push('residentFeedback must be an array.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Parses raw document JSON safely and validates each entry.
 * Useful when importing updated public records packs for maintainer verification.
 *
 * @param {string | object[]} rawInput
 * @returns {{ ok: boolean, records: object[], invalid: Array<{ index: number, id: string, errors: string[] }>, parseError: string | null }}
 */
export function parseDocumentPack(rawInput) {
  let parsed = rawInput;
  if (typeof rawInput === 'string') {
    try {
      parsed = JSON.parse(rawInput);
    } catch (err) {
      return {
        ok: false,
        records: [],
        invalid: [],
        parseError: `Malformed document pack JSON: ${err instanceof Error ? err.message : 'parse error'}`,
      };
    }
  }

  if (!Array.isArray(parsed)) {
    return {
      ok: false,
      records: [],
      invalid: [],
      parseError: 'Document pack must be an array of source document records.',
    };
  }

  const records = [];
  const invalid = [];

  parsed.forEach((entry, index) => {
    const check = validateSourceDocument(entry);
    if (check.valid) {
      records.push(entry);
    } else {
      invalid.push({
        index,
        id: entry && typeof entry.id === 'string' ? entry.id : `row-${index}`,
        errors: check.errors,
      });
    }
  });

  return {
    ok: invalid.length === 0,
    records,
    invalid,
    parseError: null,
  };
}
