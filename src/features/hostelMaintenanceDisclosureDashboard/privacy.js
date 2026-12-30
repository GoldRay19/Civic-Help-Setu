/**
 * @file privacy.js
 * @description Privacy-by-design PII detection/redaction, authority-record PII guard,
 * human editorial review workflow (for conflicts, sensitive content, and legal ambiguity),
 * immutable audit trail, and safe exportable evidence bundles (JSON with SHA-256 checksum
 * and formula-neutralized CSV) for Issue #5618.
 */

import { computeContentHash } from './hash.js';
import {
  DATA_LAYERS,
  DEFAULT_REFERENCE_DATE,
  OUT_OF_SCOPE_DISCLAIMER,
  SCHEMA_VERSION,
} from './schemas.js';

export const EDITORIAL_ROLES = Object.freeze({
  PUBLIC_VIEWER: 'public_viewer',
  EDITORIAL_REVIEWER: 'editorial_reviewer',
  REGISTRY_EDITOR: 'registry_editor',
});

export const EDITORIAL_ROLE_LABELS = Object.freeze({
  [EDITORIAL_ROLES.PUBLIC_VIEWER]: 'Public Viewer (Read + Submit Observation)',
  [EDITORIAL_ROLES.EDITORIAL_REVIEWER]: 'Editorial Reviewer (Triage & Hold/Escalate)',
  [EDITORIAL_ROLES.REGISTRY_EDITOR]: 'Registry Editor (Verify & Apply Updates)',
});

export const REVIEW_REASONS = Object.freeze({
  CONFLICT: 'conflict',
  SENSITIVE_CONTENT: 'sensitive_content',
  LEGAL_AMBIGUITY: 'legal_ambiguity',
  STALE_VERIFICATION: 'stale_verification',
  SOURCE_UPDATE: 'source_update',
});

export const REVIEW_REASON_LABELS = Object.freeze({
  [REVIEW_REASONS.CONFLICT]: 'Conflicting Official Notices',
  [REVIEW_REASONS.SENSITIVE_CONTENT]: 'Sensitive Content / PII Guard',
  [REVIEW_REASONS.LEGAL_AMBIGUITY]: 'Legal Ambiguity (Out of Scope)',
  [REVIEW_REASONS.STALE_VERIFICATION]: 'Stale Record Re-verification',
  [REVIEW_REASONS.SOURCE_UPDATE]: 'Source Update Verification',
});

export const REVIEW_STATUSES = Object.freeze({
  PENDING_REVIEW: 'pending_review',
  IN_REVIEW: 'in_review',
  HELD_SENSITIVE: 'held_sensitive',
  ESCALATED_LEGAL: 'escalated_legal',
  CONFLICT_UNRESOLVED: 'conflict_unresolved',
  VERIFIED_FOR_UPDATE: 'verified_for_update',
  RESOLVED_APPLIED: 'resolved_applied',
  DISMISSED: 'dismissed',
});

export const REVIEW_STATUS_LABELS = Object.freeze({
  [REVIEW_STATUSES.PENDING_REVIEW]: 'Pending Human Review',
  [REVIEW_STATUSES.IN_REVIEW]: 'In Editorial Review',
  [REVIEW_STATUSES.HELD_SENSITIVE]: 'Held (Sensitive / Redacted)',
  [REVIEW_STATUSES.ESCALATED_LEGAL]: 'Escalated (Legal Ambiguity)',
  [REVIEW_STATUSES.CONFLICT_UNRESOLVED]: 'Conflict Unresolved',
  [REVIEW_STATUSES.VERIFIED_FOR_UPDATE]: 'Verified for Registry Update',
  [REVIEW_STATUSES.RESOLVED_APPLIED]: 'Resolved & Applied',
  [REVIEW_STATUSES.DISMISSED]: 'Dismissed',
});

