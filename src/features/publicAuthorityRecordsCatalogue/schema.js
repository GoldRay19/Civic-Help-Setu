/**
 * @file schema.js
 * @description Data model, workflow stage enums, transition matrix, RBAC roles,
 * authority relationship contracts, disclosure classes, uncertainty states,
 * and structural validators for Public Authority Records Request and
 * Disclosure Catalogue (#7508).
 */

export const SCHEMA_VERSION = 1;

export const WORKFLOW_STAGES = Object.freeze({
  CATALOG_ENTRY: 'catalog_entry',
  AUTHORITY_VERIFICATION: 'authority_verification',
  SOURCE_PROVENANCE_CHECK: 'source_provenance_check',
  AMBIGUITY_REVIEW: 'ambiguity_review',
  DISCLOSURE_READY: 'disclosure_ready',
  PUBLISHED_CATALOGUE: 'published_catalogue',
  CHANGES_REQUESTED: 'changes_requested',
  SUPERSEDED: 'superseded',
  ARCHIVED: 'archived',
});

export const WORKFLOW_STAGE_LIST = Object.freeze(Object.values(WORKFLOW_STAGES));

export const WORKFLOW_STAGE_META = Object.freeze({
  [WORKFLOW_STAGES.CATALOG_ENTRY]: {
    label: 'Catalogued Draft',
    code: 'CATALOG_ENTRY',
    description: 'Initial candidate record or proactive disclosure guidance awaiting authority mapping.',
    tone: 'neutral',
  },
  [WORKFLOW_STAGES.AUTHORITY_VERIFICATION]: {
    label: 'Authority Verification',
    code: 'AUTHORITY_CHECK',
    description: 'Confirming holding public authority, tier, PIO/FAA role titles, and Section 4 vs. Section 6 scope.',
    tone: 'info',
  },
  [WORKFLOW_STAGES.SOURCE_PROVENANCE_CHECK]: {
    label: 'Source Provenance Check',
    code: 'SOURCE_CHECK',
    description: 'Verifying allowlisted official HTTPS links, source date, rule version, and freshness window.',
    tone: 'info',
  },
  [WORKFLOW_STAGES.AMBIGUITY_REVIEW]: {
    label: 'Ambiguity Review Hold',
    code: 'AMBIGUOUS',
    description: 'Paused because circulars conflict, jurisdictions overlap, exemptions are unclear, or links are stale/missing.',
    tone: 'warning',
  },
  [WORKFLOW_STAGES.DISCLOSURE_READY]: {
    label: 'Disclosure Guidance Ready',
    code: 'READY',
    description: 'All required gates passed (or caveat accepted); ready for informational catalogue publication.',
    tone: 'accent',
  },
  [WORKFLOW_STAGES.PUBLISHED_CATALOGUE]: {
    label: 'Published (Informational)',
    code: 'PUBLISHED',
    description: 'Visible in the citizen catalogue as informational guidance only — not an official decision or filing.',
    tone: 'success',
  },
  [WORKFLOW_STAGES.CHANGES_REQUESTED]: {
    label: 'Changes Requested',
    code: 'CHANGES_REQ',
    description: 'Returned with structured review notes for correction before re-verification.',
    tone: 'warning',
  },
  [WORKFLOW_STAGES.SUPERSEDED]: {
    label: 'Superseded',
    code: 'SUPERSEDED',
    description: 'Replaced by a newer version while preserving immutable historical provenance.',
    tone: 'muted',
  },
  [WORKFLOW_STAGES.ARCHIVED]: {
    label: 'Archived',
    code: 'ARCHIVED',
    description: 'Retired from active guidance while retaining audit trail and source references.',
    tone: 'muted',
  },
});

export const ROLES = Object.freeze({
  CATALOGUE_CONTRIBUTOR: 'catalogue_contributor',
  AUTHORITY_STEWARD: 'authority_steward',
  SOURCE_VERIFIER: 'source_verifier',
  AMBIGUITY_REVIEWER: 'ambiguity_reviewer',
  ACCESSIBILITY_PRIVACY_REVIEWER: 'accessibility_privacy_reviewer',
  CATALOGUE_PUBLISHER: 'catalogue_publisher',
});

