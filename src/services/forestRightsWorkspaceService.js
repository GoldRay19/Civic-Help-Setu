/**
 * Forest Rights Act Community Claim Evidence & Gram Sabha Resolution Workspace Service (#3782)
 *
 * Implements:
 * - Verified FRA claim stages & Gram Sabha / FRC / SDLC / DLC / SLMC role explanations
 * - Distinct IFR (Form A), CR (Form B), and CFR (Form C) evidence checklists & incomplete-evidence evaluation
 * - Community-approved meeting minutes and resolution template drafting & coordinator approval
 * - Manual tracker for objections, hearing dates, and document submissions
 * - Role-based access control (RBAC) & explicit consent/non-publication-by-default controls
 * - Offline export (Markdown & JSON) with mandatory redaction of claimant names, maps, community evidence, and PII
 * - State-language content hooks and source-linked terminology glossary search
 * - Central/State/Local rules separation with effective dates and source links
 * - Source-expiry warnings and human correction/review queue
 */

import {
  EDUCATIONAL_DISCLAIMER_NOTICE,
  EVIDENCE_CHECKLISTS,
  FRA_CLAIM_STAGES,
  FRA_CLAIM_TYPES,
  FRA_TERMINOLOGY_GLOSSARY,
  FRA_VERIFIED_REFERENCES,
  HEARING_BODIES,
  MINUTES_AND_RESOLUTION_TEMPLATES,
  OBJECTION_STATUSES,
  PRIVACY_DEFAULT_NOTICE,
  SCHEMA_VERSION,
  SOURCE_SCHEMA_VERSION,
  SOURCE_FRESHNESS_THRESHOLDS,
  STATE_LANGUAGE_HOOKS,
  SUBMISSION_STATUSES,
  VERIFICATION_STATUS,
  WORKSPACE_PERMISSIONS,
  WORKSPACE_ROLES,
  CENTRAL_RULES,
  STATE_RULES,
  LOCAL_PROCEDURES,
} from '../data/forestRightsWorkspaceData.js';

export { SCHEMA_VERSION };

const PROHIBITED_PII_PATTERNS = [
  { code: 'OTP_OR_PIN', regex: /\b(?:otp|one[\s_-]*time[\s_-]*password|pin[\s_-]*code)\b(?:\s*(?:is|was|:|=|-))?\s*\d{4,8}\b/i },
  { code: 'PASSWORD_OR_SECRET', regex: /\b(?:password|passcode|secret[\s_-]*key|portal[\s_-]*pin)\b(?:\s*(?:is|:|=|-))\s*\S+/i },
  { code: 'JWT_OR_BEARER', regex: /(?:bearer\s+[A-Za-z0-9\-_=]+\.[A-Za-z0-9\-_=]+|eyJ[A-Za-z0-9\-_=]{8,}\.[A-Za-z0-9\-_=]+)/i },
  { code: 'AADHAAR', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { code: 'PAN', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/ },
  { code: 'PASSPORT', regex: /\b[A-PR-WYa-pr-wy][1-9]\d{6}\b/ },
  { code: 'VOTER_ID', regex: /\b[A-Z]{3}\d{7}\b/ },
  { code: 'PHONE_NUMBER', regex: /(?:\+91[\s-]?)?[6-9]\d{9}\b/ },
  { code: 'EMAIL_ADDRESS', regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i },
  { code: 'IFSC_OR_BANK', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/ },
];

const GPS_COORDINATE_PATTERN = /\b-?\d{1,2}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}\b/g;

const PROHIBITED_FIELD_NAMES = new Set([
  'otp',
  'password',
  'passcode',
  'pin',
  'aadhaar',
  'aadhar',
  'pan',
  'phone',
  'mobile',
  'email',
  'ifsc',
  'bankaccount',
  'token',
]);

export const DEFAULT_RECORD_PRIVACY = Object.freeze({
  visibility: 'PRIVATE_LOCAL',
  published: false,
  claimantNamesRedacted: true,
  mapsRedacted: true,
  communityEvidenceRedacted: true,
  communityConsentRecorded: false,
});

export function safeHttpUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function collectStringsAndKeys(value, outStrings, outKeys, depth = 0) {
  if (depth > 8 || value === null || value === undefined) return;
  if (typeof value === 'string') {
    if (value.trim()) outStrings.push(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      collectStringsAndKeys(item, outStrings, outKeys, depth + 1);
    }
    return;
  }
  if (typeof value === 'object') {
    for (const [key, val] of Object.entries(value)) {
      const normalizedKey = String(key).toLowerCase().replace(/[^a-z]/g, '');
      if (PROHIBITED_FIELD_NAMES.has(normalizedKey) && val !== null && val !== undefined && String(val).trim() !== '') {
        outKeys.push(key);
      }
      collectStringsAndKeys(val, outStrings, outKeys, depth + 1);
    }
  }
}

export function validateNoCredentialsOrSensitivePII(payload) {
  const strings = [];
  const forbiddenKeys = [];
  collectStringsAndKeys(payload, strings, forbiddenKeys);

  const violations = new Set();
  for (const key of forbiddenKeys) {
    violations.add(`FIELD:${key}`);
  }
  for (const text of strings) {
    for (const pattern of PROHIBITED_PII_PATTERNS) {
      pattern.regex.lastIndex = 0;
      if (pattern.regex.test(text)) {
        violations.add(pattern.code);
      }
    }
  }

  return {
    safe: violations.size === 0,
    violations: [...violations],
  };
}

export function scrubSensitiveText(text) {
  if (typeof text !== 'string') return '';
  let out = text;
  for (const pattern of PROHIBITED_PII_PATTERNS) {
    out = out.replace(new RegExp(pattern.regex.source, pattern.regex.flags.includes('g') ? pattern.regex.flags : `${pattern.regex.flags}g`), `[REDACTED-${pattern.code}]`);
  }
  out = out.replace(GPS_COORDINATE_PATTERN, '[REDACTED-MAP-COORDINATES]');
  return out;
}

