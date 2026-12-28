/**
 * @file schema.js
 * @description Versioned domain schema, validation, status-transition rules,
 * confidentiality policy boundaries, and forward/rollback schema migrations
 * for the Public Government College Anti-Ragging Complaint Process and
 * Support Referral Navigator (#5235).
 */

import { safeHttpUrl } from '../../utils/safeContent.js';

export const ANTI_RAGGING_SCHEMA_VERSION = '1.1.0';
export const ANTI_RAGGING_CATALOG_VERSION = '2026-12-28.1';
export const SUPPORTED_SCHEMA_VERSIONS = Object.freeze(['1.0.0', '1.1.0']);

export const NON_GOVERNMENT_PORTAL_NOTICE =
  'Civic Help Setu is an independent, non-governmental civic information navigator. It does NOT submit anti-ragging complaints, verify allegations, grant protection orders, or guarantee disciplinary or legal outcomes.';

export const NO_INCIDENT_PUBLISHING_NOTICE =
  'Privacy & Safety Guard: Never enter student names, accused names, hostel room numbers, Aadhaar/PAN, phone numbers, personal emails, OTPs, passwords, or sensitive incident narratives. Civic Help Setu never publishes incident details.';

export const JURISDICTION_TIERS = Object.freeze([
  'central',
  'state',
  'district',
  'institutional',
]);

export const JURISDICTION_TIER_LABELS = Object.freeze({
  central: 'Central / Statutory Regulator',
  state: 'State / UT Higher Education & Police',
  district: 'District Administration & DLSA / Police',
  institutional: 'Government College / Affiliating University',
});

export const AUTHORITY_TYPES = Object.freeze([
  'emergency_dispatch',
  'ugc_regulator',
  'state_higher_education',
  'university_body',
  'college_committee',
  'legal_aid',
  'mental_health',
]);

export const RECORD_TYPES = Object.freeze([
  'emergency_channel',
  'institutional_contact',
  'statutory_regulation',
  'reporting_channel',
  'support_referral',
  'circular_amendment',
  'process_stage',
]);

export const CONTENT_LAYERS = Object.freeze([
  'official_verified',
  'explanatory_guidance',
  'unverified_observation',
]);

export const RECORD_STATUSES = Object.freeze([
  'verified',
  'amended',
  'stale',
  'conflicting',
  'incomplete',
  'superseded',
  'unavailable',
  'retired',
]);

export const RELATIONSHIP_TYPES = Object.freeze([
  'amends',
  'amended_by',
  'refers_to',
  'follows_up',
  'supersedes',
  'superseded_by',
  'parent_regulator',
]);

export const FRESHNESS_THRESHOLDS_DAYS = Object.freeze({
  emergency_channel: 90,
  institutional_contact: 90,
  reporting_channel: 120,
  support_referral: 120,
  circular_amendment: 180,
  statutory_regulation: 365,
  process_stage: 180,
});

export const INTENDED_USERS = Object.freeze([
  {
    id: 'affected_student',
    label: 'Affected Government College Student / Fresher',
    description: 'Seeking immediate safety, confidential reporting options, hostel separation, or counselling.',
  },
  {
    id: 'parent_guardian',
    label: 'Parent or Legal Guardian',
    description: 'Filing a complaint on behalf of a student, preserving acknowledgements, or escalating delays.',
  },
  {
    id: 'hostel_bystander',
    label: 'Fellow Student / Hostel Resident / Witness',
    description: 'Checking how to submit an anonymous vigilance tip or reach support services safely.',
  },
  {
    id: 'faculty_warden_nodal',
    label: 'Faculty, Warden, or Anti-Ragging Squad Member',
    description: 'Confirming statutory 24-hour FIR obligations, CCTV preservation, and Regulation 9 stages.',
  },
]);

