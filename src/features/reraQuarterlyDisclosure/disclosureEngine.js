/**
 * @file disclosureEngine.js
 * @description Deterministic validation, source freshness evaluation, duplicate detection,
 * completeness scoring, quarter-over-quarter diffing, version/amendment chain tracking,
 * role-gated review notes, SHA-256 hash-chained audit logging, and printable buyer query
 * export for the RERA Project Quarterly Disclosure Completeness and Buyer Query Workbench (#6129).
 */

import {
  DISCLOSURE_STALE_AFTER_DAYS,
  JURISDICTION_LEVELS,
  JURISDICTION_RULES,
  QUARTERLY_ARTIFACTS,
  VERIFICATION_STATUSES,
} from './catalog.js';
import {
  maskProjectRef,
  redactSensitiveText,
  sanitizeForLog,
  scanSensitiveInput,
  verifyOfficialSourceUrl,
} from './privacy.js';
import {
  GENESIS_AUDIT_HASH,
  canonicalStringify,
  sha256Hex,
} from '../../services/privacyIntegrityService.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const QUARTER_RE = /^\d{4}-Q[1-4]$/;
const VALID_JURISDICTION_LEVELS = new Set(JURISDICTION_LEVELS.map((l) => l.id));

export const ALLOWED_ROLES = Object.freeze({
  citizen: {
    id: 'citizen',
    label: 'Citizen / Homebuyer',
    canAddUserNote: true,
    canAddReviewerNote: false,
    canChangeVerificationStatus: false,
    canResolveReviewFlag: false,
  },
  reviewer: {
    id: 'reviewer',
    label: 'Authorized Reviewer',
    canAddUserNote: true,
    canAddReviewerNote: true,
    canChangeVerificationStatus: true,
    canResolveReviewFlag: true,
  },
  editor: {
    id: 'editor',
    label: 'Registry Editor',
    canAddUserNote: true,
    canAddReviewerNote: true,
    canChangeVerificationStatus: true,
    canResolveReviewFlag: true,
  },
});

