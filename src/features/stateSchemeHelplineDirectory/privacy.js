/**
 * @file privacy.js
 * @description Role-based editorial access boundaries, PII/credential redaction,
 * unverified crowd-sourced promotion guards, audit trail helpers, and safe
 * CSV/JSON/Markdown exporters for the Public State Government Scheme Helpline Quality
 * and Contact Change History Directory (#5642).
 *
 * Security note:
 * The role selector exposed in the browser preview illustrates permission boundaries.
 * Production deployments MUST enforce all editorial permissions server-side using
 * verified identity claims.
 */

import {
  FORBIDDEN_OUT_OF_SCOPE_KEYS,
  FORBIDDEN_PII_AND_SECRET_KEYS,
  findForbiddenPiiKeys,
  isOfficialHttpsUrl,
  isValidIsoDate,
} from './schemas.js';

export const ROLES = Object.freeze([
  'public_viewer',
  'contributor',
  'reviewer',
  'editor',
  'maintainer',
]);

export const ROLE_LABELS = Object.freeze({
  public_viewer: 'Public Viewer',
  contributor: 'Contributor',
  reviewer: 'Editorial Reviewer',
  editor: 'Directory Editor',
  maintainer: 'Schema Maintainer',
});

export const EDITORIAL_STATUSES = Object.freeze([
  'pending_triage',
  'under_review',
  'needs_evidence',
  'verified_for_draft',
  'promoted_with_official_doc',
  'rejected',
]);

export const ROLE_PERMISSIONS = Object.freeze({
  public_viewer: Object.freeze([
    'read_public',
    'compare_versions',
    'export_official_references',
    'submit_correction',
  ]),
  contributor: Object.freeze([
    'read_public',
    'compare_versions',
    'export_official_references',
    'submit_correction',
    'view_correction_queue',
  ]),
  reviewer: Object.freeze([
    'read_public',
    'compare_versions',
    'export_official_references',
    'submit_correction',
    'view_correction_queue',
    'triage_submission',
    'verify_for_draft',
    'reject_submission',
    'view_audit_trail',
  ]),
  editor: Object.freeze([
    'read_public',
    'compare_versions',
    'export_official_references',
    'export_unverified_queue',
    'submit_correction',
    'view_correction_queue',
    'triage_submission',
    'verify_for_draft',
    'reject_submission',
    'view_audit_trail',
    'run_ingestion_batch',
    'promote_official_update',
    'supersede_version',
  ]),
  maintainer: Object.freeze([
    'read_public',
    'compare_versions',
    'export_official_references',
    'export_unverified_queue',
    'submit_correction',
    'view_correction_queue',
    'triage_submission',
    'verify_for_draft',
    'reject_submission',
    'view_audit_trail',
    'run_ingestion_batch',
    'promote_official_update',
    'supersede_version',
    'archive_record',
  ]),
});

/**
 * Normalizes any role input, failing closed to `public_viewer` for unknown roles.
 * @param {unknown} role
 * @returns {'public_viewer'|'contributor'|'reviewer'|'editor'|'maintainer'}
 */
export function resolveSafeRole(role) {
  return ROLES.includes(role) ? role : 'public_viewer';
}

/**
 * Checks whether a role may perform a named action.
 * @param {unknown} role
 * @param {string} action
 * @returns {boolean}
 */
export function canPerformAction(role, action) {
  const safeRole = resolveSafeRole(role);
  return ROLE_PERMISSIONS[safeRole].includes(action);
}