export const WORKFLOW_STATES = Object.freeze({
  not_started: {
    id: 'not_started',
    label: 'Not Started',
    plainLanguage: 'You have not yet checked whether anyone is in immediate physical danger.',
    nextAction: 'Run the immediate safety check first: confirm physical safety and locate emergency contacts.',
    allowedNext: ['safety_triaged'],
  },
  safety_triaged: {
    id: 'safety_triaged',
    label: 'Safety Checked',
    plainLanguage: 'Immediate physical and medical risk has been assessed.',
    nextAction: 'Verify the official Anti-Ragging Committee, National Helpline, or emergency channel for your college.',
    allowedNext: ['emergency_dispatched_externally', 'channel_verified', 'incomplete_fallback_routed'],
  },
  emergency_dispatched_externally: {
    id: 'emergency_dispatched_externally',
    label: 'Emergency Guidance Opened',
    plainLanguage: 'You viewed immediate emergency channels (112 / 108 / 1800-180-5522) for urgent physical safety.',
    nextAction: 'Once physically safe, verify your college or university channel to preserve CCTV and file a formal follow-up.',
    allowedNext: ['channel_verified', 'incomplete_fallback_routed'],
  },
  channel_verified: {
    id: 'channel_verified',
    label: 'Official Channel Verified',
    plainLanguage: 'You identified a verified institutional or regulatory reporting route with dated provenance.',
    nextAction: 'Choose a supported confidentiality option and review the optional private preparation checklist.',
    allowedNext: ['checklist_prepared', 'incomplete_fallback_routed'],
  },
  incomplete_fallback_routed: {
    id: 'incomplete_fallback_routed',
    label: 'Fallback Route Active (Incomplete College Record)',
    plainLanguage: 'Direct college-desk details are missing or stale, so national and affiliating-university fallback channels are active.',
    nextAction: 'Use the 24x7 National Anti-Ragging Helpline (1800-180-5522) or State Higher Education portal and flag the missing college contact.',
    allowedNext: ['checklist_prepared'],
  },
  checklist_prepared: {
    id: 'checklist_prepared',
    label: 'Private Preparation Ready',
    plainLanguage: 'Your local checklist and sanitized file notes are ready on this device only (nothing was uploaded).',
    nextAction: 'Confirm the external official handoff link; remember Civic Help Setu does not submit complaints.',
    allowedNext: ['ready_for_official_handoff'],
  },
  ready_for_official_handoff: {
    id: 'ready_for_official_handoff',
    label: 'Ready for External Official Submission',
    plainLanguage: 'You have the verified portal/helpline details and preparation checklist ready to submit externally.',
    nextAction: 'Open the official government or college portal externally and save your official docket number.',
    allowedNext: ['handoff_recorded_externally'],
  },
  handoff_recorded_externally: {
    id: 'handoff_recorded_externally',
    label: 'Submitted Externally (Tracking Docket)',
    plainLanguage: 'You noted that you contacted an official channel externally (not verified by Civic Help Setu).',
    nextAction: 'Set a local reminder for the 24-hour FIR check or Squad inquiry, or plan regulatory escalation if delayed.',
    allowedNext: ['escalation_planned', 'closed_or_resolved'],
  },
  escalation_planned: {
    id: 'escalation_planned',
    label: 'Escalation Route Prepared',
    plainLanguage: 'You prepared escalation references for UGC e-Samadhaan, affiliating university Ombudsperson, or police.',
    nextAction: 'Submit the saved docket ID through the official escalation portal externally.',
    allowedNext: ['closed_or_resolved'],
  },
  closed_or_resolved: {
    id: 'closed_or_resolved',
    label: 'Follow-Up Complete (Local Tracker Closed)',
    plainLanguage: 'Local navigation steps are marked finished on this device.',
    nextAction: 'Clear your local draft if using a shared device, or export a redacted checklist summary.',
    allowedNext: ['not_started'],
  },
});

export const ALLOWED_RECORD_TRANSITIONS = Object.freeze({
  verified: ['amended', 'stale', 'conflicting', 'incomplete', 'superseded', 'unavailable', 'retired'],
  amended: ['verified', 'stale', 'conflicting', 'superseded', 'unavailable', 'retired'],
  stale: ['verified', 'amended', 'conflicting', 'superseded', 'unavailable', 'retired'],
  conflicting: ['verified', 'amended', 'stale', 'superseded', 'retired'],
  incomplete: ['verified', 'amended', 'stale', 'conflicting', 'unavailable', 'retired'],
  superseded: ['retired'],
  unavailable: ['verified', 'amended', 'incomplete', 'superseded', 'retired'],
  retired: ['verified'],
});