export const ROLE_DEFINITIONS = Object.freeze({
  [ROLES.CATALOGUE_CONTRIBUTOR]: {
    id: ROLES.CATALOGUE_CONTRIBUTOR,
    level: 1,
    handle: 'CAT-01',
    label: 'Catalogue Contributor',
    shortLabel: 'Contributor',
    description: 'Drafts candidate disclosure items and records-request guidance with candidate official HTTPS links.',
    canApproveGates: [],
    canPublish: false,
    canRaiseAmbiguity: true,
    canResolveAmbiguity: false,
    canEditConfig: false,
  },
  [ROLES.AUTHORITY_STEWARD]: {
    id: ROLES.AUTHORITY_STEWARD,
    level: 2,
    handle: 'PIO-MAP-02',
    label: 'Authority & Records Steward',
    shortLabel: 'Steward',
    description: 'Maintains holding-authority, PIO desk, FAA, and commission relationships. Cannot self-approve stewarded entries.',
    canApproveGates: ['authority_gate'],
    canPublish: false,
    canRaiseAmbiguity: true,
    canResolveAmbiguity: false,
    canEditConfig: false,
  },
  [ROLES.SOURCE_VERIFIER]: {
    id: ROLES.SOURCE_VERIFIER,
    level: 3,
    handle: 'REV-SRC-03',
    label: 'Official Source Verifier',
    shortLabel: 'Source Verifier',
    description: 'Verifies allowlisted .gov.in / .nic.in links, source dates, rule versions, and offline fallbacks.',
    canApproveGates: ['source_gate'],
    canPublish: false,
    canRaiseAmbiguity: true,
    canResolveAmbiguity: false,
    canEditConfig: false,
  },
  [ROLES.AMBIGUITY_REVIEWER]: {
    id: ROLES.AMBIGUITY_REVIEWER,
    level: 3,
    handle: 'REV-AMB-04',
    label: 'Ambiguity & Exemption Reviewer',
    shortLabel: 'Ambiguity Reviewer',
    description: 'Triages conflicting rules, jurisdiction overlaps, Section 8/9 exemption notes, and unresolved source gaps.',
    canApproveGates: ['ambiguity_gate'],
    canPublish: false,
    canRaiseAmbiguity: true,
    canResolveAmbiguity: true,
    canEditConfig: false,
  },
  [ROLES.ACCESSIBILITY_PRIVACY_REVIEWER]: {
    id: ROLES.ACCESSIBILITY_PRIVACY_REVIEWER,
    level: 4,
    handle: 'REV-A11Y-05',
    label: 'Accessibility & Privacy Reviewer',
    shortLabel: 'A11y/Privacy',
    description: 'Checks plain language, bilingual fidelity, privacy-by-design rules, and guidance-vs-decision disclaimers.',
    canApproveGates: ['privacy_accessibility_gate'],
    canPublish: false,
    canRaiseAmbiguity: true,
    canResolveAmbiguity: false,
    canEditConfig: false,
  },
  [ROLES.CATALOGUE_PUBLISHER]: {
    id: ROLES.CATALOGUE_PUBLISHER,
    level: 5,
    handle: 'PUB-06',
    label: 'Catalogue Publishing Steward',
    shortLabel: 'Publisher',
    description: 'Publishes verified informational guidance, accepts caveat-backed disclosures, manages jurisdiction policy, or archives/supersedes entries.',
    canApproveGates: ['publication_gate'],
    canPublish: true,
    canRaiseAmbiguity: true,
    canResolveAmbiguity: true,
    canEditConfig: true,
  },
});

export const ROLE_LIST = Object.freeze(Object.values(ROLE_DEFINITIONS));

export const DISCLOSURE_CLASSES = Object.freeze({
  PROACTIVE_SECTION_4: 'proactive_section_4',
  REQUEST_SECTION_6: 'request_section_6',
  CERTIFIED_EXTRACT: 'certified_extract',
  INSPECTION_SAMPLE: 'inspection_sample',
  ARCHIVAL_TRANSFER: 'archival_transfer',
});

