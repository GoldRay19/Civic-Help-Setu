/**
 * Default PII protection, editorial review queue state machine (conflicts, stale
 * records, unavailable sources), isolated community notes, retention schedule,
 * and provenance-separated formula-safe exports (#5598).
 */

import {
  SAFE_CASE_ALIAS_REGEX,
  findForbiddenClaimPhrases,
  isValidHttpsUrl,
} from './models.js';

export const ALLOWED_EDITORIAL_TRANSITIONS = Object.freeze({
  pending_review: Object.freeze([
    'under_review',
    'open_conflict',
    'stale_reverification_needed',
    'unavailable_source_flagged',
    'held_sensitive',
    'resolved_verified',
    'referred_to_authority',
    'withdrawn',
  ]),
  open_conflict: Object.freeze([
    'under_review',
    'referred_to_authority',
    'resolved_verified',
    'held_sensitive',
    'withdrawn',
  ]),
  stale_reverification_needed: Object.freeze([
    'under_review',
    'resolved_verified',
    'unavailable_source_flagged',
    'referred_to_authority',
    'withdrawn',
  ]),
  unavailable_source_flagged: Object.freeze([
    'under_review',
    'stale_reverification_needed',
    'resolved_verified',
    'referred_to_authority',
    'withdrawn',
  ]),
  held_sensitive: Object.freeze([
    'pending_review',
    'under_review',
    'resolved_verified',
    'withdrawn',
  ]),
  under_review: Object.freeze([
    'open_conflict',
    'stale_reverification_needed',
    'unavailable_source_flagged',
    'held_sensitive',
    'resolved_verified',
    'referred_to_authority',
    'withdrawn',
  ]),
  resolved_verified: Object.freeze([
    'open_conflict',
    'stale_reverification_needed',
    'unavailable_source_flagged',
    'held_sensitive',
    'withdrawn',
  ]),
  referred_to_authority: Object.freeze([
    'under_review',
    'resolved_verified',
    'open_conflict',
    'withdrawn',
  ]),
  withdrawn: Object.freeze([]),
});

export const RETENTION_POLICY = Object.freeze([
  Object.freeze({
    category: 'Official department charters, transfer circulars & SHA-256 digests',
    retentionPeriod: 'Effective period + 7 years (immutable versionHistory[])',
    rationale: 'Preserve multi-year auditability when inter-department handoff rules change.',
    storageLocation: 'Static versioned reference dataset (read-only client view)',
  }),
  Object.freeze({
    category: 'User-maintained grievance reference handoffs & carryover checklist',
    retentionPeriod: 'Stored locally until cleared by user (90-day review recommended)',
    rationale: 'Data minimisation: user notes never leave the browser and never touch government systems.',
    storageLocation: 'Browser localStorage (civicbridge_grievance_transfer_graph_v1)',
  }),
  Object.freeze({
    category: 'Community notes & local editorial review flags',
    retentionPeriod: 'Stored locally until cleared; strictly isolated from official layer',
    rationale: 'Prevent unverified user submissions from overwriting cited department charters.',
    storageLocation: 'Browser localStorage (provenance: community, verifiedOfficial: false)',
  }),
  Object.freeze({
    category: 'Personal & sensitive identifiers (Aadhaar, PAN, phone, email, bank/UPI, voter/passport ID)',
    retentionPeriod: 'Not retained — redacted automatically on intake',
    rationale: 'Protect complainant privacy by default; continuity tracking uses masked reference aliases only.',
    storageLocation: 'Never persisted',
  }),
]);

export const SECURITY_CONTROLS = Object.freeze([
  'Zero access to government case systems: no automatic filings, API syncs, or official endorsements.',
  'Default PII scrubber masks Aadhaar, PAN, phone, email, UPI, IFSC, bank numbers, and ID patterns on intake.',
  'React escaped text rendering only (zero dangerouslySetInnerHTML, innerHTML, eval, or document.write).',
  'HTTPS validation on every department portal and charter URL.',
  'CSV exports escape leading spreadsheet formula characters (=, +, -, @, tab, CR).',
  'JSON exports separate officialRecords, derivedAnalysis, userMaintainedHandoffs, and communitySubmissions.',
]);

