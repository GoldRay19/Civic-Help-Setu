/**
 * Privacy protection, student-identity redaction, role-based editorial review,
 * contradiction & sensitive-disclosure handling, correction workflow, retention
 * documentation, and safe CSV/JSON exports (#5631).
 */

import {
  FORBIDDEN_PII_KEYS,
  FORBIDDEN_VERDICT_KEYS,
  PROVENANCE,
  SCHEMA_VERSION,
  hasUnsupportedVerdictText,
  isSafeHttpsUrl,
  isValidIsoDate,
} from './models.js';

export const ROLES = Object.freeze({
  PUBLIC_VIEWER: 'public_viewer',
  CONTRIBUTOR: 'contributor',
  REVIEWER: 'reviewer',
  EDITOR: 'editor',
  MAINTAINER: 'maintainer',
});

export const ROLE_LABELS = Object.freeze({
  public_viewer: 'Public Viewer',
  contributor: 'Contributor',
  reviewer: 'Editorial Reviewer',
  editor: 'Disclosure Editor',
  maintainer: 'Maintainer',
});

export const ROLE_PERMISSIONS = Object.freeze({
  public_viewer: Object.freeze(['read_public', 'compare_versions', 'export_official', 'submit_correction', 'submit_community_report']),
  contributor: Object.freeze(['read_public', 'compare_versions', 'export_official', 'submit_correction', 'submit_community_report', 'view_review_queue']),
  reviewer: Object.freeze(['read_public', 'compare_versions', 'export_official', 'submit_correction', 'submit_community_report', 'view_review_queue', 'triage_review', 'view_audit_log']),
  editor: Object.freeze(['read_public', 'compare_versions', 'export_official', 'submit_correction', 'submit_community_report', 'view_review_queue', 'triage_review', 'view_audit_log', 'run_ingestion', 'export_with_community']),
  maintainer: Object.freeze(['read_public', 'compare_versions', 'export_official', 'submit_correction', 'submit_community_report', 'view_review_queue', 'triage_review', 'view_audit_log', 'run_ingestion', 'export_with_community', 'archive_record']),
});

export function canPerformAction(role, action) {
  const effectiveRole = ROLE_PERMISSIONS[role] ? role : ROLES.PUBLIC_VIEWER;
  return ROLE_PERMISSIONS[effectiveRole].includes(action);
}

export const EDITORIAL_STATUS = Object.freeze({
  PENDING_REVIEW: 'pending_review',
  CONTRADICTION_FLAGGED: 'contradiction_flagged',
  HELD_SENSITIVE: 'held_sensitive',
  APPROVED_PUBLIC: 'approved_public',
  NEEDS_EVIDENCE: 'needs_evidence',
  CORRECTION_ACCEPTED: 'correction_accepted',
  CORRECTION_REJECTED: 'correction_rejected',
  WITHDRAWN: 'withdrawn',
});

export const EDITORIAL_STATUS_LABELS = Object.freeze({
  pending_review: 'Pending Editorial Review',
  contradiction_flagged: 'Contradiction Flagged',
  held_sensitive: 'Held (Sensitive Disclosure)',
  approved_public: 'Approved for Public Display',
  needs_evidence: 'Needs Verifiable Public Source',
  correction_accepted: 'Correction Accepted for Update',
  correction_rejected: 'Correction Rejected',
  withdrawn: 'Withdrawn',
});

export const ALLOWED_EDITORIAL_TRANSITIONS = Object.freeze({
  pending_review: ['contradiction_flagged', 'held_sensitive', 'needs_evidence', 'approved_public', 'withdrawn'],
  contradiction_flagged: ['held_sensitive', 'needs_evidence', 'approved_public', 'correction_accepted', 'correction_rejected', 'withdrawn'],
  held_sensitive: ['approved_public', 'needs_evidence', 'correction_rejected', 'withdrawn'],
  needs_evidence: ['pending_review', 'approved_public', 'correction_rejected', 'withdrawn'],
  approved_public: ['contradiction_flagged', 'held_sensitive', 'correction_accepted', 'withdrawn'],
  correction_accepted: ['approved_public', 'contradiction_flagged', 'withdrawn'],
  correction_rejected: ['pending_review', 'withdrawn'],
  withdrawn: [],
});

