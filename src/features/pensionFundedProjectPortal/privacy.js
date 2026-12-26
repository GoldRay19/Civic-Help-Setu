/**
 * @file privacy.js
 * @description Role-based editorial boundary preview (fail-closed), automatic PII and
 * sensitive-disclosure redaction, guarded correction/editorial workflow transitions,
 * safe JSON & CSV export builders, and retention policy metadata (#5627).
 *
 * NOTE: Client-side role selection is a UX preview only. Production deployments MUST
 * enforce authorization server-side using verified identity claims.
 */

import { FORBIDDEN_PII_KEYS } from './ingestion.js';
import { DATA_LAYERS, NON_MISUSE_DISCLAIMER, OUT_OF_SCOPE_DISCLAIMER } from './schemas.js';

export const ROLES = Object.freeze([
  'public_viewer',
  'contributor',
  'reviewer',
  'editor',
  'maintainer',
]);

const ROLE_RANK = Object.freeze({
  public_viewer: 0,
  contributor: 1,
  reviewer: 2,
  editor: 3,
  maintainer: 4,
});

export function resolveEffectiveRole(role) {
  return Object.prototype.hasOwnProperty.call(ROLE_RANK, role) ? role : 'public_viewer';
}

export function getRolePermissions(role) {
  const effective = resolveEffectiveRole(role);
  const rank = ROLE_RANK[effective];
  return {
    role: effective,
    canReadExplorer: true,
    canExportOfficialAndDerived: true,
    canSubmitCorrection: true,
    canViewCorrectionQueue: rank >= 1,
    canTriageEditorialQueue: rank >= 2,
    canViewAuditLog: rank >= 2,
    canRunIngestionBatch: rank >= 3,
    canSupersedeVersion: rank >= 3,
    canExportUnverifiedCommunity: rank >= 3,
    canArchiveRecords: rank >= 4,
  };
}

export const EDITORIAL_STATUSES = Object.freeze([
  'pending_review',
  'under_review',
  'needs_official_source',
  'verified_for_draft',
  'redacted_and_archived',
  'rejected',
  'resolved_by_corrigendum',
]);

export const EDITORIAL_TRANSITIONS = Object.freeze({
  pending_review: ['under_review', 'redacted_and_archived', 'rejected'],
  under_review: [
    'needs_official_source',
    'verified_for_draft',
    'redacted_and_archived',
    'rejected',
    'resolved_by_corrigendum',
  ],
  needs_official_source: ['under_review', 'verified_for_draft', 'rejected', 'resolved_by_corrigendum'],
  verified_for_draft: ['resolved_by_corrigendum', 'under_review', 'redacted_and_archived'],
  redacted_and_archived: [],
  rejected: [],
  resolved_by_corrigendum: [],
});

export const CORRECTION_CATEGORIES = Object.freeze([
  'amount_discrepancy',
  'missing_document',
  'contradictory_outcome_claim',
  'broken_or_stale_url',
  'jurisdiction_mismatch',
  'sensitive_disclosure_flag',
  'checksum_mismatch',
]);

export function canTransitionEditorialStatus(fromStatus, toStatus) {
  const allowed = EDITORIAL_TRANSITIONS[fromStatus];
  return Array.isArray(allowed) && allowed.includes(toStatus);
}

/**
 * Redacts personal data, identifiers, tokens, and labeled beneficiary/pensioner names
 * from free-text submissions and reviewer notes.
 */