function parseIsoDate(dateStr) {
  if (typeof dateStr !== 'string' || !ISO_DATE_RE.test(dateStr.trim())) return null;
  const parsed = new Date(`${dateStr.trim()}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function daysBetweenIso(earlierIso, laterIso) {
  const start = parseIsoDate(earlierIso);
  const end = parseIsoDate(laterIso);
  if (!start || !end) return null;
  return Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
}

export function normalizeText(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function getRolePermissions(role = 'citizen') {
  return ALLOWED_ROLES[role] || ALLOWED_ROLES.citizen;
}

/**
 * Evaluates record freshness, expiry, completeness, and explicit conflict/unavailable/superseded flags.
 * Never fabricates a "verified" status.
 */
export function evaluateDisclosureStatus(record, asOfDate = new Date().toISOString().slice(0, 10)) {
  const flags = [];
  if (!record || typeof record !== 'object') {
    return { effectiveStatus: 'unverified', ageDays: null, isStale: true, flags: ['invalid_record'] };
  }

  const completeness = calculateCompleteness(record);
  const ageDays = daysBetweenIso(record.lastVerifiedAt, asOfDate);
  const isStale = ageDays === null || ageDays > DISCLOSURE_STALE_AFTER_DAYS;

  if (record.verificationStatus === 'superseded') flags.push('superseded');
  if (record.verificationStatus === 'unavailable') flags.push('unavailable');
  if (record.verificationStatus === 'conflicting') flags.push('conflicting');
  if (record.verificationStatus === 'unverified') flags.push('unverified');
  if (isStale) flags.push(ageDays === null ? 'missing_verification_date' : 'stale');
  if (completeness.missingRequired.length > 0 && record.verificationStatus !== 'unavailable') {
    flags.push('incomplete');
  }

  // Deterministic precedence for summary badge
  let effectiveStatus = record.verificationStatus || 'unverified';
  if (record.verificationStatus === 'superseded') effectiveStatus = 'superseded';
  else if (record.verificationStatus === 'unavailable') effectiveStatus = 'unavailable';
  else if (record.verificationStatus === 'conflicting') effectiveStatus = 'conflicting';
  else if (isStale && effectiveStatus === 'verified') effectiveStatus = 'stale';
  else if (completeness.missingRequired.length > 0 && effectiveStatus === 'verified') effectiveStatus = 'incomplete';

  if (!VERIFICATION_STATUSES[effectiveStatus]) {
    effectiveStatus = 'unverified';
  }

  return {
    effectiveStatus,
    statusMeta: VERIFICATION_STATUSES[effectiveStatus],
    ageDays,
    isStale,
    flags: [...new Set(flags)],
    completeness,
  };
}

/**
 * Computes required vs optional artifact completeness for one quarterly disclosure.
 */
export function calculateCompleteness(record) {
  const artifacts = (record && typeof record.artifacts === 'object' && record.artifacts) || {};
  const required = QUARTERLY_ARTIFACTS.filter((a) => a.required);
  const optional = QUARTERLY_ARTIFACTS.filter((a) => !a.required);

  const presentRequired = [];
  const missingRequired = [];
  for (const item of required) {
    if (artifacts[item.id]?.present === true) presentRequired.push(item);
    else missingRequired.push(item);
  }

  const presentOptional = [];
  const missingOptional = [];
  for (const item of optional) {
    if (artifacts[item.id]?.present === true) presentOptional.push(item);
    else missingOptional.push(item);
  }

  const percent = required.length > 0
    ? Math.round((presentRequired.length / required.length) * 100)
    : 0;

  return {
    requiredTotal: required.length,
    requiredPresentCount: presentRequired.length,
    optionalTotal: optional.length,
    optionalPresentCount: presentOptional.length,
    percent,
    presentRequired,
    missingRequired,
    presentOptional,
    missingOptional,
  };
}

/**
 * Validates a quarterly disclosure record schema, jurisdiction boundaries, official source URL,
 * dates, and PII cleanliness.
 */
export function validateDisclosureRecord(record) {
  const errors = [];
  const warnings = [];

  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object.'], warnings: [], piiCategories: [] };
  }

  const requiredStrings = [
    ['projectTitle', 'Project title is required.'],
    ['projectRef', 'Project registration reference is required.'],
    ['issuingAuthority', 'Issuing authority is required.'],
    ['jurisdiction', 'State/UT jurisdiction is required.'],
    ['quarter', 'Reporting quarter (e.g. 2026-Q2) is required.'],
    ['publicationDate', 'Publication date (YYYY-MM-DD) is required.'],
  ];

  for (const [field, msg] of requiredStrings) {
    if (!String(record[field] ?? '').trim()) {
      errors.push(msg);
    }
  }

  if (record.jurisdiction && !JURISDICTION_RULES[record.jurisdiction]) {
    errors.push(`Unsupported jurisdiction "${record.jurisdiction}". Keep rules separated by supported authority.`);
  }

  if (!record.jurisdictionLevel || !VALID_JURISDICTION_LEVELS.has(record.jurisdictionLevel)) {
    errors.push('Jurisdiction level must be one of national, state, district, municipal, or agency.');
  }

  if (record.quarter && !QUARTER_RE.test(String(record.quarter).trim())) {
    errors.push('Quarter must follow YYYY-Q# format (for example, 2026-Q2).');
  }

  if (record.publicationDate && !parseIsoDate(record.publicationDate)) {
    errors.push('Publication date must be a valid YYYY-MM-DD date.');
  }
  if (record.effectiveDate && !parseIsoDate(record.effectiveDate)) {
    errors.push('Effective date must be a valid YYYY-MM-DD date.');
  }
  if (record.lastVerifiedAt && !parseIsoDate(record.lastVerifiedAt)) {
    errors.push('Last verified date must be a valid YYYY-MM-DD date.');
  }
  if (record.declaredCompletionDate && !parseIsoDate(record.declaredCompletionDate)) {
    errors.push('Declared completion date must be a valid YYYY-MM-DD date.');
  }

  if (record.effectiveDate && record.publicationDate && parseIsoDate(record.effectiveDate) && parseIsoDate(record.publicationDate)) {
    const gap = daysBetweenIso(record.effectiveDate, record.publicationDate);
    if (gap !== null && gap < -366) {
      warnings.push('Publication date is more than a year before the effective date; double-check source dates.');
    }
  }

  const urlCheck = verifyOfficialSourceUrl(record.sourceUrl);
  if (!urlCheck.valid) {
    errors.push(urlCheck.reason);
  }

  if (record.verificationStatus && !VERIFICATION_STATUSES[record.verificationStatus]) {
    errors.push(`Unknown verification status "${record.verificationStatus}".`);
  }

  if (!record.lastVerifiedAt) {
    warnings.push('No last-verified date supplied — record will be treated as unverified/stale.');
  }

  if (record.physicalProgressPercent != null && record.physicalProgressPercent !== '') {
    const pct = Number(record.physicalProgressPercent);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      errors.push('Physical progress percentage must be between 0 and 100.');
    }
  }

  if (record.soldUnitsCount != null && record.totalUnitsCount != null && record.soldUnitsCount !== '' && record.totalUnitsCount !== '') {
    const sold = Number(record.soldUnitsCount);
    const total = Number(record.totalUnitsCount);
    if (sold < 0 || total < 0 || sold > total) {
      errors.push('Sold/booked units cannot be negative or exceed total units.');
    }
  }

  const freeText = [record.projectTitle, record.promoterLabel, record.amendmentNote, record.issuingAuthority]
    .filter(Boolean)
    .join(' ');
  const pii = scanSensitiveInput(freeText);
  if (pii.blocked) {
    warnings.push(`Sensitive content detected (${pii.categories.join(', ')}) and will be redacted before saving.`);
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    piiCategories: pii.categories,
    urlCheck,
  };
}

/**
 * Detects duplicate or conflicting candidate entries against existing disclosure records.
 */
export function detectDuplicateDisclosures(candidate, existingRecords = []) {
  if (!candidate || typeof candidate !== 'object') return [];
  const candRef = normalizeText(candidate.projectRef);
  const candTitle = normalizeText(candidate.projectTitle);
  const candQuarter = String(candidate.quarter || '').trim();
  const candVersion = Number(candidate.version || 1);

  const matches = [];
  for (const existing of existingRecords) {
    if (!existing || existing.id === candidate.id) continue;
    const exRef = normalizeText(existing.projectRef);
    const exTitle = normalizeText(existing.projectTitle);
    const exQuarter = String(existing.quarter || '').trim();
    const exVersion = Number(existing.version || 1);

    const sameJurisdiction = existing.jurisdiction === candidate.jurisdiction;
    const sameRef = candRef && exRef && candRef === exRef;
    const sameQuarter = candQuarter && exQuarter && candQuarter === exQuarter;
    const sameTitle = candTitle && exTitle && candTitle === exTitle;

    if (sameJurisdiction && sameRef && sameQuarter && exVersion === candVersion) {
      matches.push({
        existingId: existing.id,
        matchType: 'exact_duplicate',
        reason: `Same jurisdiction, project reference, quarter (${candQuarter}), and version (v${candVersion}).`,
      });
    } else if (sameJurisdiction && sameRef && sameQuarter && exVersion !== candVersion) {
      matches.push({
        existingId: existing.id,
        matchType: 'amendment_version_candidate',
        reason: `Same project and quarter (${candQuarter}) with a different version (existing v${exVersion} vs new v${candVersion}). Mark supersedesId if this amends it.`,
      });
    } else if (sameJurisdiction && sameTitle && sameQuarter && !sameRef) {
      matches.push({
        existingId: existing.id,
        matchType: 'possible_duplicate_title',
        reason: `Matching project title and quarter (${candQuarter}) with a different registration reference.`,
      });
    }
  }

  return matches;
}

/**
 * Builds chronological source version / amendment history for a project + quarter.
 */
export function buildAmendmentHistory(records = [], projectRef = '') {
  const target = normalizeText(projectRef);
  return records
    .filter((r) => !target || normalizeText(r.projectRef) === target)
    .slice()
    .sort((a, b) => {
      if (a.quarter !== b.quarter) return String(a.quarter).localeCompare(String(b.quarter));
      const vDiff = Number(a.version || 1) - Number(b.version || 1);
      if (vDiff !== 0) return vDiff;
      return String(a.publicationDate || '').localeCompare(String(b.publicationDate || ''));
    })
    .map((r) => ({
      id: r.id,
      quarter: r.quarter,
      version: Number(r.version || 1),
      supersedesId: r.supersedesId || null,
      publicationDate: r.publicationDate || null,
      lastVerifiedAt: r.lastVerifiedAt || null,
      verificationStatus: r.verificationStatus || 'unverified',
      amendmentNote: redactSensitiveText(r.amendmentNote || '').text,
      sourceUrl: r.sourceUrl,
    }));
}

/**
 * Compares two quarterly disclosures side-by-side and flags shifts, stalls,
 * regressions, newly missing certificates, and jurisdiction mismatches.
 */
export function compareReportingPeriods(earlier, later, asOfDate = new Date().toISOString().slice(0, 10)) {
  if (!earlier || !later) {
    return { comparable: false, reason: 'Select two disclosure records to compare.' };
  }

  const warnings = [];
  const findings = [];
  const sameJurisdiction = earlier.jurisdiction === later.jurisdiction;
  const sameProject = normalizeText(earlier.projectRef) === normalizeText(later.projectRef);

  if (!sameJurisdiction) {
    warnings.push('Records belong to different state jurisdictions — rules and form numbering may differ.');
  }
  if (!sameProject) {
    warnings.push('Records have different registration references — treat this as a cross-project comparison only.');
  }

  const earlierEval = evaluateDisclosureStatus(earlier, asOfDate);
  const laterEval = evaluateDisclosureStatus(later, asOfDate);

  // Physical progress diff
  const pA = earlier.physicalProgressPercent;
  const pB = later.physicalProgressPercent;
  let progressDelta = null;
  if (typeof pA === 'number' && typeof pB === 'number') {
    progressDelta = pB - pA;
    if (progressDelta < 0) {
      findings.push({
        severity: 'high',
        field: 'physicalProgressPercent',
        label: 'Physical Progress Regression',
        detail: `Dropped from ${pA}% (${earlier.quarter}) to ${pB}% (${later.quarter}) (${progressDelta} pp).`,
      });
    } else if (progressDelta === 0) {
      findings.push({
        severity: 'medium',
        field: 'physicalProgressPercent',
        label: 'No Reported Construction Progress',
        detail: `Remained flat at ${pB}% across both periods.`,
      });
    }
  } else if (pB == null) {
    findings.push({
      severity: 'high',
      field: 'physicalProgressPercent',
      label: 'Progress Unavailable in Later Period',
      detail: `${later.quarter} does not report a physical progress percentage.`,
    });
  }

  // Declared completion date shift
  const dateSlipDays = daysBetweenIso(earlier.declaredCompletionDate, later.declaredCompletionDate);
  if (dateSlipDays !== null && dateSlipDays > 0) {
    findings.push({
      severity: 'high',
      field: 'declaredCompletionDate',
      label: 'Declared Completion Date Extended',
      detail: `Moved from ${earlier.declaredCompletionDate} to ${later.declaredCompletionDate} (+${dateSlipDays} days).`,
    });
  }

  // Cost estimate diff
  const cA = earlier.estimatedCostInrLakhs;
  const cB = later.estimatedCostInrLakhs;
  let costDeltaLakhs = null;
  if (typeof cA === 'number' && typeof cB === 'number') {
    costDeltaLakhs = cB - cA;
    if (costDeltaLakhs > 0) {
      findings.push({
        severity: 'medium',
        field: 'estimatedCostInrLakhs',
        label: 'Estimated Cost Increased',
        detail: `Increased by ₹${costDeltaLakhs} lakh (from ₹${cA}L to ₹${cB}L).`,
      });
    }
  }

  // Sold units diff
  const sA = earlier.soldUnitsCount;
  const sB = later.soldUnitsCount;
  let soldDelta = null;
  if (typeof sA === 'number' && typeof sB === 'number') {
    soldDelta = sB - sA;
    if (soldDelta < 0) {
      findings.push({
        severity: 'medium',
        field: 'soldUnitsCount',
        label: 'Sold/Booked Unit Count Decreased',
        detail: `Dropped from ${sA} to ${sB} (${soldDelta}). Check for cancellations or revised inventory counts.`,
      });
    }
  }

  // Artifact-by-artifact diff
  const artifactDiffs = QUARTERLY_ARTIFACTS.map((artifact) => {
    const aPresent = earlier.artifacts?.[artifact.id]?.present === true;
    const bPresent = later.artifacts?.[artifact.id]?.present === true;
    let change = 'unchanged';
    if (aPresent && !bPresent) {
      change = 'newly_missing';
      findings.push({
        severity: artifact.required ? 'high' : 'low',
        field: `artifact:${artifact.id}`,
        label: `Newly Missing: ${artifact.label}`,
        detail: `Present in ${earlier.quarter} but missing or unavailable in ${later.quarter}.`,
      });
    } else if (!aPresent && bPresent) {
      change = 'newly_added';
    } else if (!aPresent && !bPresent && artifact.required) {
      change = 'still_missing';
    }
    return {
      id: artifact.id,
      label: artifact.label,
      plainLabel: artifact.plainLabel,
      required: artifact.required,
      earlierPresent: aPresent,
      laterPresent: bPresent,
      change,
    };
  });

  if (laterEval.effectiveStatus === 'conflicting') {
    findings.push({
      severity: 'high',
      field: 'verificationStatus',
      label: 'Conflicting Disclosure Flagged',
      detail: `${later.quarter} has conflicting values across linked documents or versions.`,
    });
  }
  if (laterEval.isStale) {
    warnings.push(`${later.quarter} source verification is older than ${DISCLOSURE_STALE_AFTER_DAYS} days.`);
  }

  return {
    comparable: true,
    sameJurisdiction,
    sameProject,
    earlierQuarter: earlier.quarter,
    laterQuarter: later.quarter,
    progressDelta,
    dateSlipDays,
    costDeltaLakhs,
    soldDelta,
    completenessDelta: laterEval.completeness.percent - earlierEval.completeness.percent,
    earlierStatus: earlierEval.effectiveStatus,
    laterStatus: laterEval.effectiveStatus,
    artifactDiffs,
    findings,
    warnings,
  };
}

/**
 * Creates a strictly segregated user-entered note (NEVER official case status).
 */
export function createUserNote({ projectRef = '', text = '', quarter = '', authorRole = 'citizen' }) {
  const redaction = redactSensitiveText(text);
  return {
    id: `unote-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    projectRef: maskProjectRef(projectRef),
    quarter: String(quarter || '').trim(),
    text: redaction.text.trim(),
    redactedCount: redaction.redactionCount,
    sourceKind: 'user_entered',
    officialStatusLabel: 'User-Entered Note — NOT Official Authority Status',
    authorRole: ALLOWED_ROLES[authorRole] ? authorRole : 'citizen',
    createdAt: new Date().toISOString(),
  };
}