export const RETENTION_POLICY = Object.freeze({
  storageKey: 'civic_help_setu_hostel_mess_explorer_v1',
  storageScope: 'Browser localStorage only (with in-memory fallback). No remote transmission or government filing.',
  securityControls: [
    'Client-side redaction scrubs student names, roll/room numbers, Aadhaar, PAN, phone, email, IFSC, and long numeric IDs before storing community drafts.',
    'All official source links must use HTTPS on recognized .gov.in, .nic.in, .ac.in, or .edu.in domains.',
    'CSV exports neutralize spreadsheet formula-injection prefixes (=, +, -, @, tab, CR).',
    'JSON exports exclude unverified community submissions by default and recursively strip forbidden PII and certification keys.',
    'Zero dangerouslySetInnerHTML, innerHTML, eval, or automatic external requests.',
  ],
  privacyRules: [
    'Student identities, resident lists, room numbers, roll numbers, and complainant contacts are never published.',
    'Community-submitted reports are stored separately with provenance="community" and isOfficialFinding=false.',
    'Role selector in the UI demonstrates least-privilege editorial boundaries; production deployments must enforce server-verified auth claims.',
  ],
  schedules: [
    {
      dataClass: 'Official contract extracts & menu schedules',
      retention: 'Active academic contract term plus 5 years for addendum & rate audit history',
      basis: 'Public disclosure provenance and semester comparison',
    },
    {
      dataClass: 'Inspection summaries, grievance summaries & action notices',
      retention: '5 years from publication with superseded snapshots archived',
      basis: 'Public accountability timeline and follow-up verification',
    },
    {
      dataClass: 'Document checksums & superseded version history',
      retention: 'Immutable revision log retained while logical series exists',
      basis: 'Source tamper-evidence and contradiction review',
    },
    {
      dataClass: 'Community reports & correction drafts (local browser)',
      retention: 'Stored locally until user clears drafts (recommended 90-day review)',
      basis: 'Privacy-preserving citizen notes isolated from official dataset',
    },
    {
      dataClass: 'Editorial review & contradiction audit logs',
      retention: 'Retained locally in browser preview; published governance logs reviewed quarterly',
      basis: 'Correction workflow traceability without storing submitter PII',
    },
  ],
});

/**
 * Automatically scrubs student identities and personal identifiers from free text.
 * Returns both the sanitized text and a list of redaction categories applied.
 */
