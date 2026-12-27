/**
 * Pure, deterministic domain engine for the Pedestrian Crossing Signal Fault
 * & Accessible Detour Reporting Hub (#6110).
 *
 * No network calls, no hidden randomness, no fabricated official statuses.
 * Strictly separates:
 *  - Official verified sources vs. general guidance vs. user-entered drafts
 *  - National, State, District, Municipal, and Agency-specific rules
 *  - Approved accessible detours vs. superseded vs. unpublished suggestions
 */

import {
  DEFAULT_EXPIRE_AFTER_DAYS,
  DEFAULT_REFERENCE_DATE,
  DEFAULT_STALE_AFTER_DAYS,
  FAULT_TYPES,
  JURISDICTION_LEVELS,
  SAMPLE_SIGNAL_FAULT_NOTICES,
  VERIFICATION_STATUSES,
} from './catalog.js';
import { detectSensitiveKinds, evaluateSourceUrl, redactSensitiveText } from './privacy.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const ROLE_PERMISSIONS = Object.freeze({
  resident: Object.freeze(['view', 'create_draft', 'print_summary', 'check_duplicates']),
  reviewer: Object.freeze(['view', 'create_draft', 'print_summary', 'check_duplicates', 'add_reviewer_note', 'flag_record']),
  editor: Object.freeze([
    'view',
    'create_draft',
    'print_summary',
    'check_duplicates',
    'add_reviewer_note',
    'flag_record',
    'verify_record',
  ]),
  admin: Object.freeze([
    'view',
    'create_draft',
    'print_summary',
    'check_duplicates',
    'add_reviewer_note',
    'flag_record',
    'verify_record',
    'archive_record',
  ]),
});

/**
 * Checks whether a role is allowed to perform an action.
 */
export function canPerformAction(role, action) {
  const allowed = ROLE_PERMISSIONS[role];
  if (!allowed) return false;
  return allowed.includes(action);
}

function parseTimestampMs(value) {
  if (!value || typeof value !== 'string') return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

/**
 * Evaluates source freshness / expiry relative to a reference date.
 */
export function evaluateRecordFreshness(
  record,
  {
    referenceDate = DEFAULT_REFERENCE_DATE,
    staleAfterDays = DEFAULT_STALE_AFTER_DAYS,
    expireAfterDays = DEFAULT_EXPIRE_AFTER_DAYS,
  } = {},
) {
  const refMs = parseTimestampMs(referenceDate) ?? Date.parse(`${DEFAULT_REFERENCE_DATE}T00:00:00Z`);
  const verifiedMs = parseTimestampMs(record?.lastVerifiedAt);

  if (verifiedMs === null) {
    return { status: 'missing_date', ageDays: null, isStale: true, isExpired: false };
  }

  const ageDays = Math.max(0, Math.floor((refMs - verifiedMs) / MS_PER_DAY));
  if (ageDays > expireAfterDays) {
    return { status: 'expired', ageDays, isStale: true, isExpired: true };
  }
  if (ageDays > staleAfterDays) {
    return { status: 'stale', ageDays, isStale: true, isExpired: false };
  }
  return { status: 'current', ageDays, isStale: false, isExpired: false };
}

/**
 * Validates required provenance and schema fields on a public notice or rule record.
 */
export function validateHubRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object.'], isIncomplete: true };
  }

  if (!record.id || typeof record.id !== 'string') errors.push('Missing record id.');
  if (!record.issuingAuthority || !String(record.issuingAuthority).trim()) {
    errors.push('Missing issuing authority.');
  }
  if (!JURISDICTION_LEVELS.includes(record.jurisdictionLevel)) {
    errors.push('Invalid or missing jurisdiction level.');
  }
  if (!record.jurisdictionName || !String(record.jurisdictionName).trim()) {
    errors.push('Missing jurisdiction name.');
  }
  const urlCheck = evaluateSourceUrl(record.sourceUrl);
  if (!urlCheck.valid) {
    errors.push('Invalid or missing source URL.');
  }
  if (!record.publicationDate || parseTimestampMs(record.publicationDate) === null) {
    errors.push('Missing or invalid publication date.');
  }
  if (!record.effectiveDate || parseTimestampMs(record.effectiveDate) === null) {
    errors.push('Missing or invalid effective date.');
  }
  if (!record.lastVerifiedAt || parseTimestampMs(record.lastVerifiedAt) === null) {
    errors.push('Missing or invalid last-verified timestamp.');
  }
  if (!VERIFICATION_STATUSES.includes(record.verificationStatus)) {
    errors.push('Invalid or missing verification status.');
  }

  return {
    valid: errors.length === 0,
    errors,
    isIncomplete: errors.length > 0,
    urlIsOfficial: urlCheck.isOfficialGovDomain,
  };
}