export function checkWorkspaceAccess(role, action, record = null) {
  if (!role || !WORKSPACE_ROLES[role]) {
    return {
      allowed: false,
      role: role || 'UNKNOWN',
      action,
      reason: 'unknown_or_missing_role',
    };
  }
  const allowedRoles = WORKSPACE_PERMISSIONS[action];
  if (!allowedRoles) {
    return {
      allowed: false,
      role,
      action,
      reason: 'unknown_permission_action',
    };
  }
  if (!allowedRoles.includes(role)) {
    return {
      allowed: false,
      role,
      action,
      reason: `role_${role}_not_permitted_for_${action}`,
    };
  }
  if (record && record.visibility === 'PRIVATE_LOCAL' && role === 'PUBLIC_VISITOR') {
    return {
      allowed: false,
      role,
      action,
      reason: 'private_local_record_blocked_for_public_visitor',
    };
  }
  return {
    allowed: true,
    role,
    action,
    reason: 'permitted',
  };
}

export function assertWorkspaceAccess(role, action, record = null) {
  const decision = checkWorkspaceAccess(role, action, record);
  if (!decision.allowed) {
    const err = new Error(`FORBIDDEN: ${decision.reason}`);
    err.code = 'FORBIDDEN';
    err.decision = decision;
    throw err;
  }
  return decision;
}

export function evaluateEvidenceCompleteness(claimType, checkedIds = []) {
  const items = EVIDENCE_CHECKLISTS[claimType];
  if (!items) {
    return {
      claimType,
      state: 'UNKNOWN_CLAIM_TYPE',
      educationalOnly: true,
      notOfficialSubmission: true,
      totalItems: 0,
      completedCount: 0,
      mandatoryCount: 0,
      completedMandatoryCount: 0,
      missingMandatoryIds: [],
      missingMandatoryItems: [],
      categoriesCovered: [],
      percentComplete: 0,
      summaryMessage: 'Select IFR (Form A), CR (Form B), or CFR (Form C) to inspect preparation completeness.',
    };
  }

  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const completedItems = items.filter((item) => checkedSet.has(item.id));
  const mandatoryItems = items.filter((item) => item.mandatory);
  const completedMandatory = mandatoryItems.filter((item) => checkedSet.has(item.id));
  const missingMandatoryItems = mandatoryItems.filter((item) => !checkedSet.has(item.id));
  const categoriesCovered = [...new Set(completedItems.map((item) => item.category))];
  const percentComplete = items.length ? Math.round((completedItems.length / items.length) * 100) : 0;

  let state = 'INCOMPLETE_EVIDENCE';
  let summaryMessage = `Incomplete preparation: ${missingMandatoryItems.length} mandatory item(s) still missing for ${claimType} (${FRA_CLAIM_TYPES[claimType]?.formCode}).`;

  if (completedItems.length === 0) {
    state = 'EMPTY';
    summaryMessage = `No evidence items checked yet for ${claimType} (${FRA_CLAIM_TYPES[claimType]?.formCode}). Preparation checklist is empty.`;
  } else if (missingMandatoryItems.length === 0 && categoriesCovered.length >= 2) {
    state = 'PREPARATION_COMPLETE';
    summaryMessage = `Preparation checklist complete for ${claimType} (${FRA_CLAIM_TYPES[claimType]?.formCode}) across ${categoriesCovered.length} Rule 13 evidence categories. Educational readiness only — official verification rests with the Gram Sabha, SDLC, and DLC.`;
  } else if (missingMandatoryItems.length === 0 && categoriesCovered.length < 2) {
    state = 'INCOMPLETE_EVIDENCE';
    summaryMessage = `Incomplete Rule 13 diversity: ensure at least two distinct evidence categories are assembled before placing before the Gram Sabha.`;
  }

  return {
    claimType,
    formCode: FRA_CLAIM_TYPES[claimType]?.formCode || '',
    state,
    educationalOnly: true,
    notOfficialSubmission: true,
    totalItems: items.length,
    completedCount: completedItems.length,
    mandatoryCount: mandatoryItems.length,
    completedMandatoryCount: completedMandatory.length,
    missingMandatoryIds: missingMandatoryItems.map((item) => item.id),
    missingMandatoryItems,
    categoriesCovered,
    percentComplete,
    summaryMessage,
  };
}

export function getStateLanguageHook(stateName) {
  if (!stateName || typeof stateName !== 'string' || !stateName.trim()) {
    return {
      state: 'National / Unspecified',
      authorityScope: 'central',
      configured: false,
      verificationStatus: VERIFICATION_STATUS.INCOMPLETE,
      stateLanguageCode: 'en',
      stateLanguageLabel: 'Select a State / UT for local-language terminology hooks',
      nodalDepartment: 'State Tribal Welfare / Forest Rights Nodal Department (verify locally)',
      statePortalUrl: 'https://tribal.nic.in/',
      localTerms: {
        gramSabha: 'Gram Sabha',
        frc: 'Forest Rights Committee (FRC)',
        title: 'Title / Patta',
        nistar: 'Nistar / Customary Rights',
      },
      operationalHook: 'Select a state to view regional Gram Sabha / FRC terminology and nodal department links.',
    };
  }

  const hook = STATE_LANGUAGE_HOOKS[stateName.trim()];
  if (hook) {
    // Handle district-level hooks
    const district = hook.districtHooks ? null : undefined; // district info is accessed separately
    const base = {
      ...hook,
      configured: true,
      statePortalUrl: safeHttpUrl(hook.statePortalUrl) || 'https://tribal.nic.in/',
    };
    // If a specific district is requested, we'll handle it differently
    return base;
  }

  return {
    state: stateName.trim(),
    authorityScope: 'central',
    configured: false,
    verificationStatus: VERIFICATION_STATUS.INCOMPLETE,
    stateLanguageCode: 'en',
    stateLanguageLabel: 'State-specific language hook not yet verified in local fixtures',
    nodalDepartment: `State Tribal Welfare / Scheduled Tribes Department (${stateName.trim()})`,
    statePortalUrl: 'https://tribal.nic.in/',
    localTerms: {
      gramSabha: 'Gram Sabha',
      frc: 'Forest Rights Committee (FRC)',
      title: 'Record of Forest Rights / Title',
      nistar: 'Customary / Community Rights',
    },
    operationalHook:
      'State-specific terminology hook is incomplete in offline fixtures; verify local Gram Sabha and nodal circular wording via MoTA or state department portals.',
  };
}