export function redactStudentAndPiiText(rawText) {
  let text = String(rawText || '');
  const applied = [];

  const rules = [
    {
      name: 'email',
      regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
      replacement: '[REDACTED_EMAIL]',
    },
    {
      name: 'aadhaar',
      regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
      replacement: '[REDACTED_AADHAAR]',
    },
    {
      name: 'pan',
      regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
      replacement: '[REDACTED_PAN]',
    },
    {
      name: 'ifsc',
      regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
      replacement: '[REDACTED_IFSC]',
    },
    {
      name: 'phone',
      regex: /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g,
      replacement: '[REDACTED_PHONE]',
    },
    {
      name: 'roll_number',
      regex: /\b(?:roll\s*(?:no|num|number|#)?\s*[:=-]?\s*)[A-Z0-9/-]{3,18}\b/gi,
      replacement: '[REDACTED_ROLL_NO]',
    },
    {
      name: 'room_number',
      regex: /\b(?:room\s*(?:no|num|number|#)?\s*[:=-]?\s*)[A-Z0-9/-]{1,8}\b/gi,
      replacement: '[REDACTED_ROOM]',
    },
    {
      name: 'student_label',
      regex: /\b(?:[Ss]tudent|[Cc]omplainant|[Rr]esident|[Hh]osteller|[Bb]oarder|[Rr]eporter|[Ww]ard)\s*(?:[Nn]ame)?\s*[:=-]\s*[A-Z][a-zA-Z.]*(?:\s+[A-Z][a-zA-Z.]*){0,2}/g,
      replacement: '[REDACTED_IDENTITY]',
    },
    {
      name: 'honorific_name',
      regex: /\b(?:Mr|Mrs|Ms|Shri|Smt|Km)\.?\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}\b/g,
      replacement: '[REDACTED_NAME]',
    },
    {
      name: 'long_numeric_id',
      regex: /\b\d{9,16}\b/g,
      replacement: '[REDACTED_ID]',
    },
  ];

  rules.forEach((rule) => {
    const updated = text.replace(rule.regex, rule.replacement);
    if (updated !== text) {
      text = updated;
      applied.push(rule.name);
    }
  });

  return {
    sanitizedText: text.trim(),
    redactionsApplied: applied,
    containedSensitiveData: applied.length > 0,
  };
}

export function transitionEditorialStatus(reviewItem, targetStatus, actorRole, note = '', asOfDate = '2026-12-25') {
  if (!canPerformAction(actorRole, 'triage_review')) {
    return {
      ok: false,
      error: `Role "${ROLE_LABELS[actorRole] || actorRole}" does not have editorial triage permission.`,
    };
  }
  if (!reviewItem || typeof reviewItem !== 'object') {
    return { ok: false, error: 'Review item is required.' };
  }
  const current = reviewItem.status || EDITORIAL_STATUS.PENDING_REVIEW;
  const allowed = ALLOWED_EDITORIAL_TRANSITIONS[current] || [];
  if (!allowed.includes(targetStatus)) {
    return {
      ok: false,
      error: `Cannot transition editorial status from "${current}" to "${targetStatus}".`,
    };
  }
  const redactedNote = redactStudentAndPiiText(note);
  const updated = {
    ...reviewItem,
    status: targetStatus,
    reviewedByRole: actorRole,
    lastUpdatedDate: isValidIsoDate(asOfDate) ? asOfDate : '2026-12-25',
    auditTrail: [
      ...(Array.isArray(reviewItem.auditTrail) ? reviewItem.auditTrail : []),
      {
        date: isValidIsoDate(asOfDate) ? asOfDate : '2026-12-25',
        fromStatus: current,
        toStatus: targetStatus,
        role: actorRole,
        note: redactedNote.sanitizedText || `Transitioned to ${targetStatus}.`,
      },
    ],
  };
  return { ok: true, review: updated };
}

export function createSanitizedCommunityReport(input, existingAssetIds = [], asOfDate = '2026-12-25') {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { ok: false, errors: ['Submission must be an object.'] };
  }
  if (!input.assetId || (existingAssetIds.length > 0 && !existingAssetIds.includes(input.assetId))) {
    errors.push('Select a valid hostel from the directory.');
  }
  const category = String(input.category || '').trim();
  const validCategories = ['menu_mismatch', 'hygiene_observation', 'drinking_water', 'meal_timing', 'grievance_delay', 'other'];
  if (!validCategories.includes(category)) {
    errors.push('Choose a valid observation category.');
  }
  const rawSummary = String(input.summary || '').trim();
  if (rawSummary.length < 15) {
    errors.push('Observation summary must be at least 15 characters.');
  }
  if (hasUnsupportedVerdictText(rawSummary)) {
    errors.push('Observation cannot assert an official certification, legal entitlement, or star rating.');
  }
  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const redaction = redactStudentAndPiiText(rawSummary);
  const dateStr = isValidIsoDate(input.observedDate) ? input.observedDate : asOfDate;

  return {
    ok: true,
    redactionsApplied: redaction.redactionsApplied,
    report: {
      id: `comm-local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      schemaVersion: SCHEMA_VERSION,
      provenance: PROVENANCE.COMMUNITY,
      isOfficialFinding: false,
      verifiedFinding: false,
      assetId: input.assetId,
      reportingPeriodId: input.reportingPeriodId || '2026-Q4',
      category,
      summary: redaction.sanitizedText,
      observedDate: dateStr,
      submittedAt: `${asOfDate}T00:00:00Z`,
      redactedFields: redaction.redactionsApplied,
      editorialStatus: redaction.containedSensitiveData
        ? EDITORIAL_STATUS.HELD_SENSITIVE
        : EDITORIAL_STATUS.PENDING_REVIEW,
    },
  };
}

export function createCorrectionRequest(input, asOfDate = '2026-12-25') {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { ok: false, errors: ['Correction request must be an object.'] };
  }
  if (!String(input.targetRecordId || '').trim()) {
    errors.push('Target record ID is required.');
  }
  const rawDescription = String(input.description || '').trim();
  if (rawDescription.length < 15) {
    errors.push('Describe the discrepancy or correction in at least 15 characters.');
  }
  const evidenceUrl = String(input.evidenceUrl || '').trim();
  if (evidenceUrl && !isSafeHttpsUrl(evidenceUrl)) {
    errors.push('Reference URL must start with https://.');
  }
  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const redacted = redactStudentAndPiiText(rawDescription);
  return {
    ok: true,
    redactionsApplied: redacted.redactionsApplied,
    correction: {
      id: `corr-local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      schemaVersion: SCHEMA_VERSION,
      provenance: PROVENANCE.COMMUNITY,
      isOfficialFinding: false,
      targetRecordId: String(input.targetRecordId).trim(),
      issueType: input.issueType || 'stale_or_missing',
      description: redacted.sanitizedText,
      evidenceUrl: evidenceUrl || null,
      submittedDate: asOfDate,
      status: redacted.containedSensitiveData
        ? EDITORIAL_STATUS.HELD_SENSITIVE
        : EDITORIAL_STATUS.PENDING_REVIEW,
      redactedFields: redacted.redactionsApplied,
      auditTrail: [
        {
          date: asOfDate,
          fromStatus: 'draft',
          toStatus: redacted.containedSensitiveData
            ? EDITORIAL_STATUS.HELD_SENSITIVE
            : EDITORIAL_STATUS.PENDING_REVIEW,
          role: ROLES.PUBLIC_VIEWER,
          note: redacted.containedSensitiveData
            ? `Auto-held after redacting: ${redacted.redactionsApplied.join(', ')}.`
            : 'Queued for editorial verification against official source.',
        },
      ],
    },
  };
}

/**
 * Neutralizes spreadsheet formula injection (=, +, -, @, tab, CR) in CSV cells.
 */
export function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function stripForbiddenKeysDeep(value) {
  const forbiddenSet = new Set(
    [...FORBIDDEN_PII_KEYS, ...FORBIDDEN_VERDICT_KEYS].map((k) => k.toLowerCase()),
  );
  if (value === null || value === undefined || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripForbiddenKeysDeep(item));
  }
  const output = {};
  Object.keys(value).forEach((key) => {
    if (!forbiddenSet.has(key.toLowerCase())) {
      output[key] = stripForbiddenKeysDeep(value[key]);
    }
  });
  return output;
}

export function buildSafeJsonExport(dataset, options = {}) {
  const includeCommunity = Boolean(options.includeCommunity);
  const effectiveRole = options.role || ROLES.PUBLIC_VIEWER;
  const allowedCommunity = includeCommunity && canPerformAction(effectiveRole, 'export_with_community');

  const payload = {
    exportMeta: {
      schemaVersion: SCHEMA_VERSION,
      exportedAt: options.exportedAt || new Date().toISOString(),
      disclaimer:
        'Public disclosure reference export. Not an official certification, legal entitlement decision, or government transaction record. Student identities are excluded.',
      includesCommunitySubmissions: allowedCommunity,
      provenanceLayersIncluded: allowedCommunity
        ? [PROVENANCE.OFFICIAL, PROVENANCE.DERIVED, PROVENANCE.COMMUNITY]
        : [PROVENANCE.OFFICIAL, PROVENANCE.DERIVED],
    },
    authorities: stripForbiddenKeysDeep(dataset.authorities || []),
    locations: stripForbiddenKeysDeep(dataset.locations || []),
    assets: stripForbiddenKeysDeep(dataset.assets || []),
    reportingPeriods: stripForbiddenKeysDeep(dataset.reportingPeriods || []),
    contracts: stripForbiddenKeysDeep(dataset.contracts || []),
    menuObligations: stripForbiddenKeysDeep(dataset.menuObligations || []),
    documents: stripForbiddenKeysDeep(dataset.documents || []),
    inspectionSummaries: stripForbiddenKeysDeep(dataset.inspectionSummaries || []),
    grievanceResponses: stripForbiddenKeysDeep(dataset.grievanceResponses || []),
    actionNotices: stripForbiddenKeysDeep(dataset.actionNotices || []),
    editorialReviews: stripForbiddenKeysDeep(dataset.editorialReviews || []),
    ...(allowedCommunity
      ? { communityReports: stripForbiddenKeysDeep(dataset.communityReports || []) }
      : {}),
  };

  return JSON.stringify(payload, null, 2);
}

export function buildSafeCsvExport(comparisonRows) {
  const headers = [
    'Contract ID',
    'Hostel Name',
    'State',
    'District',
    'Programme Type',
    'Authority',
    'Reporting Period',
    'Provenance',
    'Contracted Meal Rate (INR/day)',
    'Menu Meals/Day',
    'Latest Inspection Date',
    'Reported Deficiencies',
    'Grievance Status',
    'Action Notice Status',
    'Source Health',
    'Last Verified Date',
    'Official Source URL',
  ];

  const lines = [headers.map(escapeCsvCell).join(',')];
  (Array.isArray(comparisonRows) ? comparisonRows : []).forEach((row) => {
    lines.push(
      [
        row.contractId,
        row.hostelName,
        row.state,
        row.district,
        row.programmeLabel,
        row.authorityName,
        row.reportingPeriodId,
        row.provenance,
        row.mealRateInr ?? 'missing',
        row.mealsPerDay ?? 'missing',
        row.latestInspectionDate || 'missing',
        row.deficienciesCount ?? 'missing',
        row.grievanceStatusLabel,
        row.actionNoticeSummary,
        row.healthLabel,
        row.lastVerifiedDate || 'missing',
        row.sourceUrl || '',
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  });

  return lines.join('\n');
}