const PII_PATTERNS = [
  {
    key: 'bank_account',
    label: 'Bank Account',
    regex: /\b(?:a\/c|acct|account)[\s:#-]*(?:no\.?[\s:#-]*)?\d{9,18}\b/gi,
    replacement: '[REDACTED-ACCOUNT]',
  },
  {
    key: 'citizen_doc_id',
    label: 'Personal ID',
    regex: /\b(?:EPIC|VOTER|RATION|PASSPORT|DL)[\s:#-]*[A-Z0-9-]{6,16}\b/gi,
    replacement: '[REDACTED-ID]',
  },
  {
    key: 'aadhaar',
    label: 'Aadhaar',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED-AADHAAR]',
  },
  {
    key: 'pan',
    label: 'PAN',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED-PAN]',
  },
  {
    key: 'email',
    label: 'Email',
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    key: 'phone',
    label: 'Phone',
    regex: /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    key: 'ifsc',
    label: 'IFSC',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED-IFSC]',
  },
  {
    key: 'upi',
    label: 'UPI ID',
    regex: /\b[a-zA-Z0-9._-]{2,}@(?:upi|ybl|oksbi|okhdfcbank|okicici|paytm|ibl)\b/gi,
    replacement: '[REDACTED-UPI]',
  },
];

/**
 * Redact personal and sensitive identifiers by default before storage or rendering.
 */
export function redactSensitiveText(rawText) {
  if (typeof rawText !== 'string') {
    return { sanitized: '', redactions: [], hadSensitiveData: false };
  }
  let sanitized = rawText;
  const redactions = [];

  for (const rule of PII_PATTERNS) {
    const matches = sanitized.match(rule.regex);
    if (matches && matches.length > 0) {
      redactions.push({ type: rule.key, label: rule.label, count: matches.length });
      sanitized = sanitized.replace(rule.regex, rule.replacement);
    }
  }

  return {
    sanitized,
    redactions,
    hadSensitiveData: redactions.length > 0,
  };
}

/**
 * Validate and sanitize a user-maintained grievance reference alias so raw
 * phone numbers, emails, or personal IDs cannot be stored as case references.
 */
export function sanitizeCaseAlias(rawAlias) {
  const trimmed = typeof rawAlias === 'string' ? rawAlias.trim() : '';
  if (!trimmed) {
    return { ok: false, error: 'Enter a masked grievance reference alias (e.g. GRV-REF-MH-104).' };
  }
  const { hadSensitiveData } = redactSensitiveText(trimmed);
  if (hadSensitiveData) {
    return {
      ok: false,
      error: 'Reference alias cannot contain phone numbers, emails, Aadhaar, PAN, or account numbers. Use a masked alias.',
    };
  }
  if (!SAFE_CASE_ALIAS_REGEX.test(trimmed)) {
    return {
      ok: false,
      error: 'Reference alias must be 4-48 alphanumeric, hyphen, underscore, or slash characters.',
    };
  }
  return { ok: true, alias: trimmed };
}

/**
 * Advance an editorial review item while appending an immutable audit entry.
 */
export function transitionEditorialReview(
  review,
  nextStatus,
  { actor = 'local_reviewer', note = '', timestamp = new Date().toISOString() } = {}
) {
  if (!review || typeof review !== 'object') {
    return { ok: false, error: 'Review record is required.' };
  }
  const allowed = ALLOWED_EDITORIAL_TRANSITIONS[review.status] || [];
  if (!allowed.includes(nextStatus)) {
    return {
      ok: false,
      error: `Transition "${review.status}" -> "${nextStatus}" is not permitted.`,
    };
  }

  const { sanitized: cleanNote } = redactSensitiveText(note || '');
  const updated = {
    ...review,
    status: nextStatus,
    updatedAt: timestamp,
    auditTrail: [
      ...(Array.isArray(review.auditTrail) ? review.auditTrail : []),
      {
        at: timestamp,
        from: review.status,
        to: nextStatus,
        actor,
        note: cleanNote || `Moved review status to ${nextStatus}.`,
      },
    ],
  };

  return { ok: true, review: updated };
}

/**
 * Create a strictly isolated community submission (verifiedOfficial: false).
 * Scrubs sensitive data and routes sensitive notes to held_sensitive.
 */