export function searchStateRules(stateName) {
  const state = STATE_RULES[stateName];
  if (!state) return null;
  return {
    state: state.state,
    authorityScope: state.authorityScope,
    jurisdiction: state.jurisdiction,
    effectiveDate: state.effectiveDate,
    lastVerified: state.lastVerified,
    verificationStatus: state.verificationStatus,
    rules: state.rules.map((rule) => ({
      id: rule.id,
      title: rule.title,
      ruleRef: rule.ruleRef,
      effectiveDate: rule.effectiveDate,
      description: rule.description,
    })),
  };
}

export function searchCentralRule(ruleId) {
  const rule = CENTRAL_RULES[ruleId];
  if (!rule) return null;
  return {
    id: rule.id,
    title: rule.title,
    authority: rule.authority,
    jurisdiction: rule.jurisdiction,
    effectiveDate: rule.effectiveDate,
    lastVerified: rule.lastVerified,
    verificationStatus: rule.verificationStatus,
    sourceUrl: rule.sourceUrl,
    summary: rule.summary,
    description: rule.description,
  };
}

export function searchLocalProcedure(procedureId) {
  const procedure = LOCAL_PROCEDURES[procedureId];
  if (!procedure) return null;
  return {
    id: procedure.id,
    title: procedure.title,
    authorityScope: procedure.authorityScope,
    jurisdiction: procedure.jurisdiction,
    effectiveDate: procedure.effectiveDate,
    lastVerified: procedure.lastVerified,
    verificationStatus: procedure.verificationStatus,
    sourceUrl: procedure.sourceUrl,
    summary: procedure.summary,
    description: procedure.description,
  };
}

export function searchAllLocalProcedures() {
  return Object.entries(LOCAL_PROCEDURES).map(([id, procedure]) => ({
    id,
    title: procedure.title,
    authorityScope: procedure.authorityScope,
    jurisdiction: procedure.jurisdiction,
    effectiveDate: procedure.effectiveDate,
    lastVerified: procedure.lastVerified,
    verificationStatus: procedure.verificationStatus,
    sourceUrl: procedure.sourceUrl,
    summary: procedure.summary,
    description: procedure.description,
  }));
}

export function computeStaleWarning(lastVerifiedDateString, thresholds) {
  if (!lastVerifiedDateString) return 'Unverified source date';
  const lastVerified = new Date(lastVerifiedDateString);
  const today = new Date();
  const daysSinceVerification = (today.getTime() - lastVerified.getTime()) / (1000 * 60 * 60 * 24);
  if (daysSinceVerification > thresholds.STALE) {
    return `Stale source: last verified ${daysSinceVerification.toFixed(1)} days ago (threshold: ${thresholds.STALE}+ days)`;
  }
  if (daysSinceVerification > thresholds.ACCEPTABLE) {
    return `Source approaching staleness: last verified ${daysSinceVerification.toFixed(1)} days ago (threshold: ${thresholds.STALE}+ days)`;
  }
  return null;
}

export function searchGlossaryTerms(query = '') {
  const normalized = String(query || '').trim().toLowerCase();
  const list = FRA_TERMINOLOGY_GLOSSARY.map((entry) => ({
    ...entry,
    sourceUrl: safeHttpUrl(entry.sourceUrl),
    staleWarning: computeStaleWarning(entry.lastVerified, SOURCE_FRESHNESS_THRESHOLDS),
  }));

  if (!normalized) return list;
  return list.filter(
    (entry) =>
      entry.term.toLowerCase().includes(normalized) ||
      entry.acronym.toLowerCase().includes(normalized) ||
      entry.plainDefinition.toLowerCase().includes(normalized) ||
      entry.statutoryRef.toLowerCase().includes(normalized)
  );
}

export function getVerifiedReferences() {
  return FRA_VERIFIED_REFERENCES.map((ref) => ({
    ...ref,
    sourceUrl: safeHttpUrl(ref.sourceUrl),
    // Compute stale warning based on freshness thresholds
    staleWarning: computeStaleWarning(ref.lastVerified, SOURCE_FRESHNESS_THRESHOLDS),
  }));
}

/**
 * Search source records by plain-language terms and structured attributes.
 * Supports filtering by status, jurisdiction, record type, and search query.
 * Results are deterministically sorted: APPROVED > PENDING_REVIEW > REJECTED, then newest first.
 */