export const DISCLOSURE_CLASS_META = Object.freeze({
  [DISCLOSURE_CLASSES.PROACTIVE_SECTION_4]: {
    id: DISCLOSURE_CLASSES.PROACTIVE_SECTION_4,
    label: 'Proactive Disclosure (Section 4)',
    shortLabel: 'Sec. 4 Proactive',
    badge: 'PROACTIVE',
    description: 'Information expected to be published suo motu by the public authority without waiting for an individual request.',
  },
  [DISCLOSURE_CLASSES.REQUEST_SECTION_6]: {
    id: DISCLOSURE_CLASSES.REQUEST_SECTION_6,
    label: 'Records Request Guidance (Section 6)',
    shortLabel: 'Sec. 6 Request',
    badge: 'REQUEST',
    description: 'Non-binding guidance for preparing a records request to the designated PIO desk on an official portal or office.',
  },
  [DISCLOSURE_CLASSES.CERTIFIED_EXTRACT]: {
    id: DISCLOSURE_CLASSES.CERTIFIED_EXTRACT,
    label: 'Certified Copy / Extract',
    shortLabel: 'Certified Extract',
    badge: 'EXTRACT',
    description: 'Guidance on locating official register extracts or certified copies held by custodial departments.',
  },
  [DISCLOSURE_CLASSES.INSPECTION_SAMPLE]: {
    id: DISCLOSURE_CLASSES.INSPECTION_SAMPLE,
    label: 'Inspection / Record Sample',
    shortLabel: 'Inspection',
    badge: 'INSPECTION',
    description: 'Guidance on requesting inspection of public works registers, files, or material samples as permitted by law.',
  },
  [DISCLOSURE_CLASSES.ARCHIVAL_TRANSFER]: {
    id: DISCLOSURE_CLASSES.ARCHIVAL_TRANSFER,
    label: 'Archival / Retention Transfer',
    shortLabel: 'Archival',
    badge: 'ARCHIVAL',
    description: 'Guidance on identifying whether older public records remain with the department or have moved to an archive.',
  },
});

export const JURISDICTION_TIERS = Object.freeze({
  CENTRAL: 'central',
  STATE: 'state',
  DISTRICT: 'district',
  LOCAL_BODY: 'local_body',
});

export const JURISDICTION_TIER_LIST = Object.freeze(Object.values(JURISDICTION_TIERS));

export const FRESHNESS_STATES = Object.freeze({
  VERIFIED: 'verified',
  OUTDATED: 'outdated',
  INCOMPLETE: 'incomplete',
  CONFLICTING: 'conflicting',
  UNAVAILABLE: 'unavailable',
});

export const FRESHNESS_BADGES = Object.freeze({
  [FRESHNESS_STATES.VERIFIED]: '[VERIFIED]',
  [FRESHNESS_STATES.OUTDATED]: '[OUTDATED]',
  [FRESHNESS_STATES.INCOMPLETE]: '[INCOMPLETE]',
  [FRESHNESS_STATES.CONFLICTING]: '[CONFLICT]',
  [FRESHNESS_STATES.UNAVAILABLE]: '[UNAVAILABLE]',
});

export const AMBIGUITY_TYPES = Object.freeze({
  CONFLICTING_CIRCULAR: 'conflicting_circular',
  JURISDICTION_OVERLAP: 'jurisdiction_overlap',
  EXEMPTION_UNCLEAR: 'exemption_unclear',
  AUTHORITY_ROUTING_UNCLEAR: 'authority_routing_unclear',
  SOURCE_GAP: 'source_gap',
  FEE_CHANNEL_VARIANT: 'fee_channel_variant',
});

export const AMBIGUITY_TYPE_LABELS = Object.freeze({
  [AMBIGUITY_TYPES.CONFLICTING_CIRCULAR]: 'Conflicting circular / rule order',
  [AMBIGUITY_TYPES.JURISDICTION_OVERLAP]: 'Overlapping authority jurisdiction',
  [AMBIGUITY_TYPES.EXEMPTION_UNCLEAR]: 'Unclear exemption reference (e.g., Sec. 8/9)',
  [AMBIGUITY_TYPES.AUTHORITY_ROUTING_UNCLEAR]: 'Unclear PIO / custodian routing',
  [AMBIGUITY_TYPES.SOURCE_GAP]: 'Incomplete or missing official source',
  [AMBIGUITY_TYPES.FEE_CHANNEL_VARIANT]: 'State/local fee or channel variation',
});

export const REVIEW_GATES = Object.freeze({
  AUTHORITY_GATE: 'authority_gate',
  SOURCE_GATE: 'source_gate',
  AMBIGUITY_GATE: 'ambiguity_gate',
  PRIVACY_ACCESSIBILITY_GATE: 'privacy_accessibility_gate',
});