/**
 * Role-gated reviewer note / status flag update. Citizens are denied status changes.
 */
export function applyReviewerAction({ role = 'citizen', action, record, noteText = '', nextStatus = null }) {
  const perms = getRolePermissions(role);
  if (action === 'add_reviewer_note' && !perms.canAddReviewerNote) {
    return { allowed: false, reason: 'Only authorized reviewers or registry editors can add official reviewer notes.' };
  }
  if (action === 'change_status' && !perms.canChangeVerificationStatus) {
    return { allowed: false, reason: 'Citizens cannot modify verification status. Add a user-entered note instead.' };
  }
  if (!record || typeof record !== 'object') {
    return { allowed: false, reason: 'Target record is missing.' };
  }
  if (action === 'change_status' && (!nextStatus || !VERIFICATION_STATUSES[nextStatus])) {
    return { allowed: false, reason: 'Choose a valid verification status.' };
  }

  const sanitizedNote = redactSensitiveText(noteText).text.trim();
  const updatedRecord = {
    ...record,
    verificationStatus: action === 'change_status' ? nextStatus : record.verificationStatus,
    reviewerNotes: [
      ...(Array.isArray(record.reviewerNotes) ? record.reviewerNotes : []),
      {
        id: `rev-${Date.now()}`,
        role,
        note: sanitizedNote || `Status updated to ${nextStatus}.`,
        createdAt: new Date().toISOString(),
        sourceKind: 'reviewer_annotation',
      },
    ],
  };

  return {
    allowed: true,
    updatedRecord,
    summary: action === 'change_status'
      ? `Verification status changed from ${record.verificationStatus} to ${nextStatus}`
      : `Reviewer note added to ${record.id}`,
  };
}