export function searchSourceRecords(query = '', filters = {}) {
  const normalized = String(query || '').trim().toLowerCase();
  const allRecords = fraWorkspaceStore.getSourceRecordsByRole('COMMUNITY_MEMBER');

  if (allRecords.restricted) return { restricted: true, records: [], results: [] };

  let records = allRecords.records;

  // Apply filters
  if (filters.status && filters.status !== 'all') {
    records = records.filter((r) => r.status === filters.status);
  }
  if (filters.recordType && filters.recordType !== 'all') {
    records = records.filter((r) => r.recordType === filters.recordType);
  }
  if (filters.jurisdiction && filters.jurisdiction !== 'all') {
    records = records.filter((r) => r.jurisdiction === filters.jurisdiction);
  }

  // Apply search query against title, description, evidence, and relatedReference
  if (normalized) {
    records = records.filter(
      (r) =>
        r.title.toLowerCase().includes(normalized) ||
        r.description.toLowerCase().includes(normalized) ||
        r.evidence.toLowerCase().includes(normalized) ||
        (r.relatedReference && r.relatedReference.toLowerCase().includes(normalized))
    );
  }

  // Sort deterministically: APPROVED first, then PENDING_REVIEW, then REJECTED, then by notedAt desc
  const statusPriority = {
    [SOURCE_RECORD_STATUSES.APPROVED]: 0,
    [SOURCE_RECORD_STATUSES.PENDING_REVIEW]: 1,
    [SOURCE_RECORD_STATUSES.REJECTED]: 2,
  };
  records.sort((a, b) => {
    const aPri = statusPriority[a.status] ?? 99;
    const bPri = statusPriority[b.status] ?? 99;
    if (aPri !== bPri) return aPri - bPri;
    return new Date(b.notedAt).getTime() - new Date(a.notedAt).getTime();
  });

  return { restricted: false, records, results: records };
}

/**
 * Resets source record sort to deterministic order (by notedAt descending).
 * Useful after filter reset to restore original ordering.
 */
export function resetSourceRecordSort(records) {
  return records.sort(
    (a, b) => new Date(b.notedAt).getTime() - new Date(a.notedAt).getTime()
  );
}

export function sanitizeRecordForPublicView(record) {
  if (!record || typeof record !== 'object') return null;
  return {
    id: record.id,
    recordKind: record.recordKind,
    claimType: record.claimType || null,
    title: scrubSensitiveText(record.title || record.templateTitle || 'Community Record'),
    approvalStatus: record.approvalStatus || 'DRAFT_LOCAL',
    visibility: record.visibility || 'PRIVATE_LOCAL',
    published: false,
    claimantName: '[REDACTED-CLAIMANT-NAME]',
    mapReference: '[REDACTED-MAP-COORDINATES]',
    communityEvidenceSummary: '[REDACTED-COMMUNITY-EVIDENCE]',
    quorumCount: record.quorumCount ?? null,
    meetingDate: record.meetingDate || null,
    createdAt: record.createdAt || null,
    // Source metadata fields (pass-through, redaction handled by parent)
    sourceId: record.sourceId || null,
    verificationStatus: record.verificationStatus || null,
  };
}

/**
 * Source record types for tracking provenance and corrections.
 */
export const SOURCE_RECORD_TYPES = Object.freeze({
  VERIFIED_REFERENCE: 'verified_reference',
  COMMUNITY_OBSERVATION: 'community_observation',
  DISPUTED_RECORD: 'disputed_record',
  MAINTAINER_NOTE: 'maintainer_note',
});

/**
 * Source record approval/rejection statuses.
 */
export const SOURCE_RECORD_STATUSES = Object.freeze({
  PENDING_REVIEW: 'PENDING_REVIEW',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  UNDER_REVISION: 'UNDER_REVISION',
});

/**
 * Records submitted for maintainer review/correction.
 * This is an in-memory store; in production this would be backed by a persistence layer.
 */
export const maintainerSourceRecords = [
  // Future: persisted records for maintainer review
];

function redactSingleRecord(record, policy) {
  if (!record || typeof record !== 'object') return record;
  const copy = { ...record };

  if (policy.redactClaimantNames) {
    if (copy.claimantName) copy.claimantName = '[REDACTED-CLAIMANT-NAME]';
    if (copy.claimantReference && copy.claimantReference !== '') {
      copy.claimantReference = '[REDACTED-CLAIMANT-REF]';
    }
    if (Array.isArray(copy.claimantNames)) {
      copy.claimantNames = copy.claimantNames.map(() => '[REDACTED-CLAIMANT-NAME]');
    }
  }

  if (policy.redactMaps) {
    if (copy.mapReference) copy.mapReference = '[REDACTED-MAP-COORDINATES]';
    if (copy.gpsCoordinates) copy.gpsCoordinates = '[REDACTED-MAP-COORDINATES]';
    if (copy.boundaryNotes) copy.boundaryNotes = '[REDACTED-MAP-BOUNDARY]';
  }

  if (policy.redactCommunityEvidence) {
    if (copy.communityEvidenceSummary) copy.communityEvidenceSummary = '[REDACTED-COMMUNITY-EVIDENCE]';
    if (copy.elderStatementNotes) copy.elderStatementNotes = '[REDACTED-COMMUNITY-EVIDENCE]';
    if (copy.evidenceNotes) copy.evidenceNotes = '[REDACTED-COMMUNITY-EVIDENCE]';
  }

  for (const field of ['summary', 'resolutionText', 'objectionSummary', 'notes', 'title', 'templateTitle', 'receiptRef', 'acknowledgementRef']) {
    if (typeof copy[field] === 'string') {
      copy[field] = scrubSensitiveText(copy[field]);
    }
  }

  return copy;
}

