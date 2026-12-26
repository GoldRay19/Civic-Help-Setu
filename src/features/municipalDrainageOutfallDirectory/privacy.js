/**
 * @file privacy.js
 * @description Privacy screening, sensitive critical-infrastructure redaction, editorial review
 * workflow (contradictions & sensitive disclosures), and safe accessible exports (JSON, CSV
 * with CWE-1236 neutralization, and plain-text report) for #5629.
 */

import {
  DATA_LAYERS,
  DATA_LAYER_LABELS,
  FORBIDDEN_SENSITIVE_KEYS,
  OUT_OF_SCOPE_NOTICE,
  getResponsibilityClassification,
} from './schemas.js';

export const REVIEW_STATUSES = Object.freeze([
  'pending_review',
  'under_review',
  'flagged_sensitive',
  'needs_evidence',
  'verified_for_draft',
  'rejected',
  'redacted_and_closed',
]);

export const REVIEW_TRANSITIONS = Object.freeze({
  pending_review: ['under_review', 'flagged_sensitive', 'needs_evidence', 'rejected'],
  flagged_sensitive: ['under_review', 'redacted_and_closed', 'rejected'],
  under_review: ['verified_for_draft', 'needs_evidence', 'flagged_sensitive', 'rejected', 'redacted_and_closed'],
  needs_evidence: ['under_review', 'rejected', 'redacted_and_closed'],
  verified_for_draft: ['redacted_and_closed'],
  rejected: [],
  redacted_and_closed: [],
});

export const SUBMISSION_TYPES = Object.freeze([
  'responsibility_correction',
  'contradiction_report',
  'maintenance_plan_update',
  'broken_link_report',
  'sensitive_disclosure_flag',
]);