export const CONFIDENTIALITY_POLICIES = Object.freeze([
  {
    id: 'confidential_identity_protected',
    title: 'Confidential / Identity-Protected Institutional Complaint',
    supportedByPolicy: true,
    policyBasis: 'UGC Regulations on Curbing the Menace of Ragging in Higher Educational Institutions, 2009 (Reg. 6, 7) & National Helpline Protocol',
    sourceUrl: 'https://www.antiragging.in/',
    publicationDate: '2009-07-04',
    lastVerifiedDate: '2026-12-20',
    whoCanUse: ['Affected student', 'Parent / guardian', 'Witness or faculty member'],
    howIdentityIsHandled:
      'Your identity is recorded by the National Anti-Ragging Helpline / Head of Institution for inquiry verification and interim safety, while requesting non-disclosure to accused students during preliminary Squad inspection.',
    limitations:
      'Absolute anonymity is not guaranteed if formal disciplinary cross-examination or police criminal trial testimony is later required. Always request written confirmation of identity protection and interim hostel separation.',
  },
  {
    id: 'parent_or_guardian_filing',
    title: 'Parent, Guardian, or Third-Party Representative Filing',
    supportedByPolicy: true,
    policyBasis: 'UGC Regulations, 2009 — Cognizance of complaints from parents, guardians, or any third party',
    sourceUrl: 'https://www.ugc.gov.in/',
    publicationDate: '2009-07-04',
    lastVerifiedDate: '2026-12-20',
    whoCanUse: ['Parent / legal guardian', 'Relative', 'Warden / faculty / fellow student'],
    howIdentityIsHandled:
      'Allows a parent or representative to trigger official action without forcing an intimidated fresher to appear alone before senior students or hostel staff.',
    limitations:
      'The institution must still verify the student’s physical safety and obtain corroboration; coordinate safe communication times with the student.',
  },
  {
    id: 'anonymous_vigilance_tip',
    title: 'Anonymous Information / Surprise Inspection Tip',
    supportedByPolicy: true,
    policyBasis: 'UGC Anti-Ragging Helpline & Anti-Ragging Squad Preventive Duty (Reg. 6.3(c))',
    sourceUrl: 'https://www.antiragging.in/',
    publicationDate: '2009-07-04',
    lastVerifiedDate: '2026-12-20',
    whoCanUse: ['Any student, fresher, hostel resident, or bystander'],
    howIdentityIsHandled:
      'Supports sharing campus/hostel risk patterns without revealing your name so the Anti-Ragging Squad can conduct unannounced hostel or campus inspections.',
    limitations:
      'Supported ONLY for triggering preventive checks and Squad spot inquiries. Individual disciplinary rustication or criminal prosecution usually cannot rest solely on an uncorroborated anonymous tip.',
  },
  {
    id: 'direct_police_fir',
    title: 'Direct Police Emergency / Criminal FIR & Medico-Legal Case',
    supportedByPolicy: false,
    policyBasis: 'ERSS 112 / Bharatiya Nagarik Suraksha Sanhita (BNSS) & UGC 24-Hour FIR Mandate (Reg. 7)',
    sourceUrl: 'https://112.gov.in/',
    publicationDate: '2019-02-19',
    lastVerifiedDate: '2026-12-20',
    whoCanUse: ['Affected student', 'Parent / guardian', 'Head of Institution (mandatory within 24h for cognizable offences)'],
    howIdentityIsHandled:
      'NOT anonymous: a formal police FIR or hospital Medico-Legal Case (MLC) requires an identifiable informant/victim. You may still request police protection against intimidation.',
    limitations:
      'Use 112 immediately for physical assault, wrongful confinement, extortion, or acute threats regardless of campus hours.',
  },
]);