/**
 * Normalizes a notice record safely without mutating the source fixture.
 */
export function normalizeNotice(raw) {
  if (!raw || typeof raw !== 'object' || !raw.id) return null;
  return {
    ...raw,
    recordType: raw.recordType === 'user_entered' ? 'user_entered' : 'officially_confirmed',
    sourceType: raw.sourceType === 'verified_source' ? 'verified_source' : 'general_guidance',
    detours: Array.isArray(raw.detours) ? raw.detours : [],
    amendmentHistory: Array.isArray(raw.amendmentHistory) ? raw.amendmentHistory : [],
  };
}

/**
 * Detects conflicting notices sharing the same crossingId when they have
 * conflicting verification states, detour approval states, or explicit
 * conflicting flags while neither supersedes the other.
 */
export function detectRecordConflicts(notices = []) {
  const activeByCrossing = new Map();
  for (const notice of notices) {
    if (!notice || !notice.crossingId) continue;
    if (notice.verificationStatus === 'superseded') continue;
    const list = activeByCrossing.get(notice.crossingId) || [];
    list.push(notice);
    activeByCrossing.set(notice.crossingId, list);
  }

  const conflicts = [];
  for (const [crossingId, group] of activeByCrossing.entries()) {
    if (group.length < 2) continue;
    const ids = group.map((n) => n.id);
    const hasExplicitConflict = group.some((n) => n.verificationStatus === 'conflicting');
    const statuses = new Set(group.map((n) => n.verificationStatus));
    const detourStates = new Set(
      group.flatMap((n) => (n.detours || []).map((d) => d.approvalStatus)),
    );
    const authorities = new Set(group.map((n) => n.issuingAuthority));

    if (
      hasExplicitConflict ||
      statuses.size > 1 ||
      (detourStates.has('approved_by_authority') && detourStates.has('not_published'))
    ) {
      conflicts.push({
        id: `CONF-${crossingId}`,
        crossingId,
        noticeIds: ids,
        authorities: Array.from(authorities),
        reason: hasExplicitConflict
          ? 'Conflicting detour or lift status reported across notices.'
          : 'Multiple active notices for the same crossing disagree on status or detour approval.',
      });
    }
  }
  return conflicts;
}

/**
 * Produces all editorial review flags for a single notice.
 */
export function evaluateRecordFlags(
  notice,
  {
    conflicts = [],
    referenceDate = DEFAULT_REFERENCE_DATE,
    staleAfterDays = DEFAULT_STALE_AFTER_DAYS,
    expireAfterDays = DEFAULT_EXPIRE_AFTER_DAYS,
  } = {},
) {
  const flags = [];
  if (!notice) return flags;

  const freshness = evaluateRecordFreshness(notice, {
    referenceDate,
    staleAfterDays,
    expireAfterDays,
  });
  const validation = validateHubRecord(notice);
  const conflictMatch = conflicts.some((c) => c.noticeIds.includes(notice.id));

  if (notice.verificationStatus === 'superseded') {
    flags.push({ code: 'superseded', label: 'Superseded — replaced by newer notice', severity: 'warning' });
  }
  if (notice.verificationStatus === 'conflicting' || conflictMatch) {
    flags.push({ code: 'conflicting', label: 'Conflicting information — flagged for review', severity: 'danger' });
  }
  if (notice.sourceAvailability === 'unavailable' || notice.verificationStatus === 'unavailable') {
    flags.push({ code: 'unavailable', label: 'Official source unavailable', severity: 'danger' });
  }
  if (validation.isIncomplete) {
    flags.push({ code: 'incomplete', label: `Incomplete metadata (${validation.errors.length})`, severity: 'warning' });
  }
  if (freshness.isExpired) {
    flags.push({ code: 'expired', label: `Expired (${freshness.ageDays}d since last check)`, severity: 'danger' });
  } else if (freshness.isStale) {
    flags.push({
      code: 'stale',
      label: freshness.ageDays === null ? 'Missing verification date' : `Stale (${freshness.ageDays}d since last check)`,
      severity: 'warning',
    });
  }
  if (notice.verificationStatus === 'unverified') {
    flags.push({ code: 'unverified', label: 'Unverified record', severity: 'warning' });
  }
  return flags;
}