/**
 * Appends a tamper-evident SHA-256 hash-chained audit entry (PII-scrubbed).
 */
export function appendAuditEntry(history = [], { actorRole = 'citizen', action, targetId, summary, metadata = {} }) {
  const list = Array.isArray(history) ? history : [];
  const prevHash = list.length > 0 ? list[list.length - 1].entryHash : GENESIS_AUDIT_HASH;
  const entryCore = {
    index: list.length + 1,
    timestamp: new Date().toISOString(),
    actorRole: ALLOWED_ROLES[actorRole] ? actorRole : 'citizen',
    action: String(action || 'update'),
    targetId: String(targetId || 'workbench'),
    summary: redactSensitiveText(summary || '').text,
    metadata: sanitizeForLog(metadata),
    prevHash,
  };
  const entryHash = sha256Hex(canonicalStringify(entryCore));
  return [...list, { ...entryCore, entryHash }];
}

/**
 * Verifies integrity of the entire SHA-256 audit chain.
 */
export function verifyAuditChain(history = []) {
  if (!Array.isArray(history)) return { valid: false, brokenAtIndex: 0 };
  let expectedPrev = GENESIS_AUDIT_HASH;
  for (let i = 0; i < history.length; i += 1) {
    const entry = history[i];
    if (!entry || entry.prevHash !== expectedPrev) {
      return { valid: false, brokenAtIndex: i };
    }
    const { entryHash, ...core } = entry;
    const recomputed = sha256Hex(canonicalStringify(core));
    if (recomputed !== entryHash) {
      return { valid: false, brokenAtIndex: i };
    }
    expectedPrev = entryHash;
  }
  return { valid: true, brokenAtIndex: null };
}