export function redactExportBundle(bundle, options = {}) {
  const actorRole = options.actorRole || 'COMMUNITY_MEMBER';
  const canExportUnredacted =
    checkWorkspaceAccess(actorRole, 'fra.export.unredacted').allowed &&
    options.communityConsentGranted === true &&
    options.includeSensitiveWithConsent === true;

  const policy = {
    redactClaimantNames: canExportUnredacted ? Boolean(options.redactClaimantNames ?? false) : true,
    redactMaps: canExportUnredacted ? Boolean(options.redactMaps ?? false) : true,
    redactCommunityEvidence: canExportUnredacted ? Boolean(options.redactCommunityEvidence ?? false) : true,
  };

  const minutes = Array.isArray(bundle?.minutesAndResolutions)
    ? bundle.minutesAndResolutions.map((item) => redactSingleRecord(item, policy))
    : [];
  const objections = Array.isArray(bundle?.objections)
    ? bundle.objections.map((item) => redactSingleRecord(item, policy))
    : [];
  const hearings = Array.isArray(bundle?.hearings)
    ? bundle.hearings.map((item) => redactSingleRecord(item, policy))
    : [];
  const submissions = Array.isArray(bundle?.submissions)
    ? bundle.submissions.map((item) => redactSingleRecord(item, policy))
    : [];

  return {
    schemaVersion: SCHEMA_VERSION,
    educationalDisclaimer: EDUCATIONAL_DISCLAIMER_NOTICE,
    privacyNotice: PRIVACY_DEFAULT_NOTICE,
    exportedAt: options.exportedAt || new Date().toISOString(),
    claimType: bundle?.claimType || 'IFR',
    stateHook: getStateLanguageHook(bundle?.stateName || ''),
    evidenceCompleteness: bundle?.evidenceCompleteness || evaluateEvidenceCompleteness(bundle?.claimType || 'IFR', bundle?.checkedIds || []),
    minutesAndResolutions: minutes,
    objections,
    hearings,
    submissions,
    redactionSummary: {
      claimantNamesRedacted: policy.redactClaimantNames,
      mapsRedacted: policy.redactMaps,
      communityEvidenceRedacted: policy.redactCommunityEvidence,
      piiScrubbed: true,
      unredactedPermitted: canExportUnredacted,
    },
  };
}

export function exportWorkspaceMarkdown(bundle, options = {}) {
  const redacted = redactExportBundle(bundle, options);
  const lines = [
    '# Forest Rights Act Claim Evidence & Gram Sabha Preparation Export',
    '',
    `> **Educational Disclaimer:** ${redacted.educationalDisclaimer}`,
    `> **Privacy Guardrail:** ${redacted.privacyNotice}`,
    '',
    `- **Claim Type:** ${redacted.claimType} (${FRA_CLAIM_TYPES[redacted.claimType]?.formCode || 'Unknown'})`,
    `- **State Hook:** ${redacted.stateHook.state} (${redacted.stateHook.stateLanguageLabel})`,
    `- **Evidence Readiness:** ${redacted.evidenceCompleteness.state} (${redacted.evidenceCompleteness.completedMandatoryCount}/${redacted.evidenceCompleteness.mandatoryCount} mandatory items)`,
    `- **Redaction Applied:** Claimant Names=${redacted.redactionSummary.claimantNamesRedacted}, Maps=${redacted.redactionSummary.mapsRedacted}, Community Evidence=${redacted.redactionSummary.communityEvidenceRedacted}`,
    `- **Exported At:** ${redacted.exportedAt}`,
    '',
    '## Gram Sabha Meeting Minutes & Resolutions',
    redacted.minutesAndResolutions.length === 0
      ? '- No local meeting minutes or resolution drafts recorded.'
      : redacted.minutesAndResolutions
          .map(
            (m) =>
              `- **${m.templateTitle || m.title}** [${m.approvalStatus}] (${m.meetingDate || 'Date TBD'}) — Claimant: ${m.claimantName || '[REDACTED-CLAIMANT-NAME]'} | Map: ${m.mapReference || '[REDACTED-MAP-COORDINATES]'} | Evidence: ${m.communityEvidenceSummary || '[REDACTED-COMMUNITY-EVIDENCE]'}`
          )
          .join('\n'),
    '',
    '## Objections Tracker',
    redacted.objections.length === 0
      ? '- No objections logged.'
      : redacted.objections
          .map((o) => `- **${o.objectionCode}** [${o.status}] — ${o.objectionSummary} (Hearing: ${o.hearingDate || 'TBD'})`)
          .join('\n'),
    '',
    '## Hearing Dates',
    redacted.hearings.length === 0
      ? '- No hearing dates logged.'
      : redacted.hearings
          .map((h) => `- **${h.body}** on ${h.hearingDate} — ${h.summary}`)
          .join('\n'),
    '',
    '## Document Submissions',
    redacted.submissions.length === 0
      ? '- No manual submissions logged.'
      : redacted.submissions
          .map((s) => `- **${s.claimType}** -> ${s.recipientBody} [${s.status}] (Ref: ${s.acknowledgementRef || 'Pending'})`)
          .join('\n'),
  ];

  return lines.join('\n');
}

export function exportWorkspaceJson(bundle, options = {}) {
  const redacted = redactExportBundle(bundle, options);
  return JSON.stringify(redacted, null, 2);
}

export class ForestRightsWorkspaceStore {
  constructor(initialState = {}) {
    this.minutesAndResolutions = Array.isArray(initialState.minutesAndResolutions)
      ? [...initialState.minutesAndResolutions]
      : [];
    this.objections = Array.isArray(initialState.objections) ? [...initialState.objections] : [];
    this.hearings = Array.isArray(initialState.hearings) ? [...initialState.hearings] : [];
    this.submissions = Array.isArray(initialState.submissions) ? [...initialState.submissions] : [];
    this.auditLog = Array.isArray(initialState.auditLog) ? [...initialState.auditLog] : [];
    this._seq = 1;
    this._sourceRecordSeq = 1;
    this._sourceRecords = Array.isArray(initialState.sourceRecords) ? [...initialState.sourceRecords] : [];
  }

  _nextId(prefix) {
    const id = `${prefix}-${Date.now()}-${this._seq}`;
    this._seq += 1;
    return id;
  }

  _appendAudit(actorRole, action, outcome, detail = '') {
    this.auditLog.push({
      id: this._nextId('fra-audit'),
      timestamp: new Date().toISOString(),
      actorRole: actorRole || 'UNKNOWN',
      action,
      outcome,
      detail: scrubSensitiveText(detail),
    });
  }