/**
 * Separates official rules strictly by jurisdiction level.
 */
export function groupRulesByJurisdiction(rules = []) {
  const grouped = {
    national: [],
    state: [],
    district: [],
    municipal: [],
    agency: [],
  };
  for (const rule of rules) {
    if (rule && JURISDICTION_LEVELS.includes(rule.jurisdictionLevel)) {
      grouped[rule.jurisdictionLevel].push(rule);
    }
  }
  return grouped;
}

/**
 * Separates accessible detours into approved, superseded, and unpublished.
 */
export function getAccessibleDetourBreakdown(notice) {
  const detours = Array.isArray(notice?.detours) ? notice.detours : [];
  return {
    approved: detours.filter((d) => d.approvalStatus === 'approved_by_authority' && Boolean(d.publishedBy)),
    superseded: detours.filter((d) => d.approvalStatus === 'superseded'),
    unpublished: detours.filter(
      (d) => d.approvalStatus === 'not_published' || !d.publishedBy,
    ),
  };
}

/**
 * Builds the chronological version/amendment chain for a crossing.
 */
export function buildVersionChain(notices = [], crossingId) {
  if (!crossingId) return [];
  return notices
    .filter((n) => n.crossingId === crossingId)
    .slice()
    .sort((a, b) => (parseTimestampMs(b.publicationDate) ?? 0) - (parseTimestampMs(a.publicationDate) ?? 0));
}

/**
 * Combines and sorts amendment history entries newest-first.
 */
export function buildAmendmentTimeline(notice) {
  const items = Array.isArray(notice?.amendmentHistory) ? notice.amendmentHistory : [];
  return items
    .slice()
    .sort((a, b) => (parseTimestampMs(b.date) ?? 0) - (parseTimestampMs(a.date) ?? 0));
}

/**
 * Computes summary metrics shown at the top of the hub.
 */
export function computeSummaryMetrics(notices = [], options = {}) {
  const conflicts = options.conflicts ?? detectRecordConflicts(notices);
  let activeVerified = 0;
  let approvedDetours = 0;
  let flaggedForReview = 0;
  let staleOrUnavailable = 0;

  for (const notice of notices) {
    const flags = evaluateRecordFlags(notice, { ...options, conflicts });
    if (notice.verificationStatus === 'verified') activeVerified += 1;
    approvedDetours += getAccessibleDetourBreakdown(notice).approved.length;
    if (flags.length > 0) flaggedForReview += 1;
    if (flags.some((f) => f.code === 'stale' || f.code === 'expired' || f.code === 'unavailable')) {
      staleOrUnavailable += 1;
    }
  }

  return {
    totalNotices: notices.length,
    activeVerified,
    approvedDetours,
    flaggedForReview,
    staleOrUnavailable,
    conflictGroups: conflicts.length,
  };
}

/**
 * Filters notices by search query, jurisdiction level, fault type, status, and flags.
 */
