/**
 * @file engine.js
 * @description Pure validation, freshness, jurisdiction separation, duplicate
 * detection (worker profile candidates + public rule records), non-authoritative
 * readiness guidance, role permissions, versioned amendment history, chronology
 * separation, and printable summary generation for #6103.
 */

import {
  EVIDENCE_ITEMS,
  JURISDICTION_LABELS,
  JURISDICTION_SCOPES,
  VERIFICATION_STATUSES,
  VERIFICATION_STATUS_META,
} from './catalog.js';
import {
  normalizeMaskedLastFour,
  redactForLog,
  redactSensitiveText,
  safeHttpUrl,
  scanSensitiveInput,
} from './privacy.js';

const MS_PER_DAY = 86_400_000;

export const USER_ROLES = Object.freeze(['citizen', 'reviewer']);

const ROLE_PERMISSIONS = Object.freeze({
  citizen: Object.freeze([
    'view_records',
    'check_readiness',
    'manage_own_draft',
    'check_duplicates',
    'add_user_chronology',
    'print_summary',
  ]),
  reviewer: Object.freeze([
    'view_records',
    'check_readiness',
    'manage_own_draft',
    'check_duplicates',
    'add_user_chronology',
    'print_summary',
    'flag_record',
    'add_reviewer_note',
    'amend_record_status',
  ]),
});

/**
 * Checks whether a role is permitted to perform an action.
 * Permissions are explicit and deny-by-default.
 */
export function canPerformRoleAction(role, action) {
  const allowed = ROLE_PERMISSIONS[role];
  if (!allowed) return false;
  return allowed.includes(action);
}

/**
 * Parses an ISO YYYY-MM-DD (or full ISO) date safely.
 */