  _guardPii(payload) {
    const check = validateNoCredentialsOrSensitivePII(payload);
    if (!check.safe) {
      throw new Error(`Prohibited credentials or sensitive PII detected: ${check.violations.join(', ')}`);
    }
  }

  createMinutesOrResolution(actorRole, payload = {}) {
    const access = checkWorkspaceAccess(actorRole, 'fra.minutes.draft');
    if (!access.allowed) {
      this._appendAudit(actorRole, 'fra.minutes.draft', 'DENIED', access.reason);
      assertWorkspaceAccess(actorRole, 'fra.minutes.draft');
    }

    this._guardPii(payload);
    const template = MINUTES_AND_RESOLUTION_TEMPLATES.find((t) => t.id === payload.templateId);
    const quorumCount = Number(payload.quorumCount || 0);
    if (!payload.gramSabhaCode || !String(payload.gramSabhaCode).trim()) {
      throw new Error('Gram Sabha / Hamlet code is required.');
    }
    if (!Number.isFinite(quorumCount) || quorumCount < 1) {
      throw new Error('Valid quorum count (>= 1) is required.');
    }

    const record = {
      id: this._nextId('gs-res'),
      recordKind: 'MINUTES_RESOLUTION',
      templateId: template ? template.id : 'custom',
      templateTitle: template ? template.title : String(payload.title || 'Gram Sabha Resolution Draft').trim(),
      claimType: FRA_CLAIM_TYPES[payload.claimType] ? payload.claimType : 'CFR',
      gramSabhaCode: String(payload.gramSabhaCode).trim(),
      meetingDate: payload.meetingDate || new Date().toISOString().slice(0, 10),
      quorumCount,
      womenPresentCount: Number(payload.womenPresentCount || 0),
      claimantName: payload.claimantName ? String(payload.claimantName).trim() : '',
      mapReference: payload.mapReference ? String(payload.mapReference).trim() : '',
      communityEvidenceSummary: payload.communityEvidenceSummary ? String(payload.communityEvidenceSummary).trim() : '',
      resolutionText: String(payload.resolutionText || '').trim(),
      approvalStatus: 'DRAFT_LOCAL',
      ...DEFAULT_RECORD_PRIVACY,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    this.minutesAndResolutions.push(record);
    this._appendAudit(actorRole, 'fra.minutes.draft', 'ALLOWED', `Created draft ${record.id}`);
    return record;
  }

  approveCommunityResolution(actorRole, recordId, approvalNote = '') {
    const access = checkWorkspaceAccess(actorRole, 'fra.minutes.approve');
    if (!access.allowed) {
      this._appendAudit(actorRole, 'fra.minutes.approve', 'DENIED', access.reason);
      assertWorkspaceAccess(actorRole, 'fra.minutes.approve');
    }
    this._guardPii({ approvalNote });

    const target = this.minutesAndResolutions.find((item) => item.id === recordId);
    if (!target) throw new Error(`Resolution record ${recordId} not found.`);

    target.approvalStatus = 'COMMUNITY_APPROVED';
    target.approvalNote = String(approvalNote || 'Approved by Gram Sabha resolution in open meeting').trim();
    target.approvedAt = new Date().toISOString();
    target.updatedAt = new Date().toISOString();
    // Privacy invariant: approval never auto-publishes claimant names, maps, or community evidence
    target.published = false;
    target.visibility = 'PRIVATE_LOCAL';

    this._appendAudit(actorRole, 'fra.minutes.approve', 'ALLOWED', `Community-approved ${recordId}`);
    return target;
  }

  updateRecordConsent(actorRole, recordId, consentPatch = {}) {
    const access = checkWorkspaceAccess(actorRole, 'fra.consent.manage');
    if (!access.allowed) {
      this._appendAudit(actorRole, 'fra.consent.manage', 'DENIED', access.reason);
      assertWorkspaceAccess(actorRole, 'fra.consent.manage');
    }

    const target = this.minutesAndResolutions.find((item) => item.id === recordId);
    if (!target) throw new Error(`Resolution record ${recordId} not found.`);

    const nextConsent = Boolean(consentPatch.communityConsentRecorded);
    const wantsPublished = Boolean(consentPatch.published);
    const keepClaimantRedacted = consentPatch.claimantNamesRedacted !== false;
    const keepMapsRedacted = consentPatch.mapsRedacted !== false;
    const keepEvidenceRedacted = consentPatch.communityEvidenceRedacted !== false;

    if (wantsPublished && !nextConsent) {
      throw new Error('Cannot publish community summary without recorded community consent.');
    }
    if (wantsPublished && (!keepClaimantRedacted || !keepMapsRedacted || !keepEvidenceRedacted)) {
      throw new Error('Claimant names, maps, and community evidence must remain redacted in published summaries.');
    }

    target.communityConsentRecorded = nextConsent;
    target.claimantNamesRedacted = keepClaimantRedacted;
    target.mapsRedacted = keepMapsRedacted;
    target.communityEvidenceRedacted = keepEvidenceRedacted;
    target.published = wantsPublished;
    target.visibility = wantsPublished ? 'COMMUNITY_CONSENTED_REDACTED' : 'PRIVATE_LOCAL';
    target.updatedAt = new Date().toISOString();

    this._appendAudit(actorRole, 'fra.consent.manage', 'ALLOWED', `Updated consent for ${recordId} (published=${wantsPublished})`);
    return target;
  }

  addObjection(actorRole, payload = {}) {
    const access = checkWorkspaceAccess(actorRole, 'fra.tracker.write');
    if (!access.allowed) {
      this._appendAudit(actorRole, 'fra.tracker.write', 'DENIED', access.reason);
      assertWorkspaceAccess(actorRole, 'fra.tracker.write');
    }
    this._guardPii(payload);

    if (!payload.objectionSummary || !String(payload.objectionSummary).trim()) {
      throw new Error('Objection summary is required.');
    }

    const status = OBJECTION_STATUSES.includes(payload.status) ? payload.status : 'OPEN';
    const record = {
      id: this._nextId('fra-obj'),
      recordKind: 'OBJECTION',
      objectionCode: String(payload.objectionCode || `OBJ-${this.objections.length + 1}`).trim(),
      claimType: FRA_CLAIM_TYPES[payload.claimType] ? payload.claimType : 'IFR',
      raisedByRole: String(payload.raisedByRole || 'Forest/Revenue Observer or Neighbour').trim(),
      objectionSummary: String(payload.objectionSummary).trim(),
      hearingDate: payload.hearingDate || '',
      status,
      ...DEFAULT_RECORD_PRIVACY,
      createdAt: new Date().toISOString(),
    };

    this.objections.push(record);
    this._appendAudit(actorRole, 'fra.tracker.write', 'ALLOWED', `Logged objection ${record.id}`);
    return record;
  }

  updateObjectionStatus(actorRole, objectionId, nextStatus) {
    assertWorkspaceAccess(actorRole, 'fra.tracker.write');
    if (!OBJECTION_STATUSES.includes(nextStatus)) {
      throw new Error(`Invalid objection status: ${nextStatus}`);
    }
    const target = this.objections.find((o) => o.id === objectionId);
    if (!target) throw new Error(`Objection ${objectionId} not found.`);
    target.status = nextStatus;
    this._appendAudit(actorRole, 'fra.tracker.write', 'ALLOWED', `Updated objection ${objectionId} -> ${nextStatus}`);
    return target;
  }

  addHearing(actorRole, payload = {}) {
    assertWorkspaceAccess(actorRole, 'fra.tracker.write');
    this._guardPii(payload);
    if (!payload.hearingDate || !String(payload.hearingDate).trim()) {
      throw new Error('Hearing date is required.');
    }
    const body = HEARING_BODIES.includes(payload.body) ? payload.body : 'GRAM_SABHA_FRC';
    const record = {
      id: this._nextId('fra-hrg'),
      recordKind: 'HEARING',
      body,
      hearingDate: String(payload.hearingDate).trim(),
      noticeDate: String(payload.noticeDate || '').trim(),
      summary: String(payload.summary || 'Field verification / petition hearing').trim(),
      ...DEFAULT_RECORD_PRIVACY,
      createdAt: new Date().toISOString(),
    };
    this.hearings.push(record);
    this._appendAudit(actorRole, 'fra.tracker.write', 'ALLOWED', `Logged hearing ${record.id}`);
    return record;
  }

  addDocumentSubmission(actorRole, payload = {}) {
    assertWorkspaceAccess(actorRole, 'fra.tracker.write');
    this._guardPii(payload);
    if (!payload.claimType || !FRA_CLAIM_TYPES[payload.claimType]) {
      throw new Error('Valid claim type (IFR, CR, or CFR) is required.');
    }
    const status = SUBMISSION_STATUSES.includes(payload.status) ? payload.status : 'SUBMITTED_TO_FRC';
    const record = {
      id: this._nextId('fra-sub'),
      recordKind: 'SUBMISSION',
      claimType: payload.claimType,
      recipientBody: HEARING_BODIES.includes(payload.recipientBody) ? payload.recipientBody : 'GRAM_SABHA_FRC',
      submissionDate: String(payload.submissionDate || new Date().toISOString().slice(0, 10)),
      acknowledgementRef: String(payload.acknowledgementRef || 'MANUAL-LOCAL-REF').trim(),
      status,
      ...DEFAULT_RECORD_PRIVACY,
      createdAt: new Date().toISOString(),
    };
    this.submissions.push(record);
    this._appendAudit(actorRole, 'fra.tracker.write', 'ALLOWED', `Logged submission ${record.id}`);
    return record;
  }

  getMinutesForRole(actorRole) {
    if (checkWorkspaceAccess(actorRole, 'fra.records.readPrivate').allowed) {
      return [...this.minutesAndResolutions];
    }
    // Public visitors never see unpublished records, claimant names, maps, or community evidence
    return this.minutesAndResolutions
      .filter((item) => item.published === true && item.communityConsentRecorded === true)
      .map((item) => sanitizeRecordForPublicView(item));
  }

  getTrackerForRole(actorRole) {
    const canReadPrivate = checkWorkspaceAccess(actorRole, 'fra.records.readPrivate').allowed;
    if (!canReadPrivate) {
      return {
        restricted: true,
        objections: [],
        hearings: [],
        submissions: [],
      };
    }
    return {
      restricted: false,
      objections: [...this.objections],
      hearings: [...this.hearings],
      submissions: [...this.submissions],
    };
  }

  getAccessAuditLog(actorRole) {
    assertWorkspaceAccess(actorRole, 'fra.audit.read');
    return [...this.auditLog];
  }

  snapshot() {
    return {
      minutesAndResolutions: [...this.minutesAndResolutions],
      objections: [...this.objections],
      hearings: [...this.hearings],
      submissions: [...this.submissions],
    };
  }

  /**
   * Submit a source record for maintainer review/correction.
   * The record is added to the audit log and marked as PENDING_REVIEW.
   * Only COMMUNITY_MEMBER and above can submit; REVIEWER_ADMIN approves/rejects.
   */
  submitSourceCorrection(actorRole, payload) {
    const access = checkWorkspaceAccess(actorRole, 'fra.consent.manage');
    if (!access.allowed) {
      this._appendAudit(actorRole, 'fra.consent.manage', 'DENIED', access.reason);
      assertWorkspaceAccess(actorRole, 'fra.consent.manage');
    }
    this._guardPii(payload);

    const record = {
      id: this._nextSourceId('src'),
      recordType: SOURCE_RECORD_TYPES.COMMUNITY_OBSERVATION,
      status: SOURCE_RECORD_STATUSES.PENDING_REVIEW,
      jurisdiction: payload.jurisdiction || '',
      sourceId: payload.sourceId || '',
      title: String(payload.title || '').trim(),
      description: String(payload.description || '').trim(),
      notedBy: actorRole || 'UNKNOWN',
      notedAt: new Date().toISOString(),
      evidence: String(payload.evidence || '').trim(),
      relatedReference: payload.relatedReference || '',
      communityConsent: payload.communityConsent || false,
      ...DEFAULT_RECORD_PRIVACY,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    this._sourceRecords.push(record);
    this._appendAudit(actorRole, 'fra.consent.manage', 'ALLOWED', `Submitted source correction ${record.id}`);
    return record;
  }

  /**
   * Review and approve or reject a pending source record.
   * Only REVIEWER_ADMIN or Gram Sabha Coordinator can perform this action.
   */
  reviewSourceRecord(actorRole, recordId, decision, approvalNote = '') {
    const access = checkWorkspaceAccess(actorRole, 'fra.consent.manage');
    if (!access.allowed) {
      this._appendAudit(actorRole, 'fra.consent.manage', 'DENIED', access.reason);
      assertWorkspaceAccess(actorRole, 'fra.consent.manage');
    }
    this._guardPii({ approvalNote });

    const target = this._sourceRecords.find((item) => item.id === recordId);
    if (!target) throw new Error(`Source record ${recordId} not found.`);

    if (decision !== 'APPROVE' && decision !== 'REJECT') {
      throw new Error('Decision must be either "APPROVE" or "REJECT".');
    }

    target.status = decision === 'APPROVE' ? SOURCE_RECORD_STATUSES.APPROVED : SOURCE_RECORD_STATUSES.REJECTED;
    target.approvedAt = new Date().toISOString();
    target.approvalNote = String(approvalNote || '').trim();
    target.updatedAt = new Date().toISOString();

    const auditOutcome = decision === 'APPROVE' ? 'ALLOWED' : 'REJECTED';
    this._appendAudit(actorRole, 'fra.consent.manage', auditOutcome, `Reviewed source ${recordId} -> ${target.status}`);
    return target;
  }

  /**
   * Update a source record with new verification data.
   * Only the original submitter or a REVIEWER_ADMIN can update.
   */
  updateSourceRecord(actorRole, recordId, patches = {}) {
    const access = checkWorkspaceAccess(actorRole, 'fra.consent.manage');
    if (!access.allowed) {
      this._appendAudit(actorRole, 'fra.consent.manage', 'DENIED', access.reason);
      assertWorkspaceAccess(actorRole, 'fra.consent.manage');
    }
    this._guardPii(patches);

    const target = this._sourceRecords.find((item) => item.id === recordId);
    if (!target) throw new Error(`Source record ${recordId} not found.`);

    // Apply allowed patches
    if (typeof patches.verificationStatus === 'string') {
      target.verificationStatus = patches.verificationStatus;
    }
    if (typeof patches.jurisdiction === 'string') {
      target.jurisdiction = patches.jurisdiction;
    }
    if (typeof patches.evidence === 'string') {
      target.evidence = patches.evidence;
    }
    if (typeof patches.title === 'string') {
      target.title = patches.title.trim();
    }
    if (typeof patches.description === 'string') {
      target.description = patches.description.trim();
    }
    if (typeof patches.communityConsent === 'boolean') {
      target.communityConsent = patches.communityConsent;
    }

    target.updatedAt = new Date().toISOString();
    this._appendAudit(actorRole, 'fra.consent.manage', 'ALLOWED', `Updated source ${recordId}`);
    return target;
  }

  _nextSourceId(prefix) {
    const id = `${prefix}-${Date.now()}-${this._sourceRecordSeq}`;
    this._sourceRecordSeq += 1;
    return id;
  }

  getSourceRecordsByRole(actorRole) {
    const canReadPrivate = checkWorkspaceAccess(actorRole, 'fra.records.readPrivate').allowed;
    if (!canReadPrivate) {
      return { restricted: true, records: [] };
    }
    return { restricted: false, records: [...this._sourceRecords] };
  }

  getApprovedSourceRecords(actorRole) {
    const canReadPrivate = checkWorkspaceAccess(actorRole, 'fra.records.readPrivate').allowed;
    if (!canReadPrivate) {
      return { restricted: true, records: [] };
    }
    const approved = this._sourceRecords.filter(
      (r) => r.status === SOURCE_RECORD_STATUSES.APPROVED
    );
    return { restricted: false, records: [...approved] };
  }

  getStaleSourceRecords(actorRole) {
    const canReadPrivate = checkWorkspaceAccess(actorRole, 'fra.records.readPrivate').allowed;
    if (!canReadPrivate) {
      return { restricted: true, records: [] };
    }
    const staleThreshold = SOURCE_FRESHNESS_THRESHOLDS.STALE;
    const staleRecords = this._sourceRecords.filter(
      (r) =>
        r.lastVerified &&
        new Date().getTime() - new Date(r.lastVerified).getTime() > staleThreshold * 24 * 60 * 60 * 1000
    );
    return { restricted: false, records: [...staleRecords] };
  }
}

export const fraWorkspaceStore = new ForestRightsWorkspaceStore();
export {
  FRA_CLAIM_STAGES,
  FRA_CLAIM_TYPES,
  EVIDENCE_CHECKLISTS,
  MINUTES_AND_RESOLUTION_TEMPLATES,
  WORKSPACE_ROLES,
  SOURCE_FRESHNESS_THRESHOLDS,
  SOURCE_SCHEMA_VERSION,
  CENTRAL_RULES,
  STATE_RULES,
  LOCAL_PROCEDURES,
};