const REDACTION_RULES = [
  {
    type: 'credential',
    pattern: /\b(otp|password|passcode|token|secret|api[_\s-]?key)\s*[:=#]?\s*[A-Za-z0-9\-._/+]{4,}/gi,
    replacement: '[REDACTED-CREDENTIAL]',
  },
  {
    type: 'email',
    pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    type: 'aadhaar_like',
    pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED-ID]',
  },
  {
    type: 'pan_like',
    pattern: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
    replacement: '[REDACTED-PAN]',
  },
  {
    type: 'personal_mobile',
    pattern: /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[UNVERIFIED-PHONE-REDACTED]',
  },
  {
    type: 'honorific_name',
    pattern: /\b(?:Mr|Mrs|Ms|Dr|Shri|Smt)\.?\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}\b/g,
    replacement: '[REDACTED-NAME]',
  },
  {
    type: 'long_numeric_id',
    pattern: /\b\d{11,}\b/g,
    replacement: '[REDACTED-NUMBER]',
  },
];

const UNVERIFIED_PHONE_RULE = {
  type: 'unverified_phone',
  pattern: /\b(?:1800|1860|14\d{3}|19\d{2}|0\d{2,4})[\s-]?\d{3,4}(?:[\s-]?\d{3,4})?\b/g,
  replacement: '[UNVERIFIED-NUMBER-REMOVED]',
};

/**
 * Redacts personal data, credentials, honorific-prefixed names, and optionally
 * unverified phone numbers from citizen free-text submissions or review notes.
 * @param {unknown} rawText
 * @param {{ redactUnverifiedPhones?: boolean }} [options]
 * @returns {{ redacted: string, redactionCount: number, detectedTypes: string[] }}
 */
export function redactSensitiveText(rawText, options = {}) {
  if (typeof rawText !== 'string') {
    return { redacted: '', redactionCount: 0, detectedTypes: [] };
  }
  let output = rawText.trim();
  let redactionCount = 0;
  const detected = new Set();

  const rules = options.redactUnverifiedPhones
    ? [...REDACTION_RULES, UNVERIFIED_PHONE_RULE]
    : REDACTION_RULES;

  rules.forEach((rule) => {
    output = output.replace(rule.pattern, () => {
      redactionCount += 1;
      detected.add(rule.type);
      return rule.replacement;
    });
  });

  return {
    redacted: output,
    redactionCount,
    detectedTypes: Array.from(detected),
  };
}

/**
 * Validates and sanitizes a public correction submission.
 * Strictly forces `dataLayer: 'public_submission'`, `isOfficialNumber: false`,
 * and `verifiedFinding: false` so crowd-sourced reports never enter the official layer.
 * @param {Record<string, any>} payload
 * @param {{ nowIso?: string }} [options]
 */