function parseIsoDate(value) {
  if (!value || typeof value !== 'string') return null;
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(value.trim())
    ? `${value.trim()}T00:00:00Z`
    : value.trim();
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Evaluates source freshness and surfaces explicit flags for superseded,
 * conflicting, incomplete, unavailable, unverified, future-dated, or stale records.
 */
export function evaluateRecordFreshness(record, asOf = new Date()) {
  if (!record || typeof record !== 'object') {
    return { status: 'incomplete', ageDays: null, needsReview: true, reason: 'Record is missing.' };
  }

  if (record.verificationStatus === 'superseded') {
    return { status: 'superseded', ageDays: null, needsReview: true, reason: 'Superseded by a newer version.' };
  }
  if (record.verificationStatus === 'unavailable') {
    return { status: 'unavailable', ageDays: null, needsReview: true, reason: 'Official local record is unavailable.' };
  }
  if (record.verificationStatus === 'conflicting') {
    return { status: 'conflicting', ageDays: null, needsReview: true, reason: 'Conflicting guidance across official sources.' };
  }
  if (record.verificationStatus === 'incomplete') {
    return { status: 'incomplete', ageDays: null, needsReview: true, reason: 'Missing required source URL or dates.' };
  }

  const missingCore = !record.issuingAuthority || !record.jurisdiction || !safeHttpUrl(record.sourceUrl);
  if (missingCore) {
    return { status: 'incomplete', ageDays: null, needsReview: true, reason: 'Missing issuing authority, jurisdiction, or valid source URL.' };
  }

  const verifiedDate = parseIsoDate(record.lastVerifiedAt);
  const referenceDate = asOf instanceof Date ? asOf : parseIsoDate(asOf) || new Date();
  if (!verifiedDate || Number.isNaN(referenceDate.getTime())) {
    return {
      status: record.verificationStatus === 'unverified' ? 'unverified' : 'incomplete',
      ageDays: null,
      needsReview: true,
      reason: 'Last-verified timestamp is missing or invalid.',
    };
  }

  const ageDays = Math.floor((referenceDate.getTime() - verifiedDate.getTime()) / MS_PER_DAY);
  if (ageDays < 0) {
    return { status: 'unverified', ageDays, needsReview: true, reason: 'Last-verified date is in the future; review timestamp.' };
  }

  const maxAge = Number.isFinite(record.reviewIntervalDays) && record.reviewIntervalDays > 0
    ? record.reviewIntervalDays
    : 180;

  if (record.verificationStatus === 'stale' || ageDays > maxAge) {
    return {
      status: 'stale',
      ageDays,
      needsReview: true,
      reason: `Last verified ${ageDays} day(s) ago (review interval: ${maxAge} days).`,
    };
  }

  if (record.verificationStatus === 'unverified') {
    return {
      status: 'unverified',
      ageDays,
      needsReview: true,
      reason: 'Not yet verified against a current official circular.',
    };
  }

  return {
    status: 'verified',
    ageDays,
    needsReview: false,
    reason: `Verified ${ageDays} day(s) ago within the ${maxAge}-day review window.`,
  };
}

/**
 * Validates a public rule record for provenance completeness and safety.
 */
export function validateRuleRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { valid: false, errors: ['Rule record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string' || !record.id.trim()) {
    errors.push('Record ID is required.');
  }
  if (!record.title || typeof record.title !== 'string' || record.title.trim().length < 5) {
    errors.push('Title must be at least 5 characters.');
  }
  if (!record.issuingAuthority || typeof record.issuingAuthority !== 'string' || !record.issuingAuthority.trim()) {
    errors.push('Issuing authority is required.');
  }
  if (!JURISDICTION_SCOPES.includes(record.jurisdiction)) {
    errors.push(`Jurisdiction must be one of: ${JURISDICTION_SCOPES.join(', ')}.`);
  }
  if (!VERIFICATION_STATUSES.includes(record.verificationStatus)) {
    errors.push(`Verification status must be one of: ${VERIFICATION_STATUSES.join(', ')}.`);
  }
  const requiresUrl = ['verified', 'stale', 'conflicting'].includes(record.verificationStatus);
  if (requiresUrl && !safeHttpUrl(record.sourceUrl)) {
    errors.push('A valid http:// or https:// source URL is required for verified, stale, or conflicting records.');
  } else if (record.sourceUrl && !safeHttpUrl(record.sourceUrl)) {
    errors.push('Source URL must be a safe http:// or https:// address without credentials.');
  }
  if (record.publicationDate && !parseIsoDate(record.publicationDate)) {
    errors.push('Publication date must be a valid ISO date.');
  }
  if (record.effectiveDate && !parseIsoDate(record.effectiveDate)) {
    errors.push('Effective date must be a valid ISO date.');
  }
  if (record.lastVerifiedAt && !parseIsoDate(record.lastVerifiedAt)) {
    errors.push('Last-verified timestamp must be a valid ISO date.');
  }
  if (scanSensitiveInput(`${record.title || ''} ${record.summary || ''}`).blocked) {
    errors.push('Rule record must not contain sensitive personal data or credentials.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Filters rule records by jurisdiction tier while keeping scopes strictly separate.
 */
export function filterRulesByJurisdiction(records = [], scope = 'all') {
  const list = Array.isArray(records) ? records : [];
  if (scope === 'all') return list;
  if (!JURISDICTION_SCOPES.includes(scope)) return [];
  return list.filter((record) => record.jurisdiction === scope);
}

/**
 * Groups rule records by the 5 jurisdiction tiers.
 */
export function groupRulesByJurisdiction(records = []) {
  const groups = Object.fromEntries(JURISDICTION_SCOPES.map((scope) => [scope, []]));
  for (const record of Array.isArray(records) ? records : []) {
    if (groups[record.jurisdiction]) {
      groups[record.jurisdiction].push(record);
    }
  }
  return groups;
}

/**
 * Detects potential duplicate public rule records based on normalized
 * (title + jurisdiction + issuingAuthority) or identical canonical URL
 * among non-superseded records.
 */
export function detectDuplicateRules(records = []) {
  const list = Array.isArray(records) ? records : [];
  const findings = [];
  const byTitleKey = new Map();
  const byUrlKey = new Map();

  const normalizeKey = (value) => String(value ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

  for (const record of list) {
    if (!record || record.verificationStatus === 'superseded') continue;
    const titleKey = `${record.jurisdiction || ''}|${normalizeKey(record.issuingAuthority)}|${normalizeKey(record.title)}`;
    if (byTitleKey.has(titleKey)) {
      findings.push({
        type: 'same_authority_title',
        recordIds: [byTitleKey.get(titleKey), record.id],
        reason: `Matching title, authority, and ${record.jurisdiction} scope.`,
      });
    } else {
      byTitleKey.set(titleKey, record.id);
    }

    const safeUrl = safeHttpUrl(record.sourceUrl);
    if (safeUrl) {
      const normalizedUrl = safeUrl.replace(/\/+$/, '').toLowerCase();
      if (byUrlKey.has(normalizedUrl)) {
        findings.push({
          type: 'same_source_url',
          recordIds: [byUrlKey.get(normalizedUrl), record.id],
          reason: `Both records point to the same source URL (${normalizedUrl}).`,
        });
      } else {
        byUrlKey.set(normalizedUrl, record.id);
      }
    }
  }

  return findings;
}

/**
 * Validates a non-sensitive citizen profile snapshot used for local
 * duplicate-profile comparison.
 */
export function validateProfileCandidate(candidate) {
  const errors = [];
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    return { valid: false, errors: ['Profile entry must be an object.'] };
  }
  if (!candidate.portal) errors.push('Choose the registration portal or mark it unsure.');
  if (!candidate.stateOrUt) errors.push('Choose a State / UT.');
  if (!candidate.occupation) errors.push('Choose a broad occupation category.');

  const combinedText = [
    candidate.label,
    candidate.note,
    candidate.approxYear,
  ].filter(Boolean).join(' ');

  const scan = scanSensitiveInput(combinedText);
  if (scan.blocked) {
    errors.push(`Remove sensitive data (${scan.labels.join(', ')}) before adding this entry.`);
  }

  const rawRef = String(candidate.maskedRefLast4 ?? '').trim();
  if (rawRef && rawRef.replace(/[^A-Za-z0-9]/g, '').length > 4) {
    errors.push('Enter only the last 4 characters of a reference — never a full ID or UAN.');
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Compares non-sensitive worker profile snapshots to flag possible duplicate
 * entries without ever collecting full identity numbers or claiming an
 * official merge decision.
 */
export function detectDuplicateProfiles(profiles = []) {
  const list = Array.isArray(profiles) ? profiles : [];
  const matches = [];

  for (let i = 0; i < list.length; i += 1) {
    for (let j = i + 1; j < list.length; j += 1) {
      const a = list[i];
      const b = list[j];
      const reasons = [];
      let score = 0;

      const refA = normalizeMaskedLastFour(a.maskedRefLast4);
      const refB = normalizeMaskedLastFour(b.maskedRefLast4);
      if (refA && refB && refA === refB) {
        score += 3;
        reasons.push('Same final 4 reference characters recorded on both entries.');
      }

      if (a.portal && b.portal && a.portal === b.portal) {
        score += 1;
        reasons.push('Both entries reference the same portal or registration route.');
      }

      if (a.stateOrUt && b.stateOrUt && a.stateOrUt === b.stateOrUt) {
        score += 1;
        reasons.push(`Both entries list ${a.stateOrUt}.`);
      } else if (a.stateOrUt && b.stateOrUt && a.stateOrUt !== b.stateOrUt) {
        score += 1;
        reasons.push(`Cross-state overlap (${a.stateOrUt} vs ${b.stateOrUt}) — check portability/cancellation rules.`);
      }

      if (a.occupation && b.occupation && a.occupation === b.occupation) {
        score += 1;
        reasons.push('Same broad occupation category recorded.');
      }

      if (a.approxYear && b.approxYear && String(a.approxYear) === String(b.approxYear)) {
        score += 1;
        reasons.push(`Both entries are from approximate year ${a.approxYear}.`);
      }

      const sameCrossStateConflict = a.stateOrUt && b.stateOrUt && a.stateOrUt !== b.stateOrUt
        && a.portal === b.portal && a.occupation === b.occupation;

      if (score >= 3 || sameCrossStateConflict) {
        const confidence = score >= 5 || (refA && refB && refA === refB)
          ? 'likely'
          : sameCrossStateConflict
            ? 'needs_official_check'
            : 'possible';

        matches.push({
          id: `${a.id || i}__${b.id || j}`,
          pairIds: [a.id, b.id],
          labels: [a.label || `Entry ${i + 1}`, b.label || `Entry ${j + 1}`],
          confidence,
          reasons,
          officialDecision: false,
          nextStep: confidence === 'needs_official_check'
            ? 'Confirm written cancellation or portability rules with both State/UT authorities before registering again.'
            : 'Do not create a third entry. Check both masked acknowledgements on the official portal or via an authorised CSC / GMS desk.',
        });
      }
    }
  }

  return matches;
}

/**
 * Non-authoritative scheme enrollment readiness check. Explicitly reminds
 * users that Civic Help Setu cannot determine legal eligibility.
 */
export function evaluateEligibilityReadiness(input = {}) {
  const checks = [];
  let status = 'needs_official_confirmation';

  if (!input.stateOrUt || !input.occupation) {
    status = 'incomplete';
    checks.push({
      id: 'missing-context',
      severity: 'warn',
      message: 'Select both your current State/UT and broad work category to see jurisdiction-separated reminders.',
    });
  }

  if (input.epfoOrEsicMember === 'yes') {
    checks.push({
      id: 'epfo-esic-exclusion',
      severity: 'danger',
      message: 'Published e-Shram FAQs highlight EPFO/ESIC membership as an exclusion to check carefully. Confirm directly with the official portal before registering.',
    });
  } else if (input.epfoOrEsicMember === 'unsure') {
    checks.push({
      id: 'epfo-esic-unsure',
      severity: 'warn',
      message: 'Verify whether you currently have active EPFO or ESIC membership through an employer before applying.',
    });
  }

  if (input.incomeTaxPayee === 'yes') {
    checks.push({
      id: 'tax-exclusion',
      severity: 'danger',
      message: 'Income-tax payee status is a published exclusion to verify for e-Shram. Confirm current criteria on eshram.gov.in.',
    });
  }

  if (input.hasExistingRegistration === 'yes' || input.hasExistingRegistration === 'unsure') {
    checks.push({
      id: 'avoid-duplicate',
      severity: 'warn',
      message: 'Do not start a fresh registration yet. Compare non-sensitive details in the Duplicate Profile Resolver and ask the authority how to recover or update.',
    });
  }

  if (input.priorState && input.stateOrUt && input.priorState !== input.stateOrUt) {
    checks.push({
      id: 'interstate-boundary',
      severity: 'warn',
      message: `Moving from ${input.priorState} to ${input.stateOrUt} does not automatically transfer a State/UT welfare board record. Check both authorities separately.`,
    });
  }

  if (input.stateOrUt) {
    checks.push({
      id: 'state-unverified',
      severity: 'info',
      message: `State/UT welfare board rules for ${input.stateOrUt} are marked unverified in this workspace. Confirm rules, fees, and documents on the official State/UT portal.`,
    });
  }

  return {
    status,
    isOfficialDetermination: false,
    disclaimer: 'Preparation guidance only — this is NOT an official eligibility decision.',
    checks,
  };
}

/**
 * Builds a chronology entry strictly tagged as user-entered or official
 * reference so user notes are never displayed as official case status.
 */
export function buildChronologyEntry({ label, detail, date, origin = 'user_entered' }) {
  const safeOrigin = origin === 'official_reference' ? 'official_reference' : 'user_entered';
  const safeLabel = redactSensitiveText(label).text;
  const safeDetail = redactSensitiveText(detail).text;
  if (!safeLabel) {
    return { valid: false, error: 'Entry title is required.' };
  }
  const safeDate = date && parseIsoDate(date) ? date : new Date().toISOString().slice(0, 10);
  return {
    valid: true,
    entry: {
      id: `chr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      date: safeDate,
      label: safeLabel,
      detail: safeDetail,
      origin: safeOrigin,
      isOfficialStatus: false,
      statusBadge: safeOrigin === 'user_entered'
        ? 'User-entered note (NOT official status)'
        : 'Official published reference',
    },
  };
}

/**
 * Computes checklist completion separating required from optional evidence.
 */
export function computeJourneyProgress(checkedIds = [], items = EVIDENCE_ITEMS) {
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const requiredItems = items.filter((item) => item.requirement === 'required');
  const optionalItems = items.filter((item) => item.requirement === 'optional');
  const requiredDone = requiredItems.filter((item) => checkedSet.has(item.id)).length;
  const optionalDone = optionalItems.filter((item) => checkedSet.has(item.id)).length;
  const totalDone = requiredDone + optionalDone;
  const percent = items.length ? Math.round((totalDone / items.length) * 100) : 0;
  const requiredPercent = requiredItems.length ? Math.round((requiredDone / requiredItems.length) * 100) : 0;

  return {
    totalDone,
    totalCount: items.length,
    requiredDone,
    requiredCount: requiredItems.length,
    optionalDone,
    optionalCount: optionalItems.length,
    percent,
    requiredPercent,
  };
}

/**
 * Applies a reviewer action to a rule record with permission enforcement,
 * redaction, version bump, amendment history preservation, and audit log entry.
 */
export function applyRuleReviewAction({
  record,
  action,
  nextStatus,
  note,
  role = 'citizen',
  actorLabel = 'local-reviewer',
  now = new Date(),
}) {
  const requiredPermission = action === 'flag'
    ? 'flag_record'
    : action === 'amend_status'
      ? 'amend_record_status'
      : 'add_reviewer_note';

  if (!canPerformRoleAction(role, requiredPermission)) {
    return {
      ok: false,
      error: `Permission denied: role "${role}" cannot perform "${action}". Switch to Reviewer role to record public-record review actions.`,
    };
  }

  if (!record || !record.id) {
    return { ok: false, error: 'A valid rule record is required.' };
  }

  const redactedNote = redactSensitiveText(note || '');
  if (!redactedNote.text || redactedNote.text.length < 5) {
    return { ok: false, error: 'Reviewer note must be at least 5 characters (after removing any sensitive values).' };
  }

  const targetStatus = action === 'amend_status' && VERIFICATION_STATUSES.includes(nextStatus)
    ? nextStatus
    : action === 'flag'
      ? 'conflicting'
      : record.verificationStatus;

  const dateStr = (now instanceof Date ? now : new Date(now)).toISOString().slice(0, 10);
  const currentVersion = Number.parseFloat(record.version || '1.0');
  const nextVersion = action === 'amend_status'
    ? (Number.isFinite(currentVersion) ? (currentVersion + 0.1).toFixed(1) : '1.1')
    : (record.version || '1.0');

  const amendment = {
    version: nextVersion,
    date: dateStr,
    summary: redactedNote.text,
    status: targetStatus,
    actor: redactForLog(actorLabel || role),
  };

  const updatedRecord = {
    ...record,
    version: nextVersion,
    verificationStatus: targetStatus,
    amendmentHistory: [
      ...(Array.isArray(record.amendmentHistory) ? record.amendmentHistory : []),
      amendment,
    ],
  };

  const auditEntry = {
    id: `aud-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: (now instanceof Date ? now : new Date(now)).toISOString(),
    recordId: record.id,
    action,
    role,
    previousStatus: record.verificationStatus,
    nextStatus: targetStatus,
    redactionCount: redactedNote.redactionCount,
    summary: redactForLog(redactedNote.text),
  };

  return {
    ok: true,
    record: updatedRecord,
    auditEntry,
    redactionCount: redactedNote.redactionCount,
  };
}

/**
 * Generates a printable, privacy-safe plain-text preparation summary that
 * keeps user-entered notes strictly separated from officially published sources.
 */
export function buildPrintableSummary({
  readinessInput = {},
  profiles = [],
  duplicateMatches = [],
  checkedEvidenceIds = [],
  chronology = [],
  rules = [],
  generatedAt = new Date(),
} = {}) {
  const dateStr = (generatedAt instanceof Date ? generatedAt : new Date(generatedAt)).toISOString().slice(0, 10);
  const checkedSet = new Set(checkedEvidenceIds);

  const lines = [
    'UNORGANISED WORKER SCHEME ENROLLMENT & DUPLICATE PROFILE RESOLUTION',
    'Civic Help Setu — Independent Civic Information Guide (#6103)',
    `Prepared locally on: ${dateStr}`,
    '',
    'IMPORTANT DISCLAIMER',
    'This summary is a citizen preparation aid only. It is NOT an official application,',
    'eligibility decision, merge request, or live government case status.',
    'Do not write passwords, OTPs, full Aadhaar/UAN/PAN numbers, or bank credentials on this sheet.',
    '',
    'CONTEXT (USER-ENTERED — NOT OFFICIALLY CONFIRMED)',
    `State / UT: ${redactSensitiveText(readinessInput.stateOrUt || 'Not selected').text}`,
    `Prior State / UT: ${redactSensitiveText(readinessInput.priorState || 'Not provided').text}`,
    `Work category: ${redactSensitiveText(readinessInput.occupation || 'Not selected').text}`,
    '',
    'DUPLICATE PROFILE CHECK (NON-SENSITIVE ENTRIES)',
    ...(profiles.length
      ? profiles.map((p, idx) => `- Entry ${idx + 1}: ${redactSensitiveText(p.label || 'Unnamed').text} | Portal: ${p.portal} | State/UT: ${p.stateOrUt} | Last-4 ref: ${normalizeMaskedLastFour(p.maskedRefLast4) || 'none'}`)
      : ['- No profile snapshots added yet.']),
    ...(duplicateMatches.length
      ? [
          'Potential duplicate alerts (verify with official authority):',
          ...duplicateMatches.map((m) => `  * ${m.labels.join(' <-> ')} [${m.confidence}]: ${m.nextStep}`),
        ]
      : ['Potential duplicate alerts: None detected from entered snapshots.']),
    '',
    'EVIDENCE CHECKLIST (REQUIRED VS OPTIONAL)',
    ...EVIDENCE_ITEMS.map((item) => {
      const mark = checkedSet.has(item.id) ? '[x]' : '[ ]';
      return `${mark} (${item.requirement.toUpperCase()}) ${item.label}`;
    }),
    '',
    'CHRONOLOGY — USER-ENTERED NOTES (NOT OFFICIAL CASE STATUS)',
    ...(chronology.length
      ? chronology.map((entry) => `- ${entry.date} [${entry.origin === 'official_reference' ? 'PUBLISHED REF' : 'USER NOTE'}]: ${redactSensitiveText(entry.label).text}${entry.detail ? ` — ${redactSensitiveText(entry.detail).text}` : ''}`)
      : ['- No chronology notes recorded.']),
    '',
    'OFFICIALLY PUBLISHED SOURCES (SEPARATED BY JURISDICTION)',
    ...rules
      .filter((r) => safeHttpUrl(r.sourceUrl))
      .map((r) => {
        const meta = VERIFICATION_STATUS_META[r.verificationStatus]?.label || r.verificationStatus;
        return `- [${JURISDICTION_LABELS[r.jurisdiction] || r.jurisdiction}] ${r.title} (${meta}, v${r.version}) — ${r.issuingAuthority}: ${safeHttpUrl(r.sourceUrl)}`;
      }),
  ];

  return lines.join('\n');
}