export const ALLOWED_EDITORIAL_TRANSITIONS = Object.freeze({
  [REVIEW_STATUSES.PENDING_REVIEW]: [
    REVIEW_STATUSES.IN_REVIEW,
    REVIEW_STATUSES.HELD_SENSITIVE,
    REVIEW_STATUSES.ESCALATED_LEGAL,
    REVIEW_STATUSES.CONFLICT_UNRESOLVED,
    REVIEW_STATUSES.DISMISSED,
  ],
  [REVIEW_STATUSES.IN_REVIEW]: [
    REVIEW_STATUSES.HELD_SENSITIVE,
    REVIEW_STATUSES.ESCALATED_LEGAL,
    REVIEW_STATUSES.CONFLICT_UNRESOLVED,
    REVIEW_STATUSES.VERIFIED_FOR_UPDATE,
    REVIEW_STATUSES.DISMISSED,
  ],
  [REVIEW_STATUSES.HELD_SENSITIVE]: [
    REVIEW_STATUSES.IN_REVIEW,
    REVIEW_STATUSES.DISMISSED,
  ],
  [REVIEW_STATUSES.ESCALATED_LEGAL]: [
    REVIEW_STATUSES.IN_REVIEW,
    REVIEW_STATUSES.DISMISSED,
  ],
  [REVIEW_STATUSES.CONFLICT_UNRESOLVED]: [
    REVIEW_STATUSES.IN_REVIEW,
    REVIEW_STATUSES.VERIFIED_FOR_UPDATE,
    REVIEW_STATUSES.DISMISSED,
  ],
  [REVIEW_STATUSES.VERIFIED_FOR_UPDATE]: [
    REVIEW_STATUSES.RESOLVED_APPLIED,
    REVIEW_STATUSES.CONFLICT_UNRESOLVED,
    REVIEW_STATUSES.IN_REVIEW,
  ],
  [REVIEW_STATUSES.RESOLVED_APPLIED]: [],
  [REVIEW_STATUSES.DISMISSED]: [],
});

export const RETENTION_POLICY = Object.freeze([
  Object.freeze({
    category: 'Official notices, schedules, effective periods & checksums',
    layer: DATA_LAYERS.OFFICIAL,
    retentionWindow: 'Retained permanently (immutable archivedHistory[])',
    personalDataAllowed: 'Institutional desk contacts only (no personal records)',
  }),
  Object.freeze({
    category: 'Derived freshness, completeness & conflict flags',
    layer: DATA_LAYERS.DERIVED,
    retentionWindow: 'Computed ephemerally at read time',
    personalDataAllowed: 'None',
  }),
  Object.freeze({
    category: 'User-submitted observations (pre-redacted)',
    layer: DATA_LAYERS.USER_OBSERVATION,
    retentionWindow: 'Local browser overlay up to 180 days pending human review',
    personalDataAllowed: 'Prohibited (auto-redacted on submission)',
  }),
  Object.freeze({
    category: 'Resident identities, Aadhaar, PAN, phone, personal email, room/roll IDs',
    layer: 'prohibited',
    retentionWindow: 'Zero retention (rejected in authority ingestion; redacted in observations)',
    personalDataAllowed: 'Strictly prohibited',
  }),
]);