/**
 * Computes a summary of completion changes between two disclosure records.
 * Highlights date slips, progress regressions, and newly missing certificates.
 */
export function computeCompletionChangeSummary(earlier, later, asOfDate = new Date().toISOString().slice(0, 10)) {
  if (!earlier || !later) return { changes: [], totalDaysSlip: 0 };

  const changes = [];
  const earlierEval = evaluateDisclosureStatus(earlier, asOfDate);
  const laterEval = evaluateDisclosureStatus(later, asOfDate);

  // Declared completion date shift
  if (later.declaredCompletionDate && earlier.declaredCompletionDate) {
    const slipDays = daysBetweenIso(earlier.declaredCompletionDate, later.declaredCompletionDate);
    if (slipDays != null && slipDays > 0) {
      changes.push({
        type: 'completion_date_slip',
        severity: 'high',
        label: 'Declared Completion Date Extended',
        detail: `Moved from ${earlier.declaredCompletionDate} to ${later.declaredCompletionDate} (+${slipDays} days).`,
      });
    }
  }

  // Physical progress regression
  if (
    typeof later.physicalProgressPercent === 'number' &&
    typeof earlier.physicalProgressPercent === 'number'
  ) {
    const delta = earlier.physicalProgressPercent - later.physicalProgressPercent;
    if (delta > 0) {
      changes.push({
        type: 'progress_regression',
        severity: 'high',
        label: 'Physical Progress Regression',
        detail: `Dropped from ${earlier.physicalProgressPercent}% to ${later.physicalProgressPercent}% (${delta} pp).`,
      });
    }
  }

  // CA certificate missing newly
  if (
    earlier.artifacts?.ca_certificate?.present === true &&
    later.artifacts?.ca_certificate?.present !== true
  ) {
    changes.push({
      type: 'missing_artifact',
      severity: 'high',
      label: 'Newly Missing: CA Withdrawal Certificate',
      detail: 'Chartered Accountant certificate no longer present in later quarter.',
    });
  }

  // Engineer certificate missing newly
  if (
    earlier.artifacts?.engineer_certificate?.present === true &&
    later.artifacts?.engineer_certificate?.present !== true
  ) {
    changes.push({
      type: 'missing_artifact',
      severity: 'high',
      label: 'Newly Missing: Engineer Cost Certificate',
      detail: 'Engineer certificate no longer present in later quarter.',
    });
  }

  // Sold units decrease
  if (
    typeof later.soldUnitsCount === 'number' &&
    typeof earlier.soldUnitsCount === 'number' &&
    later.soldUnitsCount < earlier.soldUnitsCount
  ) {
    changes.push({
      type: 'sold_units_decrease',
      severity: 'medium',
      label: 'Sold/Booked Unit Count Decreased',
      detail: `Dropped from ${earlier.soldUnitsCount} to ${later.soldUnitsCount}. Check for cancellations.`,
    });
  }

  // Cost estimate increase
  if (
    typeof later.estimatedCostInrLakhs === 'number' &&
    typeof earlier.estimatedCostInrLakhs === 'number' &&
    later.estimatedCostInrLakhs > earlier.estimatedCostInrLakhs
  ) {
    changes.push({
      type: 'cost_increase',
      severity: 'medium',
      label: 'Estimated Cost Increased',
      detail: `Increased by ₹${later.estimatedCostInrLakhs - earlier.estimatedCostInrLakhs} lakh.`,
    });
  }

  // Authority order tracking: check for order-related artifact changes or status flags
  if (laterEval.effectiveStatus === 'conflicting') {
    changes.push({
      type: 'authority_order',
      severity: 'high',
      label: 'Conflicting Disclosure Flagged',
      detail: 'Disclosure values conflict across linked documents or versions. Review authority orders.',
    });
  }

  return { changes, totalDaysSlip: 0, laterStatus: laterEval.effectiveStatus, earlierStatus: earlierEval.effectiveStatus };
}