const SENSITIVE_PATTERNS = Object.freeze([
  { label: 'SCADA/telemetry reference', regex: /\b(scada|telemetry|plc|rtu|modbus)\b[^\n.;]{0,60}/gi },
  { label: 'gate/valve override code', regex: /\b(override|bypass|gate|valve|lock|padlock)\s*(code|pin|key|password)\s*[:=#-]?\s*[a-z0-9_-]+/gi },
  { label: 'exact GPS coordinates', regex: /-?\d{1,2}\.\d{4,}\s*,\s*-?\d{1,3}\.\d{4,}/g },
  { label: 'email address', regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g },
  { label: 'phone number', regex: /(?:\+91[-\s]?)?[6-9]\d{4}[-\s]?\d{5}\b/g },
  { label: 'Aadhaar-like identifier', regex: /\b\d{4}\s?\d{4}\s?\d{4}\b/g },
  { label: 'PAN-like identifier', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g },
  { label: 'restricted blueprint link', regex: /https?:\/\/\S*(blueprint|schematic|restricted|internal-cad)\S*/gi },
]);

/**
 * Screens and redacts sensitive critical-infrastructure or personal-data patterns
 * from free-text submissions before storage or editorial review display.
 */
export function screenAndRedactText(rawText = '') {
  const input = String(rawText || '');
  let redacted = input;
  const findings = [];

  for (const rule of SENSITIVE_PATTERNS) {
    const matches = redacted.match(rule.regex);
    if (matches && matches.length > 0) {
      findings.push({ category: rule.label, count: matches.length });
      redacted = redacted.replace(rule.regex, `[REDACTED: ${rule.label}]`);
    }
  }

  return {
    sanitizedText: redacted.trim(),
    flaggedSensitive: findings.length > 0,
    findings,
  };
}

/**
 * Creates a sanitized community-submitted draft queued for editorial review.
 * Never modifies official records directly.
 */
export function createCommunitySubmission({
  id,
  submissionType = 'responsibility_correction',
  targetEntityType = 'asset',
  targetEntityId = '',
  summary = '',
  details = '',
  proposedSourceUrl = '',
  submittedAt = '2026-12-26T00:00:00Z',
} = {}) {
  const screenedSummary = screenAndRedactText(summary);
  const screenedDetails = screenAndRedactText(details);
  const findings = [...screenedSummary.findings, ...screenedDetails.findings];
  const flaggedSensitive =
    screenedSummary.flaggedSensitive ||
    screenedDetails.flaggedSensitive ||
    submissionType === 'sensitive_disclosure_flag';

  const normalizedType = SUBMISSION_TYPES.includes(submissionType)
    ? submissionType
    : 'responsibility_correction';

  return {
    id: String(id || `sub-${Date.now()}`).trim(),
    dataLayer: DATA_LAYERS.COMMUNITY,
    isOfficialFinding: false,
    verifiedFinding: false,
    submissionType: normalizedType,
    targetEntityType: String(targetEntityType || 'asset').trim(),
    targetEntityId: String(targetEntityId || '').trim(),
    summary: screenedSummary.sanitizedText,
    details: screenedDetails.sanitizedText,
    proposedSourceUrl: String(proposedSourceUrl || '').trim() || null,
    submittedAt,
    status: flaggedSensitive ? 'flagged_sensitive' : 'pending_review',
    sensitivityFindings: findings,
    editorialNotes: [],
    auditTrail: [
      {
        timestamp: submittedAt,
        actorRole: 'system_screener',
        action: flaggedSensitive ? 'auto_flagged_sensitive' : 'queued_for_review',
        rationale: flaggedSensitive
          ? `Redacted ${findings.length} potential sensitive disclosure pattern(s).`
          : 'No sensitive infrastructure or personal-data patterns detected.',
      },
    ],
  };
}

/**
 * Applies a validated editorial state transition to a community submission,
 * appending an immutable audit entry.
 */
export function transitionSubmissionStatus(
  submission,
  nextStatus,
  { actorRole = 'editorial_reviewer', rationale = '', timestamp = '2026-12-26T00:00:00Z' } = {},
) {
  if (!submission || typeof submission !== 'object') {
    return { ok: false, error: 'Submission object is required.', submission };
  }
  if (!REVIEW_STATUSES.includes(nextStatus)) {
    return { ok: false, error: `Invalid review status: ${nextStatus}.`, submission };
  }
  const allowed = REVIEW_TRANSITIONS[submission.status] || [];
  if (!allowed.includes(nextStatus)) {
    return {
      ok: false,
      error: `Cannot transition submission from "${submission.status}" to "${nextStatus}".`,
      submission,
    };
  }
  const screenedRationale = screenAndRedactText(rationale);
  if (!screenedRationale.sanitizedText) {
    return { ok: false, error: 'Editorial rationale is required for status transitions.', submission };
  }

  const updated = {
    ...submission,
    status: nextStatus,
    verifiedFinding: nextStatus === 'verified_for_draft',
    editorialNotes: [
      ...(submission.editorialNotes || []),
      {
        timestamp,
        actorRole,
        status: nextStatus,
        note: screenedRationale.sanitizedText,
      },
    ],
    auditTrail: [
      ...(submission.auditTrail || []),
      {
        timestamp,
        actorRole,
        action: `transition_to_${nextStatus}`,
        rationale: screenedRationale.sanitizedText,
      },
    ],
  };

  return { ok: true, error: null, submission: updated };
}

/**
 * Recursively strips forbidden sensitive infrastructure, PII, and out-of-scope keys.
 */
export function stripForbiddenKeys(value) {
  if (Array.isArray(value)) {
    return value.map(stripForbiddenKeys);
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const [key, val] of Object.entries(value)) {
      if (FORBIDDEN_SENSITIVE_KEYS.includes(key)) continue;
      out[key] = stripForbiddenKeys(val);
    }
    return out;
  }
  return value;
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) before CSV quoting.
 */
export function sanitizeCsvCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  const formulaRisk = /^[=+\-@\t\r]/.test(str);
  const safe = formulaRisk ? `'${str}` : str;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildSafeJsonExport({
  records = [],
  includeCommunity = false,
  communitySubmissions = [],
  exportedAt = '2026-12-26T00:00:00Z',
} = {}) {
  const payload = {
    schemaVersion: '1.0.0',
    directory: 'Public Municipal Drainage Project Outfall and Maintenance Responsibility Directory',
    issueRef: '#5629',
    exportedAt,
    notice: OUT_OF_SCOPE_NOTICE,
    includedCommunitySubmissions: Boolean(includeCommunity),
    records: stripForbiddenKeys(records),
    communitySubmissions: includeCommunity
      ? stripForbiddenKeys(
          communitySubmissions.filter((item) => item.status !== 'flagged_sensitive'),
        )
      : [],
  };
  return JSON.stringify(payload, null, 2);
}

export function buildSafeCsvExport(rows = []) {
  const headers = [
    'Asset Code',
    'Asset Name',
    'Data Layer',
    'Responsibility Classification',
    'Managing Authority',
    'Handoff Agencies',
    'Wards Crossed',
    'Catchment',
    'Maintenance Status',
    'Maintenance Window',
    'Source Health',
    'Conflict Flag',
    'Complaint Channel',
    'Source Name',
    'Source URL',
    'Document Version',
    'Last Verified Date',
    'Checksum (SHA-256 prefix)',
  ];

  const lines = [headers.map(sanitizeCsvCell).join(',')];
  for (const row of rows) {
    const classification = getResponsibilityClassification(row.asset);
    const values = [
      row.asset?.code || '',
      row.asset?.name || '',
      DATA_LAYER_LABELS[row.asset?.dataLayer] || row.asset?.dataLayer || '',
      classification.label,
      row.managingAuthorityName || (classification.isOfficial ? '' : 'Not officially confirmed'),
      (row.handoffAuthorityNames || []).join('; '),
      (row.asset?.wardsCrossed || []).join('; '),
      row.location?.catchmentName || '',
      row.asset?.maintenanceStatus || '',
      row.asset?.maintenanceScheduleWindow || '',
      row.health?.status || '',
      row.conflicts?.length ? `YES (${row.conflicts.length})` : 'NO',
      row.asset?.complaintChannel?.channelName || 'Missing',
      row.asset?.provenance?.sourceName || '',
      row.asset?.provenance?.sourceUrl || '',
      row.asset?.provenance?.documentVersion || '',
      row.asset?.provenance?.lastVerifiedAt || '',
      row.asset?.provenance?.checksumSha256
        ? row.asset.provenance.checksumSha256.slice(0, 12)
        : 'missing',
    ];
    lines.push(values.map(sanitizeCsvCell).join(','));
  }

  return lines.join('\n');
}

export function buildAccessibleTextExport(rows = [], exportedAt = '2026-12-26T00:00:00Z') {
  const lines = [
    'Public Municipal Drainage Project Outfall and Maintenance Responsibility Directory (#5629)',
    `Exported at: ${exportedAt}`,
    OUT_OF_SCOPE_NOTICE,
    '',
    `Total assets in view: ${rows.length}`,
    '',
  ];

  rows.forEach((row, index) => {
    const classification = getResponsibilityClassification(row.asset);
    lines.push(`${index + 1}. ${row.asset?.name} (${row.asset?.code})`);
    lines.push(`   Data layer: ${DATA_LAYER_LABELS[row.asset?.dataLayer] || row.asset?.dataLayer}`);
    lines.push(`   Jurisdiction basis: ${classification.label}`);
    lines.push(
      `   Managing authority: ${
        classification.isOfficial
          ? row.managingAuthorityName
          : row.candidateAuthorityNames?.length
            ? `Unconfirmed (candidates: ${row.candidateAuthorityNames.join(', ')})`
            : 'Unassigned / Missing official record'
      }`,
    );
    if (row.handoffAuthorityNames?.length) {
      lines.push(`   Handoff / co-jurisdiction agencies: ${row.handoffAuthorityNames.join(', ')}`);
    }
    lines.push(`   Wards crossed: ${(row.asset?.wardsCrossed || []).join(', ') || 'Not specified'}`);
    lines.push(`   Maintenance status: ${row.asset?.maintenanceStatus} (${row.asset?.maintenanceScheduleWindow || 'No window published'})`);
    lines.push(`   Source health: ${row.health?.status} — ${row.health?.reason}`);
    if (row.conflicts?.length) {
      lines.push(`   Active contradictions: ${row.conflicts.map((c) => c.title).join(' | ')}`);
    }
    lines.push(`   Complaint channel: ${row.asset?.complaintChannel?.channelName || 'Missing'} (${row.asset?.complaintChannel?.portalUrl || 'No portal URL'})`);
    lines.push(
      `   Provenance: ${row.asset?.provenance?.sourceName} | v${row.asset?.provenance?.documentVersion} | Verified: ${row.asset?.provenance?.lastVerifiedAt || 'Missing'} | URL: ${row.asset?.provenance?.sourceUrl || 'Missing'}`,
    );
    lines.push('');
  });

  return lines.join('\n');
}