export function createCommunityNote({
  caseId,
  category = 'counter_practice',
  note,
  timestamp = new Date().toISOString(),
}) {
  const trimmed = typeof note === 'string' ? note.trim() : '';
  if (trimmed.length < 10) {
    return { ok: false, error: 'Community note must be at least 10 characters.' };
  }
  if (findForbiddenClaimPhrases(trimmed).length > 0) {
    return {
      ok: false,
      error: 'Community notes cannot claim live government access, legal verdicts, or official endorsement.',
    };
  }

  const { sanitized, redactions, hadSensitiveData } = redactSensitiveText(trimmed);
  const observation = {
    id: `comm-local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    caseId: caseId || null,
    submittedAt: timestamp,
    category,
    note: sanitized,
    provenance: 'community',
    verifiedOfficial: false,
    editorialStatus: hadSensitiveData ? 'held_sensitive' : 'pending_review',
    redactionApplied: hadSensitiveData,
    redactionSummary: redactions,
  };

  return { ok: true, observation };
}

/**
 * Queue a conflict, stale-data, or unavailable-source flag for editorial review.
 */
export function createEditorialFlag({
  targetId,
  targetType = 'caseGraphs',
  issueCategory = 'conflicting_records',
  officialSourceUrl = '',
  rationale,
  timestamp = new Date().toISOString(),
}) {
  if (!targetId || !targetId.trim()) {
    return { ok: false, error: 'Select a target record or document ID to flag.' };
  }
  if (officialSourceUrl && !isValidHttpsUrl(officialSourceUrl)) {
    return { ok: false, error: 'Cited official source URL must use HTTPS.' };
  }
  if (issueCategory === 'conflicting_records' && officialSourceUrl && !isValidHttpsUrl(officialSourceUrl)) {
    return { ok: false, error: 'Conflict citations must use a valid HTTPS URL.' };
  }

  const cleanRationale = redactSensitiveText((rationale || '').trim());
  if (cleanRationale.sanitized.length < 10) {
    return { ok: false, error: 'Provide a concise rationale of at least 10 characters.' };
  }
  if (findForbiddenClaimPhrases(cleanRationale.sanitized).length > 0) {
    return {
      ok: false,
      error: 'Rationale cannot claim live government system access or official endorsement.',
    };
  }

  const statusByCategory = {
    conflicting_records: 'open_conflict',
    stale_data: 'stale_reverification_needed',
    unavailable_source: 'unavailable_source_flagged',
  };
  const initialStatus = cleanRationale.hadSensitiveData
    ? 'held_sensitive'
    : statusByCategory[issueCategory] || 'pending_review';

  const review = {
    id: `rev-local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    targetId: targetId.trim(),
    targetType,
    issueCategory,
    status: initialStatus,
    officialSourceUrl: officialSourceUrl ? officialSourceUrl.trim() : null,
    reason: cleanRationale.sanitized,
    redactionApplied: cleanRationale.hadSensitiveData,
    redactionSummary: cleanRationale.redactions,
    createdAt: timestamp,
    updatedAt: timestamp,
    auditTrail: [
      {
        at: timestamp,
        from: null,
        to: initialStatus,
        actor: 'local_contributor',
        note: cleanRationale.hadSensitiveData
          ? 'Sensitive identifier scrubbed automatically; placed in privacy hold.'
          : 'Flag queued locally for editorial review.',
      },
    ],
  };

  return { ok: true, review };
}

/**
 * RFC 4180 + spreadsheet formula-injection-safe CSV cell escaping.
 */
export function escapeCsvCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  const formulaSafe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(formulaSafe)) {
    return `"${formulaSafe.replace(/"/g, '""')}"`;
  }
  return formulaSafe;
}

/**
 * Export continuity graph overview as formula-safe CSV.
 */