const PII_PATTERNS = [
  { type: 'aadhaar', label: 'Aadhaar-like 12-digit ID', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, replacement: '[REDACTED-AADHAAR]' },
  { type: 'pan', label: 'PAN identifier', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g, replacement: '[REDACTED-PAN]' },
  { type: 'phone', label: 'Phone number', regex: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g, replacement: '[REDACTED-PHONE]' },
  { type: 'email', label: 'Email address', regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, replacement: '[REDACTED-EMAIL]' },
  { type: 'room_or_bed', label: 'Room/Bed identifier', regex: /\b(?:room|bed|roll\s*(?:no\.?|number)?|student\s*id|reg\.?\s*(?:no\.?|id))\s*(?:no\.?\s*)?[:#-]?\s*(?=[A-Za-z0-9/-]*\d)[A-Za-z0-9/-]{1,12}\b/gi, replacement: '[REDACTED-RESIDENT-ID]' },
];

const LEGAL_AMBIGUITY_RE = /\b(evict(?:ion|ed)?|entitlement|legal\s+right|constitutional|court\s+order|liability|compensation\s+claim|certif(?:y|ied)\s+compliance|mandatory\s+quota|reservation\s+dispute|appeal\s+verdict)\b/i;

const SENSITIVE_CONTENT_RE = /\b(minor|child\s+abuse|sexual\s+assault|harassment|self-harm|medical\s+diagnosis|caste\s+slur|victim\s+name)\b/i;

export function detectPiiPatterns(input) {
  const text = String(input ?? '');
  const findings = [];
  for (const pattern of PII_PATTERNS) {
    pattern.regex.lastIndex = 0;
    const matches = text.match(pattern.regex);
    if (matches && matches.length > 0) {
      findings.push({ type: pattern.type, label: pattern.label, count: matches.length });
    }
  }
  return findings;
}

export function redactSensitiveText(input) {
  let sanitized = String(input ?? '');
  const findings = [];
  for (const pattern of PII_PATTERNS) {
    pattern.regex.lastIndex = 0;
    const matches = sanitized.match(pattern.regex);
    if (matches && matches.length > 0) {
      findings.push({ type: pattern.type, label: pattern.label, count: matches.length });
      pattern.regex.lastIndex = 0;
      sanitized = sanitized.replace(pattern.regex, pattern.replacement);
    }
  }
  return {
    sanitized,
    findings,
    wasRedacted: findings.length > 0,
  };
}

export function detectLegalAmbiguity(input) {
  return LEGAL_AMBIGUITY_RE.test(String(input ?? ''));
}

export function detectSensitiveContent(input) {
  return SENSITIVE_CONTENT_RE.test(String(input ?? ''));
}

/**
 * Checks an incoming authority record payload for accidental personal identifiers.
 * Grievance contacts explicitly flagged `isInstitutionalDesk: true` may carry role-based
 * official emails ending in .gov.in / .nic.in and toll-free/landline numbers.
 */
export function scanAuthorityRecordForPii(record) {
  const findings = [];
  const fieldsToScan = [
    ['name', record?.name],
    ['title', record?.title],
    ['summary', record?.summary],
    ['notes', record?.notes],
    ['maintenanceWindow', record?.maintenanceWindow],
    ['programmeName', record?.programmeName],
  ];
  for (const [field, value] of fieldsToScan) {
    if (typeof value === 'string' && value.trim()) {
      const detected = detectPiiPatterns(value);
      detected.forEach((hit) => findings.push({ field, ...hit }));
    }
  }
  if (Array.isArray(record?.grievanceContacts)) {
    record.grievanceContacts.forEach((contact, idx) => {
      if (!contact?.isInstitutionalDesk) {
        findings.push({
          field: `grievanceContacts[${idx}]`,
          type: 'non_institutional_contact',
          label: 'Contact must be marked as an institutional desk (no personal contacts)',
          count: 1,
        });
      }
      if (contact?.email && !/@[a-z0-9.-]*\.(gov\.in|nic\.in)$/i.test(String(contact.email).trim())) {
        findings.push({
          field: `grievanceContacts[${idx}].email`,
          type: 'non_official_email',
          label: 'Authority grievance email must belong to .gov.in or .nic.in domain',
          count: 1,
        });
      }
      if (contact?.phone && /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}/.test(String(contact.phone))) {
        findings.push({
          field: `grievanceContacts[${idx}].phone`,
          type: 'personal_mobile',
          label: 'Use institutional landline or toll-free helpline, not a personal mobile number',
          count: 1,
        });
      }
    });
  }
  return findings;
}

export function canPerformEditorialAction(role, targetStatus) {
  if (role === EDITORIAL_ROLES.PUBLIC_VIEWER) return false;
  if (role === EDITORIAL_ROLES.EDITORIAL_REVIEWER) {
    return [
      REVIEW_STATUSES.IN_REVIEW,
      REVIEW_STATUSES.HELD_SENSITIVE,
      REVIEW_STATUSES.ESCALATED_LEGAL,
      REVIEW_STATUSES.CONFLICT_UNRESOLVED,
      REVIEW_STATUSES.VERIFIED_FOR_UPDATE,
      REVIEW_STATUSES.DISMISSED,
    ].includes(targetStatus);
  }
  if (role === EDITORIAL_ROLES.REGISTRY_EDITOR) {
    return Object.values(REVIEW_STATUSES).includes(targetStatus);
  }
  return false;
}

export function createUserObservation({
  facilityId,
  category,
  summary,
  observedDate,
  sourceReference = '',
}) {
  const redaction = redactSensitiveText(summary);
  const refRedaction = redactSensitiveText(sourceReference);
  const hasSensitive = redaction.wasRedacted || refRedaction.wasRedacted || detectSensitiveContent(summary);
  const hasLegal = detectLegalAmbiguity(summary);

  let reviewReason = REVIEW_REASONS.SOURCE_UPDATE;
  let initialStatus = REVIEW_STATUSES.PENDING_REVIEW;
  if (hasSensitive) {
    reviewReason = REVIEW_REASONS.SENSITIVE_CONTENT;
    initialStatus = REVIEW_STATUSES.HELD_SENSITIVE;
  } else if (hasLegal) {
    reviewReason = REVIEW_REASONS.LEGAL_AMBIGUITY;
    initialStatus = REVIEW_STATUSES.ESCALATED_LEGAL;
  }

  const createdAt = new Date().toISOString();
  const id = `obs-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const observation = {
    id,
    layer: DATA_LAYERS.USER_OBSERVATION,
    verifiedOfficial: false,
    facilityId,
    category: String(category || 'maintenance_gap'),
    summary: redaction.sanitized.trim(),
    sourceReference: refRedaction.sanitized.trim(),
    observedDate: observedDate || DEFAULT_REFERENCE_DATE,
    createdAt,
    wasRedacted: redaction.wasRedacted || refRedaction.wasRedacted,
    redactionFindings: [...redaction.findings, ...refRedaction.findings],
    flaggedLegalAmbiguity: hasLegal,
    flaggedSensitiveContent: hasSensitive,
  };

  const reviewItem = {
    id: `rev-${id}`,
    targetType: 'user_observation',
    targetId: id,
    facilityId,
    reason: reviewReason,
    status: initialStatus,
    title: `User observation: ${observation.category.replace(/_/g, ' ')}`,
    summary: observation.summary,
    requiresHumanReview: true,
    createdAt,
    updatedAt: createdAt,
    lastActorRole: EDITORIAL_ROLES.PUBLIC_VIEWER,
    decisionNote: hasSensitive
      ? 'Automatically held and redacted before queuing because potential personal or sensitive content was detected.'
      : hasLegal
        ? 'Escalated for human review: mentions legal rights, entitlement, or compliance ambiguity (out of scope for automated determination).'
        : 'Queued for human editorial review against official authority disclosures.',
  };

  return { observation, reviewItem };
}

export function transitionEditorialReviewItem(item, { targetStatus, actorRole, note }) {
  if (!item || typeof item !== 'object') {
    return { ok: false, error: 'Review item is required.' };
  }
  if (!canPerformEditorialAction(actorRole, targetStatus)) {
    return {
      ok: false,
      error: `Role "${EDITORIAL_ROLE_LABELS[actorRole] || actorRole}" is not permitted to transition to "${REVIEW_STATUS_LABELS[targetStatus] || targetStatus}".`,
    };
  }
  const allowedNext = ALLOWED_EDITORIAL_TRANSITIONS[item.status] || [];
  if (!allowedNext.includes(targetStatus)) {
    return {
      ok: false,
      error: `Invalid transition from "${REVIEW_STATUS_LABELS[item.status] || item.status}" to "${REVIEW_STATUS_LABELS[targetStatus] || targetStatus}".`,
    };
  }
  const cleanNote = redactSensitiveText(note).sanitized.trim();
  if (cleanNote.length < 10) {
    return {
      ok: false,
      error: 'A human rationale note of at least 10 characters is required for every editorial transition.',
    };
  }

  const timestamp = new Date().toISOString();
  const updatedItem = {
    ...item,
    status: targetStatus,
    updatedAt: timestamp,
    lastActorRole: actorRole,
    decisionNote: cleanNote,
  };
  const auditEntry = {
    id: `aud-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    reviewItemId: item.id,
    facilityId: item.facilityId || null,
    fromStatus: item.status,
    toStatus: targetStatus,
    actorRole,
    note: cleanNote,
    timestamp,
  };

  return { ok: true, updatedItem, auditEntry };
}