export function redactSensitiveText(input) {
  if (typeof input !== 'string') return { text: '', redactionCount: 0, redactedKinds: [] };
  let text = input;
  let redactionCount = 0;
  const redactedKinds = new Set();

  const rules = [
    { kind: 'bearer_token', regex: /\bBearer\s+[A-Za-z0-9\-._~+/]+=*/gi, replacement: '[REDACTED_TOKEN]' },
    { kind: 'jwt', regex: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, replacement: '[REDACTED_JWT]' },
    { kind: 'email', regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, replacement: '[REDACTED_EMAIL]' },
    { kind: 'aadhaar', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, replacement: '[REDACTED_AADHAAR]' },
    { kind: 'pan', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g, replacement: '[REDACTED_PAN]' },
    { kind: 'ifsc', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g, replacement: '[REDACTED_IFSC]' },
    { kind: 'ppo', regex: /\bPPO[\s:/-]?(?=[A-Z0-9-]*\d)[A-Z0-9-]{6,}\b/gi, replacement: '[REDACTED_PPO]' },
    { kind: 'phone', regex: /(?:\+91[\s-]?)?\b[6-9]\d{9}\b/g, replacement: '[REDACTED_PHONE]' },
    { kind: 'bank_account', regex: /\b(?:a\/c|acct|account)\s*(?:no\.?|number|#)?\s*[:=-]?\s*\d{9,18}\b/gi, replacement: '[REDACTED_ACCOUNT]' },
    {
      kind: 'labeled_name',
      regex: /\b(pensioner|beneficiary|claimant|applicant)\s*(?:name)?\s*[:=-]\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}/gi,
      replacement: '$1: [REDACTED_NAME]',
    },
  ];

  for (const rule of rules) {
    text = text.replace(rule.regex, (...args) => {
      redactionCount += 1;
      redactedKinds.add(rule.kind);
      return rule.replacement.replace('$1', args[1] || '');
    });
  }

  return {
    text,
    redactionCount,
    redactedKinds: Array.from(redactedKinds),
  };
}

export function sanitizeCorrectionSubmission(raw = {}) {
  const summaryRedaction = redactSensitiveText(raw.summary || '');
  const noteRedaction = redactSensitiveText(raw.supportingContext || '');
  const safeUrl =
    typeof raw.officialSourceUrl === 'string' && /^https:\/\//i.test(raw.officialSourceUrl.trim())
      ? raw.officialSourceUrl.trim()
      : null;

  return {
    id: raw.id || `corr-${Date.now().toString(36)}`,
    dataLayer: DATA_LAYERS.COMMUNITY_SUBMITTED,
    programmeId: String(raw.programmeId || '').trim(),
    category: CORRECTION_CATEGORIES.includes(raw.category)
      ? raw.category
      : 'amount_discrepancy',
    summary: summaryRedaction.text.trim(),
    supportingContext: noteRedaction.text.trim(),
    officialSourceUrl: safeUrl,
    status: 'pending_review',
    isOfficialFinding: false,
    verifiedFinding: false,
    sensitiveDisclosureFlag: Boolean(raw.category === 'sensitive_disclosure_flag' || raw.sensitiveDisclosureFlag),
    redactionApplied: summaryRedaction.redactionCount + noteRedaction.redactionCount > 0,
    redactionCount: summaryRedaction.redactionCount + noteRedaction.redactionCount,
    redactedKinds: Array.from(new Set([...summaryRedaction.redactedKinds, ...noteRedaction.redactedKinds])),
    submittedAt: raw.submittedAt || new Date().toISOString(),
    reviewerNote: '',
    reviewedByRole: null,
    reviewedAt: null,
  };
}

export function transitionCorrectionItem(item, nextStatus, reviewerRole, rawNote = '', nowIso = null) {
  const perms = getRolePermissions(reviewerRole);
  if (!perms.canTriageEditorialQueue) {
    return { ok: false, error: `Role "${perms.role}" does not have permission to triage editorial items.` };
  }
  if (!item || !EDITORIAL_STATUSES.includes(nextStatus)) {
    return { ok: false, error: `Invalid target status "${nextStatus}".` };
  }
  if (!canTransitionEditorialStatus(item.status, nextStatus)) {
    return {
      ok: false,
      error: `Transition from "${item.status}" to "${nextStatus}" is not permitted.`,
    };
  }
  const redactedNote = redactSensitiveText(rawNote);
  const ts = nowIso || new Date().toISOString();
  const updated = {
    ...item,
    status: nextStatus,
    reviewerNote: redactedNote.text.trim(),
    reviewedByRole: perms.role,
    reviewedAt: ts,
    redactionApplied: item.redactionApplied || redactedNote.redactionCount > 0,
    redactionCount: (item.redactionCount || 0) + redactedNote.redactionCount,
  };
  const auditEntry = {
    id: `audit-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: ts,
    actorRole: perms.role,
    action: `status_change:${item.status}->${nextStatus}`,
    targetType: 'correction_item',
    targetId: item.id,
    programmeId: item.programmeId,
    redactionTriggered: redactedNote.redactionCount > 0,
  };
  return { ok: true, item: updated, auditEntry };
}

const FORBIDDEN_KEYS_LOWER = new Set(FORBIDDEN_PII_KEYS.map((k) => k.toLowerCase()));

export function stripForbiddenFieldsDeep(value) {
  if (Array.isArray(value)) {
    return value.map(stripForbiddenFieldsDeep);
  }
  if (value !== null && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (FORBIDDEN_KEYS_LOWER.has(k.toLowerCase())) continue;
      out[k] = stripForbiddenFieldsDeep(v);
    }
    return out;
  }
  return value;
}

/**
 * Neutralizes CSV spreadsheet formula injection (=, +, -, @, \t, \r).
 */
export function escapeCsvCell(value) {
  if (value === null || value === undefined) return '';
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildSafeJsonExport(payload = {}, options = {}) {
  const perms = getRolePermissions(options.role);
  const includeCommunity = Boolean(options.includeCommunity && perms.canExportUnverifiedCommunity);
  const cleanDossiers = stripForbiddenFieldsDeep(payload.dossiers || []);
  const cleanCommunity = includeCommunity ? stripForbiddenFieldsDeep(payload.communityItems || []) : [];

  return JSON.stringify(
    {
      schemaVersion: '1.0.0',
      exportedAt: options.exportedAt || new Date().toISOString(),
      disclaimer: OUT_OF_SCOPE_DISCLAIMER,
      nonMisuseNote: NON_MISUSE_DISCLAIMER,
      exportedByRolePreview: perms.role,
      includesUnverifiedCommunityTips: includeCommunity,
      dossiers: cleanDossiers,
      communitySubmissions: cleanCommunity,
    },
    null,
    2,
  );
}

export function buildSafeCsvExport(comparisonRows = []) {
  const headers = [
    'Programme ID',
    'Title',
    'State',
    'District',
    'Fiscal Year',
    'Sanctioning Authority',
    'Implementing Agency',
    'Allocated (INR Lakhs)',
    'Released (INR Lakhs)',
    'Utilized (INR Lakhs)',
    'Unreleased Gap (INR Lakhs)',
    'Unutilized Gap (INR Lakhs)',
    'Gap Interpretation',
    'Completion Claim',
    'Outcome Evidence Status',
    'Source Health',
    'Data Layer',
    'Last Verified Date',
    'Source URL',
    'Checksum Status',
    'Contradiction Count',
  ];

  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of comparisonRows) {
    lines.push(
      [
        row.id,
        row.title,
        row.state,
        row.district,
        row.fiscalYear,
        row.sanctioningAuthority,
        row.implementingAgency,
        row.allocatedAmountLakhs ?? '',
        row.releasedAmountLakhs ?? '',
        row.utilizedAmountLakhs ?? '',
        row.unreleasedGapLakhs ?? '',
        row.unutilizedGapLakhs ?? '',
        'timing_lag_or_pending_verification_not_proof_of_misuse',
        row.completionClaimStatus,
        row.outcomeEvidenceStatus,
        row.healthStatus,
        row.dataLayer,
        row.lastVerifiedAt ?? '',
        row.sourceUrl ?? '',
        row.checksumStatus,
        row.contradictionCount,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }
  return lines.join('\n');
}

export const RETENTION_POLICY_TABLE = Object.freeze([
  {
    dataClass: 'Official archived orders & snapshots',
    layer: 'official',
    retention: 'Permanent (immutable archived history with superseding links and SHA-256 checksums)',
    rationale: 'Preserves public accountability and full historical traceability of revisions.',
  },
  {
    dataClass: 'Derived reconciliation & source-health snapshots',
    layer: 'derived',
    retention: 'Rolling 18 months',
    rationale: 'Recomputable deterministically from linked official records.',
  },
  {
    dataClass: 'Community correction & sensitive-disclosure tips',
    layer: 'community_submitted',
    retention: '180 days if unverified; redacted immediately on intake',
    rationale: 'Prevents indefinite storage of uncorroborated or sensitive public notes.',
  },
  {
    dataClass: 'Editorial review audit logs',
    layer: 'derived',
    retention: '3 years (record IDs and role actions only; zero personal data)',
    rationale: 'Supports governance transparency without storing contributor identities.',
  },
  {
    dataClass: 'Personal beneficiary / pensioner identifiers (PII)',
    layer: 'prohibited',
    retention: 'Zero retention (blocked at ingestion, redacted in free text, stripped before export)',
    rationale: 'Protects pensioner privacy and keeps portal strictly aggregate/project-level.',
  },
]);