export function filterNotices(notices = [], filters = {}, options = {}) {
  const conflicts = options.conflicts ?? detectRecordConflicts(notices);
  const query = String(filters.query || '').trim().toLowerCase();

  return notices.filter((notice) => {
    if (!notice) return false;
    if (filters.jurisdictionLevel && filters.jurisdictionLevel !== 'all' && notice.jurisdictionLevel !== filters.jurisdictionLevel) {
      return false;
    }
    if (filters.faultType && filters.faultType !== 'all' && notice.faultType !== filters.faultType) {
      return false;
    }
    if (filters.status && filters.status !== 'all' && notice.verificationStatus !== filters.status) {
      return false;
    }
    if (filters.flagsOnly) {
      const flags = evaluateRecordFlags(notice, { ...options, conflicts });
      if (flags.length === 0) return false;
    }
    if (query) {
      const haystack = [
        notice.id,
        notice.crossingName,
        notice.junctionLandmark,
        notice.district,
        notice.issuingAuthority,
        notice.jurisdictionName,
        notice.plainSummary,
        ...(notice.detours || []).map((d) => `${d.title} ${d.routeSummary}`),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

function tokenizeLocation(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 3 && !['the', 'and', 'road', 'near', 'gate', 'crossing', 'junction'].includes(token));
}

function tokenSimilarity(aTokens, bTokens) {
  if (aTokens.length === 0 || bTokens.length === 0) return 0;
  const setA = new Set(aTokens);
  const setB = new Set(bTokens);
  let overlap = 0;
  for (const token of setA) {
    if (setB.has(token)) overlap += 1;
  }
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 0 : overlap / union;
}

/**
 * Detects potential duplicate reports against both existing notices and
 * previously saved local user drafts.
 */
export function detectDuplicateReports(draft, existingNotices = [], localDrafts = []) {
  const draftTokens = tokenizeLocation(`${draft?.crossingName || ''} ${draft?.landmark || ''}`);
  if (draftTokens.length === 0) return [];

  const matches = [];
  const candidates = [
    ...existingNotices.map((n) => ({
      id: n.id,
      title: n.crossingName,
      landmark: n.junctionLandmark || '',
      faultType: n.faultType,
      source: 'official_record',
      status: n.verificationStatus,
    })),
    ...localDrafts.map((d) => ({
      id: d.id,
      title: d.crossingName,
      landmark: d.landmark || '',
      faultType: d.faultType,
      source: 'user_draft',
      status: 'user_entered',
    })),
  ];

  for (const item of candidates) {
    if (draft?.id && item.id === draft.id) continue;
    const itemTokens = tokenizeLocation(`${item.title} ${item.landmark}`);
    const similarity = tokenSimilarity(draftTokens, itemTokens);
    const sameFault = Boolean(draft?.faultType) && draft.faultType === item.faultType;
    if (similarity >= 0.4 || (sameFault && similarity >= 0.25)) {
      matches.push({
        id: item.id,
        title: item.title,
        source: item.source,
        status: item.status,
        sameFault,
        similarity: Number(similarity.toFixed(2)),
      });
    }
  }

  return matches.sort((a, b) => b.similarity - a.similarity);
}

/**
 * Validates and sanitizes a privacy-safe resident fault draft.
 * Strictly refuses passwords, OTPs, full ID numbers, and bank credentials.
 */
export function validateFaultDraft(draft) {
  const errors = [];
  const warnings = [];
  if (!draft || typeof draft !== 'object') {
    return { valid: false, errors: [{ field: 'form', message: 'Draft details are missing.' }], warnings, sanitized: null };
  }

  const crossingName = String(draft.crossingName || '').trim();
  const landmark = String(draft.landmark || '').trim();
  const jurisdictionLevel = String(draft.jurisdictionLevel || '');
  const faultType = String(draft.faultType || '');
  const observedDate = String(draft.observedDate || '').trim();
  const direction = String(draft.direction || '').trim();
  const poleId = String(draft.poleId || '').trim();
  const accessibilityImpact = String(draft.accessibilityImpact || '').trim();
  const notes = String(draft.notes || '').trim();

  if (crossingName.length < 4) {
    errors.push({ field: 'crossingName', message: 'Enter the crossing name or two intersecting roads (at least 4 characters).' });
  }
  if (!JURISDICTION_LEVELS.includes(jurisdictionLevel)) {
    errors.push({ field: 'jurisdictionLevel', message: 'Choose the suspected road authority level (or pick Municipal / Agency).' });
  }
  if (!FAULT_TYPES.includes(faultType)) {
    errors.push({ field: 'faultType', message: 'Choose the type of pedestrian signal fault observed.' });
  }
  if (!observedDate || parseTimestampMs(observedDate) === null) {
    errors.push({ field: 'observedDate', message: 'Provide the date you observed the fault.' });
  }
  if (!direction) {
    errors.push({ field: 'direction', message: 'Specify which side or direction of the crossing is affected.' });
  }

  const textFields = [
    ['crossingName', crossingName],
    ['landmark', landmark],
    ['poleId', poleId],
    ['accessibilityImpact', accessibilityImpact],
    ['notes', notes],
  ];

  const sensitiveHits = [];
  const redactedValues = {};
  for (const [field, value] of textFields) {
    const kinds = detectSensitiveKinds(value);
    if (kinds.length > 0) {
      sensitiveHits.push({ field, labels: kinds.map((k) => k.label) });
      warnings.push(
        `Sensitive information (${kinds.map((k) => k.label).join(', ')}) detected in ${field} and will be redacted. Never enter passwords, OTPs, ID numbers, or bank credentials.`,
      );
    }
    redactedValues[field] = redactSensitiveText(value, field === 'notes' ? 600 : 200).text;
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    sensitiveDetected: sensitiveHits.length > 0,
    sanitized: {
      id: draft.id || 'DRAFT-LOCAL',
      crossingName: redactedValues.crossingName,
      landmark: redactedValues.landmark,
      jurisdictionLevel,
      faultType,
      observedDate,
      direction: redactSensitiveText(direction, 120).text,
      poleId: redactedValues.poleId,
      accessibilityImpact: redactedValues.accessibilityImpact,
      notes: redactedValues.notes,
      checkedEvidenceIds: Array.isArray(draft.checkedEvidenceIds) ? draft.checkedEvidenceIds : [],
      recordType: 'user_entered',
      officialStatusClaim: false,
    },
  };
}

/**
 * Creates a privacy-safe reviewer note while enforcing role permissions.
 */
export function createReviewerNote({ role, recordId, category, text, timestamp = new Date().toISOString() }) {
  if (!canPerformAction(role, 'add_reviewer_note')) {
    return {
      ok: false,
      error: 'Permission denied: only reviewer, editor, or admin roles can add public-record review notes.',
      note: null,
    };
  }
  if (!recordId || typeof recordId !== 'string') {
    return { ok: false, error: 'Select a record to attach this reviewer note.', note: null };
  }
  const trimmed = String(text || '').trim();
  if (trimmed.length < 5) {
    return { ok: false, error: 'Enter at least 5 characters explaining the review issue.', note: null };
  }

  const redacted = redactSensitiveText(trimmed, 500);
  const note = {
    id: `RN-${Date.parse(timestamp) || 0}`,
    recordId,
    category: category || 'general_review',
    text: redacted.text,
    wasRedacted: redacted.wasRedacted,
    redactedTypes: redacted.redactedTypes,
    actorRole: role,
    createdAt: timestamp,
    sourceClassification: 'user_entered',
  };

  return { ok: true, error: null, note };
}

/**
 * Appends an immutable entry to the auditable change history.
 */
export function appendAuditEntry(history = [], entry) {
  const safeList = Array.isArray(history) ? history : [];
  const next = {
    id: entry.id || `AUD-${safeList.length + 1001}`,
    timestamp: entry.timestamp || new Date().toISOString(),
    actorRole: entry.actorRole || 'resident',
    actorLabel: entry.actorLabel || `${entry.actorRole || 'resident'} (local session)`,
    recordId: entry.recordId || 'N/A',
    action: entry.action || 'note_added',
    sourceClassification: entry.sourceClassification || 'user_entered',
    summary: redactSensitiveText(String(entry.summary || ''), 300).text,
  };
  return [next, ...safeList];
}

/**
 * Builds a plain-text printable summary clearly separating officially
 * published notice details from user-entered draft notes.
 */
export function buildPrintableSummary({ notice, draft, evidenceChecklist = [], referenceDate = DEFAULT_REFERENCE_DATE } = {}) {
  const lines = [
    'CIVIC HELP SETU — PEDESTRIAN CROSSING SIGNAL FAULT & DETOUR SUMMARY',
    'DISCLAIMER: Independent civic-information tool. Not a government authority.',
    'Nothing below is an official complaint receipt, live status, or guaranteed outcome.',
    `Generated reference date: ${referenceDate}`,
    '',
  ];

  if (notice) {
    const detours = getAccessibleDetourBreakdown(notice);
    lines.push('--- PUBLISHED REFERENCE RECORD (ILLUSTRATIVE SAMPLE) ---');
    lines.push(`Record ID: ${notice.id} (${notice.sourceVersion || 'v1.0'})`);
    lines.push(`Crossing: ${notice.crossingName}`);
    lines.push(`Issuing Authority: ${notice.issuingAuthority}`);
    lines.push(`Jurisdiction: ${notice.jurisdictionLevel.toUpperCase()} — ${notice.jurisdictionName}`);
    lines.push(`Verification Status: ${notice.verificationStatus}`);
    lines.push(`Publication Date: ${notice.publicationDate || 'Not provided'}`);
    lines.push(`Effective Date: ${notice.effectiveDate || 'Not provided'}`);
    lines.push(`Last Verified: ${notice.lastVerifiedAt || 'Not provided'}`);
    lines.push(`Official Source URL: ${notice.sourceUrl}`);
    lines.push(`Summary: ${notice.plainSummary}`);
    if (detours.approved.length > 0) {
      lines.push('Approved Accessible Detours:');
      for (const d of detours.approved) {
        lines.push(`  - ${d.title}: ${d.routeSummary} (${d.stepFreeStatus})`);
      }
    } else {
      lines.push('Approved Accessible Detours: None published in this record.');
    }
    if (detours.superseded.length > 0) {
      lines.push(`Superseded Detours (DO NOT USE): ${detours.superseded.map((d) => d.title).join('; ')}`);
    }
    lines.push('');
  }

  if (draft) {
    const validation = validateFaultDraft(draft);
    const safeDraft = validation.sanitized;
    lines.push('--- USER-ENTERED DRAFT (NOT AN OFFICIAL CASE STATUS) ---');
    lines.push(`Crossing / Roads: ${safeDraft.crossingName || '(not entered)'}`);
    lines.push(`Landmark: ${safeDraft.landmark || '(not entered)'}`);
    lines.push(`Suspected Authority Level: ${safeDraft.jurisdictionLevel || '(not selected)'}`);
    lines.push(`Fault Type: ${safeDraft.faultType || '(not selected)'}`);
    lines.push(`Observed Date: ${safeDraft.observedDate || '(not entered)'}`);
    lines.push(`Affected Direction: ${safeDraft.direction || '(not entered)'}`);
    if (safeDraft.poleId) lines.push(`Painted Pole ID: ${safeDraft.poleId}`);
    if (safeDraft.accessibilityImpact) lines.push(`Accessibility Impact: ${safeDraft.accessibilityImpact}`);
    if (safeDraft.notes) lines.push(`Personal Notes (redacted): ${safeDraft.notes}`);
    const checked = evidenceChecklist.filter((ev) => safeDraft.checkedEvidenceIds.includes(ev.id));
    lines.push(`Evidence Checklist Completed: ${checked.length}/${evidenceChecklist.length}`);
    for (const item of checked) {
      lines.push(`  [x] ${item.label}${item.required ? ' (Required)' : ' (Optional)'}`);
    }
    lines.push('');
  }

  lines.push('EMERGENCY ONLY: Call 112 (https://112.gov.in/) for immediate danger to life.');
  return lines.join('\n');
}

/**
 * Simulates source retrieval with retry/error support and no real external calls.
 */
export async function fetchSignalHubData({ simulateFailure = false, seedNotices = SAMPLE_SIGNAL_FAULT_NOTICES } = {}) {
  if (simulateFailure) {
    throw new Error('Could not reach the reference notice feed. You are viewing offline recovery guidance.');
  }
  return seedNotices.map(normalizeNotice).filter(Boolean);
}