export const GATE_META = Object.freeze({
  [REVIEW_GATES.AUTHORITY_GATE]: {
    id: REVIEW_GATES.AUTHORITY_GATE,
    label: 'Authority & Relationship Gate',
    requiredRole: ROLES.AUTHORITY_STEWARD,
  },
  [REVIEW_GATES.SOURCE_GATE]: {
    id: REVIEW_GATES.SOURCE_GATE,
    label: 'Official Source & Freshness Gate',
    requiredRole: ROLES.SOURCE_VERIFIER,
  },
  [REVIEW_GATES.AMBIGUITY_GATE]: {
    id: REVIEW_GATES.AMBIGUITY_GATE,
    label: 'Ambiguity Resolution Gate',
    requiredRole: ROLES.AMBIGUITY_REVIEWER,
  },
  [REVIEW_GATES.PRIVACY_ACCESSIBILITY_GATE]: {
    id: REVIEW_GATES.PRIVACY_ACCESSIBILITY_GATE,
    label: 'Accessibility & Privacy Gate',
    requiredRole: ROLES.ACCESSIBILITY_PRIVACY_REVIEWER,
  },
});

export const TRANSITION_RULES = Object.freeze({
  [WORKFLOW_STAGES.CATALOG_ENTRY]: [
    {
      to: WORKFLOW_STAGES.AUTHORITY_VERIFICATION,
      allowedRoles: [ROLES.CATALOGUE_CONTRIBUTOR, ROLES.AUTHORITY_STEWARD, ROLES.CATALOGUE_PUBLISHER],
      label: 'Send to Authority Verification',
    },
    {
      to: WORKFLOW_STAGES.ARCHIVED,
      allowedRoles: [ROLES.CATALOGUE_PUBLISHER],
      label: 'Archive Draft',
    },
  ],
  [WORKFLOW_STAGES.AUTHORITY_VERIFICATION]: [
    {
      to: WORKFLOW_STAGES.SOURCE_PROVENANCE_CHECK,
      allowedRoles: [ROLES.AUTHORITY_STEWARD, ROLES.CATALOGUE_PUBLISHER],
      label: 'Advance to Source Provenance Check',
    },
    {
      to: WORKFLOW_STAGES.AMBIGUITY_REVIEW,
      allowedRoles: Object.values(ROLES),
      label: 'Place on Ambiguity Hold',
    },
    {
      to: WORKFLOW_STAGES.CHANGES_REQUESTED,
      allowedRoles: [ROLES.AUTHORITY_STEWARD, ROLES.SOURCE_VERIFIER, ROLES.CATALOGUE_PUBLISHER],
      label: 'Request Changes',
    },
  ],
  [WORKFLOW_STAGES.SOURCE_PROVENANCE_CHECK]: [
    {
      to: WORKFLOW_STAGES.DISCLOSURE_READY,
      allowedRoles: [ROLES.SOURCE_VERIFIER, ROLES.ACCESSIBILITY_PRIVACY_REVIEWER, ROLES.CATALOGUE_PUBLISHER],
      label: 'Mark Disclosure Guidance Ready',
    },
    {
      to: WORKFLOW_STAGES.AMBIGUITY_REVIEW,
      allowedRoles: Object.values(ROLES),
      label: 'Place on Ambiguity Hold',
    },
    {
      to: WORKFLOW_STAGES.CHANGES_REQUESTED,
      allowedRoles: [ROLES.SOURCE_VERIFIER, ROLES.ACCESSIBILITY_PRIVACY_REVIEWER, ROLES.CATALOGUE_PUBLISHER],
      label: 'Request Changes',
    },
  ],
  [WORKFLOW_STAGES.AMBIGUITY_REVIEW]: [
    {
      to: WORKFLOW_STAGES.SOURCE_PROVENANCE_CHECK,
      allowedRoles: [ROLES.AMBIGUITY_REVIEWER, ROLES.CATALOGUE_PUBLISHER],
      label: 'Return to Source Check',
    },
    {
      to: WORKFLOW_STAGES.AUTHORITY_VERIFICATION,
      allowedRoles: [ROLES.AMBIGUITY_REVIEWER, ROLES.CATALOGUE_PUBLISHER],
      label: 'Return to Authority Check',
    },
    {
      to: WORKFLOW_STAGES.DISCLOSURE_READY,
      allowedRoles: [ROLES.AMBIGUITY_REVIEWER, ROLES.CATALOGUE_PUBLISHER],
      label: 'Clear Hold to Ready (with Resolution/Caveat)',
    },
    {
      to: WORKFLOW_STAGES.CHANGES_REQUESTED,
      allowedRoles: [ROLES.AMBIGUITY_REVIEWER, ROLES.CATALOGUE_PUBLISHER],
      label: 'Request Changes',
    },
  ],
  [WORKFLOW_STAGES.DISCLOSURE_READY]: [
    {
      to: WORKFLOW_STAGES.PUBLISHED_CATALOGUE,
      allowedRoles: [ROLES.CATALOGUE_PUBLISHER],
      label: 'Publish to Informational Catalogue',
    },
    {
      to: WORKFLOW_STAGES.AMBIGUITY_REVIEW,
      allowedRoles: Object.values(ROLES),
      label: 'Place on Ambiguity Hold',
    },
    {
      to: WORKFLOW_STAGES.CHANGES_REQUESTED,
      allowedRoles: [ROLES.ACCESSIBILITY_PRIVACY_REVIEWER, ROLES.CATALOGUE_PUBLISHER],
      label: 'Request Changes',
    },
  ],
  [WORKFLOW_STAGES.PUBLISHED_CATALOGUE]: [
    {
      to: WORKFLOW_STAGES.AMBIGUITY_REVIEW,
      allowedRoles: Object.values(ROLES),
      label: 'Hold for Ambiguity Review',
    },
    {
      to: WORKFLOW_STAGES.CATALOG_ENTRY,
      allowedRoles: [ROLES.AUTHORITY_STEWARD, ROLES.CATALOGUE_PUBLISHER],
      label: 'Open Revision Draft',
    },
    {
      to: WORKFLOW_STAGES.SUPERSEDED,
      allowedRoles: [ROLES.CATALOGUE_PUBLISHER],
      label: 'Mark Superseded',
    },
    {
      to: WORKFLOW_STAGES.ARCHIVED,
      allowedRoles: [ROLES.CATALOGUE_PUBLISHER],
      label: 'Archive Entry',
    },
  ],
  [WORKFLOW_STAGES.CHANGES_REQUESTED]: [
    {
      to: WORKFLOW_STAGES.CATALOG_ENTRY,
      allowedRoles: [ROLES.CATALOGUE_CONTRIBUTOR, ROLES.AUTHORITY_STEWARD, ROLES.CATALOGUE_PUBLISHER],
      label: 'Revise Draft',
    },
    {
      to: WORKFLOW_STAGES.AUTHORITY_VERIFICATION,
      allowedRoles: [ROLES.CATALOGUE_CONTRIBUTOR, ROLES.AUTHORITY_STEWARD, ROLES.CATALOGUE_PUBLISHER],
      label: 'Resubmit to Authority Verification',
    },
  ],
  [WORKFLOW_STAGES.SUPERSEDED]: [
    {
      to: WORKFLOW_STAGES.ARCHIVED,
      allowedRoles: [ROLES.CATALOGUE_PUBLISHER],
      label: 'Archive Superseded Entry',
    },
  ],
  [WORKFLOW_STAGES.ARCHIVED]: [
    {
      to: WORKFLOW_STAGES.CATALOG_ENTRY,
      allowedRoles: [ROLES.CATALOGUE_PUBLISHER],
      label: 'Reopen as New Draft',
    },
  ],
});

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  'outdated_url',
  'authority_change',
  'source_date_error',
  'conflicting_circular',
  'exemption_clarification',
  'accessibility_issue',
  'privacy_concern',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates a strict calendar ISO date (`YYYY-MM-DD`).
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const parsed = new Date(`${trimmed}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === trimmed;
}

/**
 * Validates a jurisdiction configuration profile.
 * @param {object} profile
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateJurisdictionConfig(profile) {
  const errors = [];
  if (!profile || typeof profile !== 'object') {
    return { valid: false, errors: ['Jurisdiction profile must be an object.'] };
  }
  if (!JURISDICTION_TIER_LIST.includes(profile.id)) {
    errors.push(`Unknown jurisdiction tier: ${String(profile.id)}.`);
  }
  if (typeof profile.label !== 'string' || profile.label.trim().length < 3) {
    errors.push('Jurisdiction label must be at least 3 characters.');
  }
  const freshness = Number(profile.maxFreshnessDays);
  if (!Number.isInteger(freshness) || freshness < 30 || freshness > 365) {
    errors.push('Freshness threshold must be an integer between 30 and 365 days.');
  }
  const responseDays = Number(profile.referenceResponseDays);
  if (!Number.isInteger(responseDays) || responseDays < 1 || responseDays > 90) {
    errors.push('Reference response window must be an integer between 1 and 90 days.');
  }
  if (typeof profile.oversightBody !== 'string' || profile.oversightBody.trim().length < 3) {
    errors.push('Oversight body description is required.');
  }
  if (typeof profile.offlineChannelNote !== 'string' || profile.offlineChannelNote.trim().length < 8) {
    errors.push('Offline fallback channel note must be at least 8 characters.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a catalogue record structure (caller should pass URL validator to keep schema pure).
 * @param {object} record
 * @param {{ isOfficialUrl?: (url: string) => boolean }} [options]
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateCatalogueRecord(record, options = {}) {
  const errors = [];
  const checkUrl =
    typeof options.isOfficialUrl === 'function'
      ? options.isOfficialUrl
      : (url) => typeof url === 'string' && url.startsWith('https://');

  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Catalogue record must be an object.'] };
  }
  if (typeof record.id !== 'string' || record.id.trim().length < 3) {
    errors.push('Record ID must be at least 3 characters.');
  }
  if (typeof record.title !== 'string' || record.title.trim().length < 5) {
    errors.push('Record title must be at least 5 characters.');
  }
  if (!JURISDICTION_TIER_LIST.includes(record.jurisdictionTier)) {
    errors.push(`Invalid jurisdiction tier: ${String(record.jurisdictionTier)}.`);
  }
  if (!Object.values(DISCLOSURE_CLASSES).includes(record.disclosureClass)) {
    errors.push(`Invalid disclosure class: ${String(record.disclosureClass)}.`);
  }
  if (!WORKFLOW_STAGE_LIST.includes(record.stage)) {
    errors.push(`Invalid workflow stage: ${String(record.stage)}.`);
  }
  if (!record.authority || typeof record.authority !== 'object') {
    errors.push('Authority relationship metadata is required.');
  } else {
    if (!record.authority.holdingAuthority || record.authority.holdingAuthority.trim().length < 3) {
      errors.push('Holding public authority is required.');
    }
    if (!record.authority.nodalOffice || record.authority.nodalOffice.trim().length < 3) {
      errors.push('Nodal PIO / records office role title is required.');
    }
    if (!record.authority.firstAppellateAuthority || record.authority.firstAppellateAuthority.trim().length < 3) {
      errors.push('First Appellate Authority office title is required.');
    }
    if (!record.authority.oversightCommission || record.authority.oversightCommission.trim().length < 3) {
      errors.push('Oversight commission / archive body is required.');
    }
  }
  if (!Array.isArray(record.sources) || record.sources.length === 0) {
    errors.push('At least one official source entry is required.');
  } else {
    record.sources.forEach((src, idx) => {
      if (!src || typeof src !== 'object') {
        errors.push(`Source #${idx + 1} must be an object.`);
        return;
      }
      if (!src.authority || src.authority.trim().length < 3) {
        errors.push(`Source #${idx + 1} requires an issuing authority.`);
      }
      if (!checkUrl(src.sourceUrl)) {
        errors.push(`Source #${idx + 1} URL must be an allowlisted HTTPS .gov.in or .nic.in link.`);
      }
      if (!isValidIsoDate(src.sourceDate)) {
        errors.push(`Source #${idx + 1} requires a valid ISO sourceDate (YYYY-MM-DD).`);
      }
      if (!isValidIsoDate(src.lastVerifiedAt)) {
        errors.push(`Source #${idx + 1} requires a valid ISO lastVerifiedAt (YYYY-MM-DD).`);
      }
      if (!Object.values(FRESHNESS_STATES).includes(src.freshnessState)) {
        errors.push(`Source #${idx + 1} has invalid freshnessState: ${String(src.freshnessState)}.`);
      }
      if (!['official_reference', 'illustrative_demo'].includes(src.dataKind)) {
        errors.push(`Source #${idx + 1} dataKind must be official_reference or illustrative_demo.`);
      }
    });
  }
  return { valid: errors.length === 0, errors };
}