/**
 * Builds a structured monitoring summary for completion changes and authority orders
 * between two disclosure records, with visible dates and authority guidance.
 */
export function buildCompletionMonitorSummary({
  earlierRecord,
  laterRecord,
  asOfDate = new Date().toISOString().slice(0, 10),
}) {
  if (!earlierRecord || !laterRecord) {
    return {
      monitoringEnabled: false,
      reason: 'Select two disclosure records to compare completion changes.',
    };
  }

  const earlierEval = evaluateDisclosureStatus(earlierRecord, asOfDate);
  const laterEval = evaluateDisclosureStatus(laterRecord, asOfDate);
  const changeSummary = computeCompletionChangeSummary(
    earlierRecord,
    laterRecord,
    asOfDate,
  );

  const jur = JURISDICTION_RULES[laterRecord.jurisdiction] || JURISDICTION_RULES.MAHARASHTRA;
  const authorityName = jur?.authorityName || 'Authority';
  const portalUrl = jur?.portalUrl || '#';

  return {
    monitoringEnabled: true,
    authorityName,
    portalUrl,
    asOfDate,
    earlierQuarter: earlierRecord.quarter,
    laterQuarter: laterRecord.quarter,
    earlierStatus: earlierEval.effectiveStatus,
    laterStatus: laterEval.effectiveStatus,
    isStale: laterEval.isStale,
    ageDays: laterEval.ageDays,
    completionChanges: changeSummary.changes,
    totalChanges: changeSummary.changes.length,
    earlierCompletionDate: earlierRecord.declaredCompletionDate || '—',
    laterCompletionDate: laterRecord.declaredCompletionDate || '—',
    earlierProgress: typeof earlierRecord.physicalProgressPercent === 'number'
      ? `${earlierRecord.physicalProgressPercent}%`
      : '—',
    laterProgress: typeof laterRecord.physicalProgressPercent === 'number'
      ? `${laterRecord.physicalProgressPercent}%`
      : '—',
    earlierCost: typeof earlierRecord.estimatedCostInrLakhs === 'number'
      ? `₹${earlierRecord.estimatedCostInrLakhs}L`
      : '—',
    laterCost: typeof laterRecord.estimatedCostInrLakhs === 'number'
      ? `₹${laterRecord.estimatedCostInrLakhs}L`
      : '—',
    earlierSold: earlierRecord.soldUnitsCount != null ? `${earlierRecord.soldUnitsCount}/${earlierRecord.totalUnitsCount}` : '—',
    laterSold: laterRecord.soldUnitsCount != null ? `${laterRecord.soldUnitsCount}/${laterRecord.totalUnitsCount}` : '—',
    missingArtifactsNew: changeSummary.changes.filter((c) => c.type === 'missing_artifact').length,
    authorityOrderFlag: changeSummary.changes.some((c) => c.type === 'authority_order'),
    plainLanguageIntro:
      'Review the changes below to understand how your project\'s quarterly disclosures have evolved. '
      + 'Missing certificates, date slips, or progress regressions may warrant a query to the official RERA authority.',
    nextSteps: [
      `1. Confirm the latest filing directly at ${portalUrl}.`,
      '2. If disclosures are missing or conflicting, prepare a buyer query using the evidence-backed steps.',
      '3. Submit written clarification or complaint only through the official authority channel.',
      '4. Record your official acknowledgement/receipt reference privately after submission.',
    ],
  };
}