export function createCorrectionSubmission(payload, options = {}) {
  const errors = [];
  if (!payload || typeof payload !== 'object') {
    return { ok: false, errors: ['Submission payload must be an object.'], submission: null };
  }

  const forbiddenHits = findForbiddenPiiKeys(payload);
  if (forbiddenHits.length > 0) {
    return {
      ok: false,
      errors: [`Forbidden personal/upload/credential fields rejected: ${forbiddenHits.join(', ')}.`],
      submission: null,
    };
  }

  const targetServiceId = typeof payload.targetServiceId === 'string' ? payload.targetServiceId.trim() : '';
  const issueType = typeof payload.issueType === 'string' ? payload.issueType.trim() : '';
  const rawSummary = typeof payload.summary === 'string' ? payload.summary.trim() : '';
  const citedOfficialUrl = typeof payload.citedOfficialUrl === 'string' ? payload.citedOfficialUrl.trim() : '';

  if (!targetServiceId) {
    errors.push('Select the scheme helpline record this correction relates to.');
  }

  const allowedIssueTypes = [
    'number_changed',
    'number_withdrawn',
    'conflicting_official_pages',
    'stale_listing',
    'hours_or_language_mismatch',
    'broken_official_link',
  ];
  if (!allowedIssueTypes.includes(issueType)) {
    errors.push('Select a valid correction issue category.');
  }

  if (rawSummary.length < 15) {
    errors.push('Provide at least 15 characters describing the discrepancy (do not include personal data).');
  }

  if (citedOfficialUrl && !isOfficialHttpsUrl(citedOfficialUrl)) {
    errors.push('Cited source URL must be an HTTPS official government domain (.gov.in or .nic.in).');
  }

  if (errors.length > 0) {
    return { ok: false, errors, submission: null };
  }

  const { redacted, redactionCount, detectedTypes } = redactSensitiveText(rawSummary, {
    redactUnverifiedPhones: true,
  });

  const nowIso = options.nowIso || new Date().toISOString();
  const submissionId = `sub-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  const submission = {
    id: submissionId,
    dataLayer: 'public_submission',
    isOfficialNumber: false,
    verifiedFinding: false,
    targetServiceId,
    issueType,
    summary: redacted,
    citedOfficialUrl,
    submittedAt: nowIso,
    redactionCount,
    redactedTypes: detectedTypes,
    status: 'pending_triage',
    reviewerNotes: '',
    auditTrail: [
      {
        at: nowIso,
        actorRole: 'public_viewer',
        action: 'submitted_correction',
        note:
          redactionCount > 0
            ? `Queued (unverified). ${redactionCount} sensitive/unverified pattern(s) auto-redacted.`
            : 'Queued from public correction form (unverified).',
      },
    ],
  };

  return { ok: true, errors: [], submission };
}

/**
 * Applies an editorial review action to a queued correction submission with strict
 * least-privilege role enforcement and official-document provenance gates.
 * @param {{
 *   submission: Record<string, any>,
 *   action: 'mark_under_review'|'needs_evidence'|'verify_for_draft'|'reject'|'promote_with_official_doc',
 *   actorRole: string,
 *   note?: string,
 *   officialDocumentRef?: { documentNumber?: string, sourceUrl?: string, effectiveDate?: string },
 *   nowIso?: string
 * }} params
 */
export function applyEditorialAction({
  submission,
  action,
  actorRole,
  note = '',
  officialDocumentRef = null,
  nowIso = new Date().toISOString(),
}) {
  const safeRole = resolveSafeRole(actorRole);
  if (!submission || typeof submission !== 'object') {
    return { ok: false, error: 'Missing submission record.', submission: null };
  }

  const requiredPermissionByAction = {
    mark_under_review: 'triage_submission',
    needs_evidence: 'triage_submission',
    verify_for_draft: 'verify_for_draft',
    reject: 'reject_submission',
    promote_with_official_doc: 'promote_official_update',
  };

  const requiredPerm = requiredPermissionByAction[action];
  if (!requiredPerm) {
    return { ok: false, error: `Unknown editorial action: ${action}.`, submission: null };
  }

  if (!canPerformAction(safeRole, requiredPerm)) {
    return {
      ok: false,
      error: `Role "${ROLE_LABELS[safeRole]}" is not permitted to perform "${action}" (requires "${requiredPerm}").`,
      submission: null,
    };
  }

  // Hard guard: no unverified crowd-sourced number can EVER be promoted without official provenance.
  if (action === 'promote_with_official_doc') {
    const docNum = officialDocumentRef?.documentNumber?.trim() || '';
    const srcUrl = officialDocumentRef?.sourceUrl?.trim() || '';
    const effDate = officialDocumentRef?.effectiveDate?.trim() || '';
    if (!docNum || !isOfficialHttpsUrl(srcUrl) || !isValidIsoDate(effDate)) {
      return {
        ok: false,
        error:
          'Promotion blocked: attaching an official government document number, HTTPS .gov.in/.nic.in URL, and valid ISO effectiveDate is mandatory. Crowd-sourced numbers are never promoted directly.',
        submission: null,
      };
    }
  }

  const sanitizedNote = redactSensitiveText(note, { redactUnverifiedPhones: false }).redacted;
  const statusMap = {
    mark_under_review: 'under_review',
    needs_evidence: 'needs_evidence',
    verify_for_draft: 'verified_for_draft',
    reject: 'rejected',
    promote_with_official_doc: 'promoted_with_official_doc',
  };

  const updated = {
    ...submission,
    // Keep public submission itself strictly non-official even after review.
    dataLayer: 'public_submission',
    isOfficialNumber: false,
    verifiedFinding: action === 'verify_for_draft' || action === 'promote_with_official_doc',
    status: statusMap[action],
    reviewerNotes: sanitizedNote || submission.reviewerNotes,
    attachedOfficialDocumentRef:
      action === 'promote_with_official_doc'
        ? {
            documentNumber: officialDocumentRef.documentNumber.trim(),
            sourceUrl: officialDocumentRef.sourceUrl.trim(),
            effectiveDate: officialDocumentRef.effectiveDate.trim(),
          }
        : submission.attachedOfficialDocumentRef || null,
    auditTrail: [
      ...(Array.isArray(submission.auditTrail) ? submission.auditTrail : []),
      {
        at: nowIso,
        actorRole: safeRole,
        action,
        note: sanitizedNote || `Transitioned to ${statusMap[action]}.`,
      },
    ],
  };

  return { ok: true, error: null, submission: updated };
}

/**
 * Neutralizes CSV formula-injection prefixes and applies RFC 4180 quoting.
 * @param {unknown} value
 * @returns {string}
 */
export function neutralizeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

const EXPORT_FORBIDDEN_KEY_SET = new Set(
  [...FORBIDDEN_PII_AND_SECRET_KEYS, ...FORBIDDEN_OUT_OF_SCOPE_KEYS].map((k) => k.toLowerCase()),
);

/**
 * Recursively strips forbidden PII, credential, and out-of-scope keys prior to export.
 * @param {unknown} input
 * @returns {any}
 */
export function stripForbiddenKeysDeep(input) {
  if (Array.isArray(input)) {
    return input.map(stripForbiddenKeysDeep);
  }
  if (!input || typeof input !== 'object') {
    return input;
  }
  const clean = {};
  Object.entries(input).forEach(([key, val]) => {
    if (EXPORT_FORBIDDEN_KEY_SET.has(key.toLowerCase())) return;
    clean[key] = stripForbiddenKeysDeep(val);
  });
  return clean;
}

/**
 * Exports official helpline references (and optionally unverified submissions when an
 * authorized editor explicitly opts in) as sanitized JSON.
 * @param {Array<Record<string, any>>} enrichedRows
 * @param {Array<Record<string, any>>} correctionQueue
 * @param {{ includePublicSubmissions?: boolean, actorRole?: string, exportedAt?: string }} [options]
 */
export function exportDirectoryAsJson(enrichedRows = [], correctionQueue = [], options = {}) {
  const safeRole = resolveSafeRole(options.actorRole);
  const canIncludeQueue = Boolean(options.includePublicSubmissions) && canPerformAction(safeRole, 'export_unverified_queue');

  const officialRecords = enrichedRows
    .filter((row) => row.dataLayer === 'official' && row.isVerifiedOfficial)
    .map((row) => ({
      id: row.id,
      dataLayer: 'official',
      isOfficialNumber: true,
      schemeName: row.schemeName,
      serviceCode: row.serviceCode,
      category: row.category,
      state: row.location?.stateName || '',
      authority: row.authority?.name || '',
      helplineNumber: row.helplineNumber,
      tollFree: Boolean(row.tollFree),
      operatingHours: row.operatingHours,
      languages: row.languages,
      contactStatus: row.contactStatus,
      sourceHealth: row.sourceHealth?.state || 'missing_provenance',
      effectiveFrom: row.effectiveFrom,
      effectiveTo: row.effectiveTo || null,
      replacedByServiceId: row.replacedByServiceId || null,
      replacesServiceId: row.replacesServiceId || null,
      provenance: row.provenance,
      traceabilityStatements: row.traceabilityStatements,
    }));

  const payload = {
    schemaVersion: '1.0.0',
    exportedAt: options.exportedAt || new Date().toISOString(),
    disclaimer:
      'Official source references only by default. Not an official accreditation, compliance certification, or legal decision.',
    officialHelplineCount: officialRecords.length,
    officialHelplines: stripForbiddenKeysDeep(officialRecords),
    unverifiedSubmissionsIncluded: canIncludeQueue,
    ...(canIncludeQueue
      ? {
          unverifiedPublicSubmissions: stripForbiddenKeysDeep(
            correctionQueue.filter((s) => s.dataLayer === 'public_submission'),
          ),
        }
      : {}),
  };

  return JSON.stringify(payload, null, 2);
}

/**
 * Exports verified official helpline rows as formula-safe CSV.
 * @param {Array<Record<string, any>>} enrichedRows
 * @returns {string}
 */
export function exportDirectoryAsCsv(enrichedRows = []) {
  const headers = [
    'id',
    'data_layer',
    'scheme_name',
    'service_code',
    'state',
    'authority',
    'helpline_number',
    'toll_free',
    'operating_hours',
    'contact_status',
    'source_health',
    'effective_from',
    'effective_to',
    'document_version',
    'published_at',
    'retrieved_at',
    'reviewed_at',
    'official_source_url',
  ];

  const rows = enrichedRows
    .filter((row) => row.dataLayer === 'official' && row.isVerifiedOfficial)
    .map((row) =>
      [
        row.id,
        'official',
        row.schemeName,
        row.serviceCode,
        row.location?.stateName || '',
        row.authority?.name || '',
        row.helplineNumber,
        row.tollFree ? 'Yes' : 'No',
        row.operatingHours,
        row.contactStatus,
        row.sourceHealth?.state || '',
        row.effectiveFrom,
        row.effectiveTo || '',
        row.provenance?.documentVersion || '',
        row.provenance?.publishedAt || '',
        row.provenance?.retrievedAt || '',
        row.provenance?.reviewedAt || '',
        row.provenance?.sourceUrl || '',
      ]
        .map(neutralizeCsvCell)
        .join(','),
    );

  return [headers.join(','), ...rows].join('\n');
}

/**
 * Exports traceable Markdown citations for verified official helpline listings.
 * @param {Array<Record<string, any>>} enrichedRows
 * @param {string} [exportedAt]
 * @returns {string}
 */
export function exportCitationsAsMarkdown(enrichedRows = [], exportedAt = new Date().toISOString()) {
  const officialRows = enrichedRows.filter((row) => row.dataLayer === 'official' && row.isVerifiedOfficial);
  const lines = [
    '# State Government Scheme Helpline Official References',
    '',
    `Exported: ${exportedAt}`,
    'Data layer: `official` only (unverified public submissions excluded).',
    '',
    '> Notice: No official accreditation, compliance certification, or legal decision is implied. Always confirm live numbers directly on the linked `.gov.in` / `.nic.in` portal.',
    '',
  ];

  officialRows.forEach((row) => {
    lines.push(`## ${row.schemeName} (${row.location?.stateName || row.locationId})`);
    lines.push(`- **Helpline**: \`${row.helplineNumber}\` (${row.tollFree ? 'Toll-free' : 'Standard'})`);
    lines.push(`- **Status**: \`${row.contactStatus}\` | **Source Health**: \`${row.sourceHealth?.state || 'unknown'}\``);
    lines.push(`- **Authority**: ${row.authority?.name || row.authorityId}`);
    lines.push(`- **Effective**: ${row.effectiveFrom}${row.effectiveTo ? ` to ${row.effectiveTo}` : ' (ongoing)'}`);
    lines.push(`- **Source**: [${row.provenance?.sourceName}](${row.provenance?.sourceUrl}) (v${row.provenance?.documentVersion})`);
    lines.push(`- **Published / Retrieved / Reviewed**: ${row.provenance?.publishedAt} / ${row.provenance?.retrievedAt} / ${row.provenance?.reviewedAt}`);
    if (row.replacedByServiceId) {
      lines.push(`- **Replaced By**: \`${row.replacedByServiceId}\``);
    }
    lines.push('');
  });

  return lines.join('\n');
}
