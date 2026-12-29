/**
 * @file schema.js
 * @description Strict validators for ISO dates, official HTTPS .gov.in/.nic.in
 * URLs, catalog records, document organiser slots, ambiguity items, version
 * history entries, and correction reports (#7505).
 */

import {
  AMBIGUITY_CATEGORIES,
  AMBIGUITY_RESOLUTION_STATES,
  AMBIGUITY_SEVERITIES,
  CORRECTION_ISSUE_TYPES,
  DOCUMENT_SLOT_STATUSES,
  USER_ROLES,
} from './catalog.js';
import {
  detectSensitiveData,
  safeHttpUrl,
  sanitizePlainText,
  stripDisallowedKeys,
} from './privacy.js';

export const ALLOWED_FRESHNESS_STATES = Object.freeze([
  'verified',
  'outdated',
  'conflicting',
  'incomplete',
  'unavailable',
]);

export const ALLOWED_DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_demo',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const OFFICIAL_DOMAIN_RE = /(?:^|\.)(?:gov\.in|nic\.in)$/i;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const [year, month, day] = value.trim().split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export function isOfficialHttpsUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    return OFFICIAL_DOMAIN_RE.test(parsed.hostname);
  } catch {
    return false;
  }
}

export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  for (const field of ['id', 'title', 'authority', 'geography', 'ruleVersion', 'tier']) {
    if (typeof record[field] !== 'string' || !record[field].trim()) {
      errors.push(`Missing required text field: ${field}`);
    }
  }
  if (!isOfficialHttpsUrl(record.sourceUrl)) {
    errors.push('sourceUrl must be a valid HTTPS .gov.in or .nic.in URL.');
  }
  if (!isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a valid ISO date (YYYY-MM-DD).');
  }
  if (!ALLOWED_FRESHNESS_STATES.includes(record.freshnessState)) {
    errors.push(`Invalid freshnessState: ${String(record.freshnessState)}`);
  }
  if (!ALLOWED_DATA_KINDS.includes(record.dataKind)) {
    errors.push(`Invalid dataKind: ${String(record.dataKind)}`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateJurisdictionProfile(profile, sourceIds = new Set()) {
  const errors = [];
  if (!profile || typeof profile !== 'object') {
    return { valid: false, errors: ['Jurisdiction profile must be an object.'] };
  }
  for (const field of [
    'id',
    'label',
    'authorityName',
    'districtBodyLabel',
    'localBodyLabel',
    'incomeRuleNote',
    'affidavitNote',
    'ruleVersion',
    'primarySourceId',
  ]) {
    if (typeof profile[field] !== 'string' || !profile[field].trim()) {
      errors.push(`Missing jurisdiction field: ${field}`);
    }
  }
  if (!isValidIsoDate(profile.lastReviewedAt)) {
    errors.push('lastReviewedAt must be a valid ISO date (YYYY-MM-DD).');
  }
  if (!ALLOWED_FRESHNESS_STATES.includes(profile.stateOverrideState)) {
    errors.push(`Invalid stateOverrideState: ${String(profile.stateOverrideState)}`);
  }
  if (sourceIds.size > 0 && !sourceIds.has(profile.primarySourceId)) {
    errors.push(`Unknown primarySourceId: ${profile.primarySourceId}`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateWorkflowStage(stage, roleIds = new Set()) {
  const errors = [];
  if (!stage || typeof stage !== 'object') {
    return { valid: false, errors: ['Workflow stage must be an object.'] };
  }
  if (typeof stage.order !== 'number' || stage.order < 1) {
    errors.push('Stage order must be a positive number.');
  }
  for (const field of ['id', 'title', 'ownerRoleId', 'summary', 'exitCriteria', 'officialBoundary']) {
    if (typeof stage[field] !== 'string' || !stage[field].trim()) {
      errors.push(`Missing workflow stage field: ${field}`);
    }
  }
  if (roleIds.size > 0 && !roleIds.has(stage.ownerRoleId)) {
    errors.push(`Unknown ownerRoleId: ${stage.ownerRoleId}`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateRoleDefinition(role) {
  const errors = [];
  if (!role || typeof role !== 'object') {
    return { valid: false, errors: ['Role definition must be an object.'] };
  }
  for (const field of ['id', 'title', 'scope', 'description']) {
    if (typeof role[field] !== 'string' || !role[field].trim()) {
      errors.push(`Missing role field: ${field}`);
    }
  }
  // Enforce governance invariant: only official_authority may issue decisions or accept submissions.
  if (role.id !== 'official_authority') {
    if (role.canIssueOfficialDecision) {
      errors.push(`Non-authority role ${role.id} must not issue official decisions.`);
    }
    if (role.canAcceptOfficialSubmission) {
      errors.push(`Non-authority role ${role.id} must not accept official submissions.`);
    }
  }
  return { valid: errors.length === 0, errors };
}

export function validateDocumentSlotInput(input = {}) {
  const errors = [];
  const { cleaned, strippedKeys } = stripDisallowedKeys(input);
  if (strippedKeys.length > 0) {
    errors.push(
      `File uploads and credentials are blocked (${strippedKeys.join(', ')} rejected). Store metadata readiness notes only.`
    );
  }

  const title = sanitizePlainText(cleaned.title || '', { max: 100, multiline: false });
  const category = sanitizePlainText(cleaned.category || 'Supporting Evidence', {
    max: 60,
    multiline: false,
  });
  const copyType = sanitizePlainText(cleaned.copyType || 'Offline copy / note', {
    max: 120,
    multiline: false,
  });
  const status = typeof cleaned.status === 'string' ? cleaned.status : 'not_started';
  const note = sanitizePlainText(cleaned.note || '', { max: 400, multiline: true });

  const allowedStatuses = new Set(DOCUMENT_SLOT_STATUSES.map((s) => s.id));
  if (title.length < 3) {
    errors.push('Document slot title must be at least 3 characters.');
  }
  if (!allowedStatuses.has(status)) {
    errors.push('Select a valid document readiness status.');
  }

  const titleSens = detectSensitiveData(title);
  const noteSens = detectSensitiveData(note);
  if (titleSens.hasSensitive || noteSens.hasSensitive) {
    const categories = Array.from(
      new Set([...titleSens.categories, ...noteSens.categories])
    );
    errors.push(
      `Remove sensitive details or credentials before saving (${categories.join(', ')} detected; value not echoed).`
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      title,
      category,
      copyType,
      status,
      mandatory: Boolean(cleaned.mandatory),
      note,
    },
  };
}

export function validateAmbiguityEntry(input = {}) {
  const errors = [];
  const { cleaned, strippedKeys } = stripDisallowedKeys(input);
  if (strippedKeys.length > 0) {
    errors.push(`Disallowed fields rejected (${strippedKeys.join(', ')}).`);
  }

  const categoryIds = new Set(AMBIGUITY_CATEGORIES.map((c) => c.id));
  const severityIds = new Set(AMBIGUITY_SEVERITIES.map((s) => s.id));
  const resolutionIds = new Set(AMBIGUITY_RESOLUTION_STATES.map((r) => r.id));
  const roleIds = new Set(USER_ROLES.map((r) => r.id));

  const category = sanitizePlainText(cleaned.category || '', { max: 60, multiline: false });
  const severity = sanitizePlainText(cleaned.severity || 'medium', { max: 20, multiline: false });
  const summary = sanitizePlainText(cleaned.summary || '', { max: 600, multiline: true });
  const reviewerNote = sanitizePlainText(cleaned.reviewerNote || '', { max: 600, multiline: true });
  const resolutionState = sanitizePlainText(cleaned.resolutionState || 'open', {
    max: 40,
    multiline: false,
  });
  const raisedByRole = sanitizePlainText(cleaned.raisedByRole || 'applicant', {
    max: 40,
    multiline: false,
  });
  const slotId = sanitizePlainText(cleaned.slotId || '', { max: 80, multiline: false });

  if (!categoryIds.has(category)) {
    errors.push('Select a valid ambiguity category.');
  }
  if (!severityIds.has(severity)) {
    errors.push('Select a valid ambiguity severity.');
  }
  if (!resolutionIds.has(resolutionState)) {
    errors.push('Select a valid resolution state.');
  }
  if (!roleIds.has(raisedByRole)) {
    errors.push('Select a valid role.');
  }
  if (summary.length < 10) {
    errors.push('Describe the ambiguity or mismatch in at least 10 characters.');
  }

  const summarySens = detectSensitiveData(summary);
  const noteSens = detectSensitiveData(reviewerNote);
  if (summarySens.hasSensitive || noteSens.hasSensitive) {
    const categories = Array.from(
      new Set([...summarySens.categories, ...noteSens.categories])
    );
    errors.push(
      `Remove sensitive information or credentials (${categories.join(', ')} detected; value not echoed).`
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      category,
      severity,
      summary,
      reviewerNote,
      resolutionState,
      raisedByRole,
      slotId,
    },
  };
}

export function validateVersionEntry(entry) {
  const errors = [];
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: ['Version entry must be an object.'] };
  }
  for (const field of ['id', 'version', 'authorRole', 'summary']) {
    if (typeof entry[field] !== 'string' || !entry[field].trim()) {
      errors.push(`Missing version entry field: ${field}`);
    }
  }
  if (!isValidIsoDate(entry.releasedAt)) {
    errors.push('releasedAt must be a valid ISO date (YYYY-MM-DD).');
  }
  return { valid: errors.length === 0, errors };
}

export function validateCorrectionReport(input = {}) {
  const errors = [];
  const allowedIssueIds = new Set(CORRECTION_ISSUE_TYPES.map((t) => t.id));

  const issueType = sanitizePlainText(input.issueType || '', { max: 60, multiline: false });
  const geography = sanitizePlainText(input.geography || '', { max: 120, multiline: false });
  const sourceUrl = typeof input.sourceUrl === 'string' ? input.sourceUrl.trim() : '';
  const summary = sanitizePlainText(input.summary || '', { max: 1000, multiline: true });

  if (!allowedIssueIds.has(issueType)) {
    errors.push('Please select a valid correction issue type.');
  }
  if (geography.length < 2) {
    errors.push('Please specify the affected State, UT, District, or Local Body.');
  }
  if (sourceUrl && !isOfficialHttpsUrl(sourceUrl)) {
    errors.push('If provided, the reference URL must be an HTTPS .gov.in or .nic.in address.');
  }
  if (summary.length < 15) {
    errors.push('Please describe the correction in at least 15 characters.');
  }

  const summarySens = detectSensitiveData(summary);
  if (summarySens.hasSensitive) {
    errors.push(
      `Remove sensitive information before generating a draft (${summarySens.categories.join(', ')} detected; value not echoed).`
    );
  }
  const geoSens = detectSensitiveData(geography);
  if (geoSens.hasSensitive) {
    errors.push('Remove personal identifiers from the geography field.');
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: { issueType, geography, sourceUrl, summary },
  };
}