export function neutralizeCsvCell(value) {
  const str = String(value ?? '');
  const trimmedLeading = str.replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(trimmedLeading) ? `'${trimmedLeading}` : trimmedLeading;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function buildEvidenceBundleJson({
  profiles,
  documents,
  referenceDate = DEFAULT_REFERENCE_DATE,
  includeUserObservations = false,
  userObservations = [],
  auditTrail = [],
  jurisdictionScope = 'all',
}) {
  const records = profiles.map((profile) => ({
    facilityId: profile.facility.id,
    facilityCode: profile.facility.facilityCode,
    facilityName: profile.facility.name,
    programmeName: profile.facility.programmeName,
    layer: DATA_LAYERS.OFFICIAL,
    jurisdiction: profile.jurisdiction?.label || profile.facility.jurisdictionId,
    stateCode: profile.jurisdiction?.stateCode || '',
    district: profile.jurisdiction?.district || '',
    authorityName: profile.authority?.name || '',
    recordState: profile.recordState,
    isLiveCapacity: profile.capacityDisplay.isLive,
    capacityModeLabel: profile.capacityDisplay.modeLabel,
    capacityHeadline: profile.capacityDisplay.headline,
    sourceName: profile.facility.provenance?.sourceName || '',
    sourceUrl: profile.facility.provenance?.sourceUrl || '',
    referenceNumber: profile.facility.provenance?.referenceNumber || '',
    documentVersion: profile.facility.provenance?.documentVersion || '',
    publishedAt: profile.facility.provenance?.publishedAt || '',
    retrievedAt: profile.facility.provenance?.retrievedAt || '',
    lastVerifiedDate: profile.facility.provenance?.lastVerifiedDate || '',
    checksum: profile.facility.provenance?.contentHash || '',
    activeConflictCount: profile.conflicts.length,
    linkedDocuments: profile.documents.map((doc) => ({
      id: doc.id,
      title: doc.title,
      documentType: doc.documentType,
      documentVersion: doc.provenance?.documentVersion || '',
      effectiveFrom: doc.effectivePeriod?.effectiveFrom || '',
      effectiveTo: doc.effectivePeriod?.effectiveTo ?? null,
      sourceUrl: doc.provenance?.sourceUrl || '',
      referenceNumber: doc.provenance?.referenceNumber || '',
      publishedAt: doc.provenance?.publishedAt || '',
      retrievedAt: doc.provenance?.retrievedAt || '',
      lastVerifiedDate: doc.provenance?.lastVerifiedDate || '',
      checksum: doc.provenance?.contentHash || '',
      retrievalStatus: doc.provenance?.retrievalStatus || '',
    })),
    maintenanceSummary: profile.maintenanceItems.map((item) => ({
      id: item.id,
      title: item.title,
      statusValue: item.statusValue,
      effectiveFrom: item.effectivePeriod?.effectiveFrom || '',
      effectiveTo: item.effectivePeriod?.effectiveTo ?? null,
      sourceUrl: item.provenance?.sourceUrl || '',
      lastVerifiedDate: item.provenance?.lastVerifiedDate || '',
    })),
    essentialServices: profile.essentialServices.map((svc) => ({
      serviceKey: svc.serviceKey,
      label: svc.label,
      state: svc.state,
      sourceUrl: svc.sourceUrl,
      lastVerifiedDate: svc.lastVerifiedDate,
    })),
    grievanceDesks: profile.grievanceContacts.map((desk) => ({
      deskName: desk.deskName,
      role: desk.role,
      officialPortalUrl: desk.officialPortalUrl,
      institutionalEmail: desk.email || null,
      helpline: desk.phone || null,
      isInstitutionalDesk: true,
    })),
  }));

  const safeObservations = includeUserObservations
    ? userObservations.map((obs) => ({
        id: obs.id,
        layer: DATA_LAYERS.USER_OBSERVATION,
        verifiedOfficial: false,
        facilityId: obs.facilityId,
        category: obs.category,
        summary: redactSensitiveText(obs.summary).sanitized,
        observedDate: obs.observedDate,
        wasRedacted: Boolean(obs.wasRedacted),
      }))
    : [];

  const body = {
    bundleType: 'hostel_disclosure_evidence_bundle',
    schemaVersion: SCHEMA_VERSION,
    referenceDate,
    jurisdictionScope,
    dataLayersIncluded: includeUserObservations
      ? [DATA_LAYERS.OFFICIAL, DATA_LAYERS.DERIVED, DATA_LAYERS.USER_OBSERVATION]
      : [DATA_LAYERS.OFFICIAL, DATA_LAYERS.DERIVED],
    outOfScopeDisclaimer: OUT_OF_SCOPE_DISCLAIMER,
    summary: {
      facilityCount: records.length,
      documentCount: documents ? documents.length : 0,
      liveCapacityFeedsCount: records.filter((r) => r.isLiveCapacity).length,
      conflictingFacilitiesCount: records.filter((r) => r.activeConflictCount > 0).length,
      userObservationsIncluded: safeObservations.length,
      editorialAuditEntriesCount: auditTrail.length,
    },
    records,
    separatedUserObservations: safeObservations,
    editorialAuditSummary: auditTrail.slice(0, 50).map((entry) => ({
      id: entry.id,
      reviewItemId: entry.reviewItemId,
      fromStatus: entry.fromStatus,
      toStatus: entry.toStatus,
      actorRole: entry.actorRole,
      timestamp: entry.timestamp,
      note: redactSensitiveText(entry.note).sanitized,
    })),
  };

  return {
    ...body,
    generatedAt: new Date().toISOString(),
    bundleChecksum: computeContentHash(body),
  };
}

export function buildEvidenceBundleCsv({
  profiles,
  referenceDate = DEFAULT_REFERENCE_DATE,
  includeUserObservations = false,
  userObservations = [],
}) {
  const headers = [
    'layer',
    'verifiedOfficial',
    'facilityCode',
    'facilityName',
    'jurisdiction',
    'authorityName',
    'recordState',
    'isLiveCapacity',
    'capacityModeLabel',
    'capacityHeadline',
    'documentVersion',
    'sourceName',
    'sourceUrl',
    'referenceNumber',
    'retrievedAt',
    'lastVerifiedDate',
    'checksum',
    'referenceDate',
    'disclaimer',
  ];

  const rows = [headers.map(neutralizeCsvCell).join(',')];

  for (const profile of profiles) {
    rows.push(
      [
        DATA_LAYERS.OFFICIAL,
        'true',
        profile.facility.facilityCode,
        profile.facility.name,
        profile.jurisdiction?.label || profile.facility.jurisdictionId,
        profile.authority?.name || '',
        profile.recordState,
        profile.capacityDisplay.isLive ? 'true' : 'false',
        profile.capacityDisplay.modeLabel,
        profile.capacityDisplay.headline,
        profile.facility.provenance?.documentVersion || '',
        profile.facility.provenance?.sourceName || '',
        profile.facility.provenance?.sourceUrl || '',
        profile.facility.provenance?.referenceNumber || '',
        profile.facility.provenance?.retrievedAt || '',
        profile.facility.provenance?.lastVerifiedDate || '',
        profile.facility.provenance?.contentHash || '',
        referenceDate,
        OUT_OF_SCOPE_DISCLAIMER,
      ]
        .map(neutralizeCsvCell)
        .join(','),
    );
  }

  if (includeUserObservations) {
    for (const obs of userObservations) {
      rows.push(
        [
          DATA_LAYERS.USER_OBSERVATION,
          'false',
          obs.facilityId,
          `[User Observation] ${obs.category}`,
          '',
          'Unverified user submission',
          'pending_editorial_review',
          'false',
          'Not applicable',
          redactSensitiveText(obs.summary).sanitized,
          '',
          'User observation overlay',
          '',
          obs.id,
          obs.createdAt,
          obs.observedDate,
          '',
          referenceDate,
          OUT_OF_SCOPE_DISCLAIMER,
        ]
          .map(neutralizeCsvCell)
          .join(','),
      );
    }
  }

  return rows.join('\n');
}