export function isValidIsoCalendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) return false;
  const trimmed = value.trim();
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    Number.isFinite(dt.getTime()) &&
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function canTransitionWorkflowState(fromState, toState) {
  if (!fromState || !toState) return false;
  if (fromState === toState) return true;
  const def = WORKFLOW_STATES[fromState];
  if (!def || !WORKFLOW_STATES[toState]) return false;
  return def.allowedNext.includes(toState);
}

export function canTransitionRecordStatus(fromStatus, toStatus) {
  if (!fromStatus || !toStatus) return false;
  if (fromStatus === toStatus) return true;
  const allowed = ALLOWED_RECORD_TRANSITIONS[fromStatus];
  return Array.isArray(allowed) && allowed.includes(toStatus);
}

/**
 * Validates a single versioned anti-ragging record including required fields,
 * calendar dates, HTTPS provenance, content-layer distinction, and relationships.
 */
export function validateAntiRaggingRecord(record, knownIds = null) {
  const errors = [];
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { valid: false, errors: ['Record must be a plain object.'] };
  }

  if (typeof record.id !== 'string' || !/^[a-z0-9][a-z0-9-]{2,80}$/.test(record.id)) {
    errors.push('id must be a lowercase kebab-case identifier (3-81 chars).');
  }
  if (typeof record.title !== 'string' || record.title.trim().length < 4) {
    errors.push('title is required (minimum 4 characters).');
  }
  if (!record.jurisdiction || typeof record.jurisdiction !== 'object') {
    errors.push('jurisdiction object is required.');
  } else {
    if (!JURISDICTION_TIERS.includes(record.jurisdiction.tier)) {
      errors.push(`jurisdiction.tier must be one of: ${JURISDICTION_TIERS.join(', ')}.`);
    }
    if (typeof record.jurisdiction.stateCode !== 'string' || !record.jurisdiction.stateCode.trim()) {
      errors.push('jurisdiction.stateCode is required (use IN for Central/National).');
    }
    if (typeof record.jurisdiction.locality !== 'string' || !record.jurisdiction.locality.trim()) {
      errors.push('jurisdiction.locality is required.');
    }
  }
  if (typeof record.responsibleAuthority !== 'string' || !record.responsibleAuthority.trim()) {
    errors.push('responsibleAuthority is required.');
  }
  if (!AUTHORITY_TYPES.includes(record.authorityType)) {
    errors.push(`authorityType must be one of: ${AUTHORITY_TYPES.join(', ')}.`);
  }
  if (!RECORD_TYPES.includes(record.recordType)) {
    errors.push(`recordType must be one of: ${RECORD_TYPES.join(', ')}.`);
  }
  if (!CONTENT_LAYERS.includes(record.contentLayer)) {
    errors.push(`contentLayer must be one of: ${CONTENT_LAYERS.join(', ')}.`);
  }
  if (!RECORD_STATUSES.includes(record.status)) {
    errors.push(`status must be one of: ${RECORD_STATUSES.join(', ')}.`);
  }

  // Provenance URL rule: must be safe HTTPS unless status is unavailable/incomplete with explicit reason.
  if (record.sourceUrl !== null && record.sourceUrl !== undefined && record.sourceUrl !== '') {
    const safeUrl = safeHttpUrl(record.sourceUrl);
    if (!safeUrl || !safeUrl.startsWith('https://')) {
      errors.push('sourceUrl must be a valid HTTPS URL with no embedded credentials.');
    }
  } else if (record.status !== 'unavailable' && record.contentLayer !== 'unverified_observation') {
    errors.push('sourceUrl is required for non-unavailable official or explanatory records.');
  }

  if (record.publicationDate !== null && record.publicationDate !== undefined && record.publicationDate !== '') {
    if (!isValidIsoCalendarDate(record.publicationDate)) {
      errors.push('publicationDate must be null or a valid YYYY-MM-DD calendar date.');
    }
  }

  if (!record.lastVerifiedDate || !isValidIsoCalendarDate(record.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be a valid YYYY-MM-DD calendar date.');
  }

  if (
    record.publicationDate &&
    record.lastVerifiedDate &&
    isValidIsoCalendarDate(record.publicationDate) &&
    isValidIsoCalendarDate(record.lastVerifiedDate) &&
    record.lastVerifiedDate < record.publicationDate
  ) {
    errors.push('lastVerifiedDate cannot precede publicationDate.');
  }

  if (record.version !== undefined && (!Number.isInteger(record.version) || record.version < 1)) {
    errors.push('version must be an integer >= 1.');
  }

  if (record.relationships !== undefined) {
    if (!Array.isArray(record.relationships)) {
      errors.push('relationships must be an array.');
    } else {
      for (const [idx, rel] of record.relationships.entries()) {
        if (!rel || typeof rel !== 'object') {
          errors.push(`relationships[${idx}] must be an object.`);
          continue;
        }
        if (!RELATIONSHIP_TYPES.includes(rel.type)) {
          errors.push(`relationships[${idx}].type "${rel.type}" is invalid.`);
        }
        if (typeof rel.targetId !== 'string' || !rel.targetId.trim()) {
          errors.push(`relationships[${idx}].targetId is required.`);
        } else if (rel.targetId === record.id) {
          errors.push(`relationships[${idx}].targetId cannot reference itself.`);
        } else if (knownIds instanceof Set && !knownIds.has(rel.targetId)) {
          errors.push(`relationships[${idx}].targetId "${rel.targetId}" does not resolve to any record.`);
        }
      }
    }
  }

  if (Array.isArray(record.versionHistory)) {
    for (const [idx, entry] of record.versionHistory.entries()) {
      if (!entry || !Number.isInteger(entry.version) || entry.version < 1) {
        errors.push(`versionHistory[${idx}].version must be an integer >= 1.`);
      }
      if (!entry?.effectiveDate || !isValidIsoCalendarDate(entry.effectiveDate)) {
        errors.push(`versionHistory[${idx}].effectiveDate must be a valid YYYY-MM-DD date.`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Forward migration from local draft schema v1.0.0 -> v1.1.0.
 */
export function migrateDraftToV110(draft) {
  const base = draft && typeof draft === 'object' && !Array.isArray(draft) ? draft : {};
  return {
    schemaVersion: '1.1.0',
    workflowState: WORKFLOW_STATES[base.workflowState] ? base.workflowState : 'not_started',
    selectedRole: typeof base.selectedRole === 'string' ? base.selectedRole : 'affected_student',
    selectedStateCode: typeof base.selectedStateCode === 'string' ? base.selectedStateCode : 'ALL',
    selectedInstitutionId: typeof base.selectedInstitutionId === 'string' ? base.selectedInstitutionId : '',
    confidentialityChoice:
      typeof base.confidentialityChoice === 'string' ? base.confidentialityChoice : 'confidential_identity_protected',
    checkedIds: Array.isArray(base.checkedIds) ? [...new Set(base.checkedIds)] : [],
    userReminders: Array.isArray(base.userReminders) ? base.userReminders : [],
    evidenceInventory: Array.isArray(base.evidenceInventory) ? base.evidenceInventory : [],
    externalHandoffs: Array.isArray(base.externalHandoffs) ? base.externalHandoffs : [],
    privateChecklistNotes: typeof base.privateChecklistNotes === 'string' ? base.privateChecklistNotes : '',
    userReviewConfirmed: Boolean(base.userReviewConfirmed),
    updatedAt: typeof base.updatedAt === 'string' ? base.updatedAt : null,
  };
}

/**
 * Safe rollback from v1.1.0 -> v1.0.0 preserving core checklist and notes.
 */
export function rollbackDraftToV100(draft) {
  const base = draft && typeof draft === 'object' && !Array.isArray(draft) ? draft : {};
  return {
    schemaVersion: '1.0.0',
    workflowState: typeof base.workflowState === 'string' ? base.workflowState : 'not_started',
    selectedStateCode: typeof base.selectedStateCode === 'string' ? base.selectedStateCode : 'ALL',
    checkedIds: Array.isArray(base.checkedIds) ? [...base.checkedIds] : [],
    privateChecklistNotes: typeof base.privateChecklistNotes === 'string' ? base.privateChecklistNotes : '',
    updatedAt: typeof base.updatedAt === 'string' ? base.updatedAt : null,
  };
}