/**
 * Builds the plain-language printable summary text for an evidence-backed buyer query.
 */
export function buildPrintableQuerySummary({
  jurisdictionId,
  earlierRecord,
  laterRecord,
  comparison,
  checkedEvidenceIds = [],
  userNotes = [],
  gapSummary = '',
  generatedAt = new Date().toISOString().slice(0, 10),
}) {
  const jur = JURISDICTION_RULES[jurisdictionId] || JURISDICTION_RULES.MAHARASHTRA;
  const lines = [
    '================================================================',
    'BUYER QUERY PREPARATION SUMMARY (NOT AN OFFICIAL FILING)',
    'Civic Help Setu — Independent Civic Information Workbench',
    '================================================================',
    `Prepared on: ${generatedAt}`,
    `Authority: ${jur.authorityName}`,
    `Official Portal: ${jur.portalUrl}`,
    `Project Reference (Masked): ${maskProjectRef(laterRecord?.projectRef || earlierRecord?.projectRef || '')}`,
    `Project Title: ${redactSensitiveText(laterRecord?.projectTitle || earlierRecord?.projectTitle || 'Unspecified').text}`,
    '',
    'IMPORTANT NOTICE:',
    '- This summary organizes published disclosures and user-entered notes.',
    '- It does NOT represent an official government decision, legal advice,',
    '  submitted complaint, or guaranteed outcome.',
    '- Re-verify every date, certificate, and rule directly on the official',
    '  state RERA portal before taking action.',
    '',
    'PERIOD COMPARISON SNAPSHOT:',
  ];

  if (comparison?.comparable) {
    lines.push(`- Compared Quarters: ${comparison.earlierQuarter} (${comparison.earlierStatus}) -> ${comparison.laterQuarter} (${comparison.laterStatus})`);
    lines.push(`- Completeness Delta: ${comparison.completenessDelta >= 0 ? '+' : ''}${comparison.completenessDelta}%`);
    if (comparison.progressDelta !== null) {
      lines.push(`- Reported Progress Change: ${comparison.progressDelta >= 0 ? '+' : ''}${comparison.progressDelta} percentage points`);
    }
    if (comparison.dateSlipDays !== null && comparison.dateSlipDays !== 0) {
      lines.push(`- Declared Completion Date Change: ${comparison.dateSlipDays > 0 ? '+' : ''}${comparison.dateSlipDays} days`);
    }
    if (comparison.findings.length > 0) {
      lines.push('', 'FLAGGED DIFFERENCES TO ASK ABOUT:');
      for (const f of comparison.findings) {
        lines.push(`- [${f.severity.toUpperCase()}] ${f.label}: ${f.detail}`);
      }
    }
    if (comparison.warnings.length > 0) {
      lines.push('', 'SOURCE & JURISDICTION WARNINGS:');
      for (const w of comparison.warnings) {
        lines.push(`- ${w}`);
      }
    }
  } else {
    lines.push('- No pair of quarterly records selected yet.');
  }

  lines.push('', `EVIDENCE CHECKLIST ITEMS MARKED READY: ${checkedEvidenceIds.length}`);
  if (gapSummary.trim()) {
    lines.push('', 'USER-ENTERED GAP SUMMARY (NOT OFFICIAL STATUS):', redactSensitiveText(gapSummary).text);
  }
  if (userNotes.length > 0) {
    lines.push('', 'USER-ENTERED CHRONOLOGY NOTES (NOT OFFICIAL STATUS):');
    for (const note of userNotes) {
      lines.push(`- [${note.quarter || 'General'}] ${redactSensitiveText(note.text).text}`);
    }
  }

  lines.push(
    '',
    'OFFICIAL NEXT STEP:',
    `1. Confirm the latest filing directly at ${jur.portalUrl}.`,
    '2. Submit written clarification requests or complaints only through the official authority channel.',
    '3. Record your official acknowledgement/receipt reference privately after submission.',
    '================================================================',
  );

  return lines.join('\n');
}