export function exportContinuityCsv(analyzedCases) {
  const headers = [
    'Case ID',
    'Masked Reference Alias',
    'Title',
    'Jurisdiction Key',
    'Current Owner Department (Derived)',
    'Data State',
    'Handoff Count',
    'Duplicate Evidence Alerts',
    'Ping-Pong Loop Detected',
    'Blocking Dependencies',
    'Last Verified Date',
    'Primary Source URL',
  ];

  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const item of analyzedCases || []) {
    lines.push(
      [
        item.id,
        item.caseReferenceAlias,
        item.title,
        item.jurisdiction?.jurisdictionKey || '',
        item.currentOwnerLabel,
        item.effectiveDataState,
        item.handoffs.length,
        item.duplicateEvidenceAlerts.length,
        item.hasPingPongLoop ? 'yes' : 'no',
        item.blockingDependenciesCount,
        item.lastVerifiedDate,
        item.primarySourceUrl || '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return lines.join('\n');
}

/**
 * Export structured JSON strictly separating official baselines, derived continuity
 * graph analytics, user-maintained handoffs, and community submissions.
 */
export function exportContinuityJson({
  datasetMeta,
  officialRecords = [],
  derivedAnalysis = [],
  userMaintainedHandoffs = [],
  communitySubmissions = [],
  editorialReviews = [],
}) {
  return JSON.stringify(
    {
      schemaVersion: datasetMeta?.schemaVersion || '1.0.0',
      exportedAt: new Date().toISOString(),
      scopeDisclaimer:
        'User-maintained grievance continuity record. Does not access government case systems, issue legal determinations, or claim official endorsement.',
      officialRecords,
      derivedAnalysis,
      userMaintainedHandoffs,
      communitySubmissions: (communitySubmissions || []).map((c) => ({
        ...c,
        provenance: 'community',
        verifiedOfficial: false,
      })),
      editorialReviews,
    },
    null,
    2
  );
}

/**
 * Export an ultra-compact plain-text brief suitable for low-bandwidth sharing or printing.
 */
export function exportLowBandwidthBriefText(analyzedCase) {
  if (!analyzedCase) return '';
  const lines = [
    'GRIEVANCE TRANSFER & OWNERSHIP CONTINUITY BRIEF (USER-MAINTAINED)',
    '=================================================================',
    'Scope Notice: Informational continuity record only. Not connected to government case systems.',
    '',
    `Case Alias: ${analyzedCase.caseReferenceAlias}`,
    `Title: ${analyzedCase.title}`,
    `Jurisdiction: ${analyzedCase.jurisdiction?.name || 'Unknown'} (${analyzedCase.jurisdiction?.jurisdictionKey || ''})`,
    `Data State: ${analyzedCase.effectiveDataState} | Last Verified: ${analyzedCase.lastVerifiedDate}`,
    `Current Derived Owner: ${analyzedCase.currentOwnerLabel}`,
    `Ping-Pong Loop: ${analyzedCase.hasPingPongLoop ? 'YES — check escalation guidance' : 'No'}`,
    '',
    'TRANSFER CHRONOLOGY (TIMESTAMPED & USER-CONFIRMED)',
    '--------------------------------------------------',
  ];

  for (const hop of analyzedCase.handoffs) {
    lines.push(
      `#${hop.sequence} [${hop.transferredAt}] ${hop.fromDepartmentName} -> ${hop.toDepartmentName} | Confirmed: ${hop.confirmedByUser ? `Yes (${hop.confirmedAt})` : 'No'} | Boundary: ${hop.boundary.status}`
    );
    lines.push(`   Reason: ${hop.transferReason}`);
    lines.push(
      `   Source: ${hop.sourceDocument?.referenceCode || 'User-maintained'} (${hop.sourceDocument?.sourceUrl || 'N/A'}) | Verified: ${hop.lastVerifiedDate}`
    );
  }

  lines.push('');
  lines.push('DUPLICATE EVIDENCE REQUEST ALERTS');
  lines.push('---------------------------------');
  if (analyzedCase.duplicateEvidenceAlerts.length === 0) {
    lines.push('- None detected across recorded hops.');
  } else {
    for (const dup of analyzedCase.duplicateEvidenceAlerts) {
      lines.push(
        `- ${dup.evidenceLabel}: first provided at Hop #${dup.originallyRequestedAtHop} (${dup.originallyProvidedToDepartment}), requested again at Hop #${dup.reRequestedAtHop} (${dup.reRequestedByDepartment}).`
      );
    }
  }

  lines.push('');
  lines.push('RESPONSE DEPENDENCIES & ESCALATION');
  lines.push('----------------------------------');
  for (const dep of analyzedCase.dependencies) {
    lines.push(
      `- [${dep.status}] ${dep.title} (Owner: ${dep.ownerDepartmentName} | Verified: ${dep.lastVerifiedDate})`
    );
  }
  for (const esc of analyzedCase.escalationGuidance) {
    lines.push(
      `- Escalation Step ${esc.step}: ${esc.targetOffice} — ${esc.action} (Verified: ${esc.lastVerifiedDate})`
    );
  }

  return lines.join('\n');
}
