/**
 * @file schema.js
 * @description Versioned data model, workflow stages, role permissions,
 * authority relationship taxonomy, and pure validation utilities for:
 * Issue #7500 — Apprenticeship workplace safety complaint and authority navigator.
 *
 * Strictly separates informational guidance inside Civic Help Setu from
 * official statutory decisions or external submissions.
 */

export const SCHEMA_VERSION = '1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-29';
export const MAX_VERSION_HISTORY_ENTRIES = 50;
export const MAX_AMBIGUITY_ITEMS = 40;
export const MAX_NOTES_LENGTH = 800;

/**
 * Explicit boundary classifications separating guidance from official decisions.
 */
export const DECISION_BOUNDARY = Object.freeze({
  INFORMATIONAL_GUIDANCE: 'informational_guidance',
  PREPARATION_CHECKLIST: 'preparation_checklist',
  REVIEWER_TRIAGE_NOTE: 'reviewer_triage_note',
  EXTERNAL_OFFICIAL_SUBMISSION: 'external_official_submission',
  OFFICIAL_AUTHORITY_DECISION: 'official_authority_decision',
});

export const BOUNDARY_LABELS = Object.freeze({
  [DECISION_BOUNDARY.INFORMATIONAL_GUIDANCE]: {
    label: 'Informational guidance only',
    description:
      'Generated locally by this navigator to explain possible pathways. Not a legal opinion, safety certification, or official finding.',
  },
  [DECISION_BOUNDARY.PREPARATION_CHECKLIST]: {
    label: 'Preparation checklist',
    description:
      'Local readiness reminders. No files, credentials, or complaints are uploaded or transmitted from this browser.',
  },
  [DECISION_BOUNDARY.REVIEWER_TRIAGE_NOTE]: {
    label: 'Reviewer triage note',
    description:
      'Internal ambiguity-resolution note recorded by a trained reviewer or steward. Does not bind any public authority.',
  },
  [DECISION_BOUNDARY.EXTERNAL_OFFICIAL_SUBMISSION]: {
    label: 'External official submission',
    description:
      'Must be filed directly by the apprentice (or authorized representative) on the verified official government portal or office.',
  },
  [DECISION_BOUNDARY.OFFICIAL_AUTHORITY_DECISION]: {
    label: 'Official authority decision',
    description:
      'Only statutory authorities (e.g., Apprenticeship Adviser, Factory/Mines Inspectorate, Labour Department, ICC) issue binding orders.',
  },
});

/**
 * Governed 8-stage workflow for workplace safety complaint preparation & navigation.
 */
export const WORKFLOW_STAGES = Object.freeze([
  {
    id: 'intake_safety_triage',
    order: 1,
    title: 'Safety Triage & Case Facts',
    shortTitle: 'Safety Triage',
    boundary: DECISION_BOUNDARY.INFORMATIONAL_GUIDANCE,
    description:
      'Check for immediate danger, medical urgency, or retaliation risk using non-sensitive facts only.',
    allowedRoles: ['apprentice_reporter', 'support_facilitator', 'case_reviewer', 'source_steward'],
    nextStages: ['jurisdiction_authority_mapping'],
  },
  {
    id: 'jurisdiction_authority_mapping',
    order: 2,
    title: 'Jurisdiction & Authority Mapping',
    shortTitle: 'Authorities',
    boundary: DECISION_BOUNDARY.INFORMATIONAL_GUIDANCE,
    description:
      'Resolve applicable Central, State, sector (factory/mine/service), and apprenticeship scheme relationships.',
    allowedRoles: ['apprentice_reporter', 'support_facilitator', 'case_reviewer', 'source_steward'],
    nextStages: ['guidance_boundary_check', 'ambiguity_review'],
  },
  {
    id: 'guidance_boundary_check',
    order: 3,
    title: 'Guidance Boundary & Source Check',
    shortTitle: 'Boundary Check',
    boundary: DECISION_BOUNDARY.INFORMATIONAL_GUIDANCE,
    description:
      'Verify official source dates, transition uncertainties, and confirm this tool is not an official complaint filing.',
    allowedRoles: ['apprentice_reporter', 'support_facilitator', 'case_reviewer', 'source_steward'],
    nextStages: ['evidence_readiness', 'ambiguity_review'],
  },
  {
    id: 'evidence_readiness',
    order: 4,
    title: 'Privacy-Safe Evidence Readiness',
    shortTitle: 'Readiness',
    boundary: DECISION_BOUNDARY.PREPARATION_CHECKLIST,
    description:
      'Track what records to keep offline in your own folder. Zero file uploads or identity credentials collected.',
    allowedRoles: ['apprentice_reporter', 'support_facilitator', 'case_reviewer', 'source_steward'],
    nextStages: ['ambiguity_review', 'official_handoff'],
  },
  {
    id: 'ambiguity_review',
    order: 5,
    title: 'Ambiguity Review & Triage',
    shortTitle: 'Ambiguity Review',
    boundary: DECISION_BOUNDARY.REVIEWER_TRIAGE_NOTE,
    description:
      'Trained reviewer resolves or escalates overlapping jurisdiction, stale source, or statutory transition ambiguities.',
    allowedRoles: ['case_reviewer', 'source_steward', 'apprenticeship_adviser', 'safety_inspectorate_officer'],
    nextStages: ['official_handoff', 'evidence_readiness'],
  },
  {
    id: 'official_handoff',
    order: 6,
    title: 'External Official Portal Handoff',
    shortTitle: 'Official Handoff',
    boundary: DECISION_BOUNDARY.EXTERNAL_OFFICIAL_SUBMISSION,
    requiresNoBlockingAmbiguities: true,
    description:
      'Proceed directly to verified official HTTPS government portals or district offices. Blocked while blocking ambiguities remain open.',
    allowedRoles: ['apprentice_reporter', 'support_facilitator', 'case_reviewer', 'source_steward'],
    nextStages: ['followup_escalation'],
  },
  {
    id: 'followup_escalation',
    order: 7,
    title: 'Follow-Up & Safe Escalation',
    shortTitle: 'Follow-Up',
    boundary: DECISION_BOUNDARY.OFFICIAL_AUTHORITY_DECISION,
    description:
      'Track non-sensitive process milestones and review official escalation tiers if no response arrives within indicative timelines.',
    allowedRoles: ['apprentice_reporter', 'support_facilitator', 'case_reviewer', 'source_steward'],
    nextStages: ['closed_archived'],
  },
  {
    id: 'closed_archived',
    order: 8,
    title: 'Closed / Local Session Cleared',
    shortTitle: 'Closed',
    boundary: DECISION_BOUNDARY.PREPARATION_CHECKLIST,
    description:
      'Conclude the local planning session and optionally wipe all browser-stored state.',
    allowedRoles: ['apprentice_reporter', 'support_facilitator', 'case_reviewer', 'source_steward'],
    nextStages: ['intake_safety_triage'],
  },
]);

export const WORKFLOW_STAGE_IDS = Object.freeze(WORKFLOW_STAGES.map((s) => s.id));
export const WORKFLOW_STAGE_MAP = Object.freeze(
  Object.fromEntries(WORKFLOW_STAGES.map((s) => [s.id, s]))
);

/**
 * User roles cleanly separating informational-aid users from external statutory officials.
 */
export const USER_ROLES = Object.freeze([
  {
    id: 'apprentice_reporter',
    label: 'Apprentice / Reporter',
    scope: 'informational_aid',
    canResolveAmbiguity: false,
    canModifyConfig: false,
    canSubmitOfficialDecision: false,
    canAdvanceReviewStage: false,
    description: 'Uses guidance, checklists, and safe routing links. Cannot impersonate reviewers or officials.',
  },
  {
    id: 'support_facilitator',
    label: 'Union / ITI / Support Facilitator',
    scope: 'informational_aid',
    canResolveAmbiguity: false,
    canModifyConfig: false,
    canSubmitOfficialDecision: false,
    canAdvanceReviewStage: false,
    description: 'Assists apprentices with non-sensitive readiness and official portal discovery.',
  },
  {
    id: 'case_reviewer',
    label: 'Trained Case Reviewer',
    scope: 'informational_aid',
    canResolveAmbiguity: true,
    canModifyConfig: false,
    canSubmitOfficialDecision: false,
    canAdvanceReviewStage: true,
    description: 'Triages ambiguity queue items with documented rationale. Cannot alter jurisdiction configs or issue official orders.',
  },
  {
    id: 'source_steward',
    label: 'Policy / Source Steward',
    scope: 'informational_aid',
    canResolveAmbiguity: true,
    canModifyConfig: true,
    canSubmitOfficialDecision: false,
    canAdvanceReviewStage: true,
    description: 'Maintains jurisdiction configuration overrides, verifies source provenance dates, and resolves rule ambiguities.',
  },
  {
    id: 'apprenticeship_adviser',
    label: 'External: Apprenticeship Adviser',
    scope: 'external_statutory_authority',
    canResolveAmbiguity: true,
    canModifyConfig: false,
    canSubmitOfficialDecision: true,
    canAdvanceReviewStage: true,
    description: 'Modeled strictly to represent external statutory authority boundaries (RDSDE / State Adviser / BOAT). Not executed in-app.',
  },
  {
    id: 'safety_inspectorate_officer',
    label: 'External: Factory / Mines Safety Inspector',
    scope: 'external_statutory_authority',
    canResolveAmbiguity: true,
    canModifyConfig: false,
    canSubmitOfficialDecision: true,
    canAdvanceReviewStage: true,
    description: 'Modeled strictly to represent external OSH inspection authority (DISH / DGMS / Labour Dept). Not executed in-app.',
  },
]);

export const USER_ROLE_MAP = Object.freeze(
  Object.fromEntries(USER_ROLES.map((r) => [r.id, r]))
);

/**
 * Authority relationship types describing how agencies interact on a safety complaint.
 */
export const AUTHORITY_RELATIONSHIPS = Object.freeze({
  PRIMARY_SUBMISSION: 'primary_submission',
  CONTRACT_TRAINING_OVERSIGHT: 'contract_training_oversight',
  PARALLEL_SAFETY_INSPECTION: 'parallel_safety_inspection',
  SPECIALIST_CHANNEL: 'specialist_channel',
  ESCALATION_OVERSIGHT: 'escalation_oversight',
  EMERGENCY_RESPONSE: 'emergency_response',
});

export const AUTHORITY_RELATIONSHIP_LABELS = Object.freeze({
  [AUTHORITY_RELATIONSHIPS.PRIMARY_SUBMISSION]: 'Primary Complaint Channel',
  [AUTHORITY_RELATIONSHIPS.CONTRACT_TRAINING_OVERSIGHT]: 'Apprenticeship Contract Oversight',
  [AUTHORITY_RELATIONSHIPS.PARALLEL_SAFETY_INSPECTION]: 'Workplace Safety Inspectorate',
  [AUTHORITY_RELATIONSHIPS.SPECIALIST_CHANNEL]: 'Specialist Statutory Channel',
  [AUTHORITY_RELATIONSHIPS.ESCALATION_OVERSIGHT]: 'Escalation & Oversight',
  [AUTHORITY_RELATIONSHIPS.EMERGENCY_RESPONSE]: 'Immediate Emergency Only',
});

export const AMBIGUITY_STATUS = Object.freeze({
  OPEN: 'open',
  UNDER_REVIEW: 'under_review',
  RESOLVED: 'resolved',
  ESCALATED: 'escalated',
});

export const AMBIGUITY_SEVERITY = Object.freeze({
  BLOCKING: 'blocking',
  ADVISORY: 'advisory',
});

export const ESTABLISHMENT_TYPES = Object.freeze([
  { id: 'factory_manufacturing', label: 'Factory / Manufacturing Unit' },
  { id: 'mine_quarry', label: 'Mine / Quarry / Oilfield' },
  { id: 'construction_site', label: 'Construction / Infrastructure Site' },
  { id: 'office_service_it', label: 'Office / Service / IT Establishment' },
  { id: 'psu_central_unit', label: 'Central PSU / Railway / Defence Unit' },
  { id: 'unknown_establishment', label: 'Not sure / Unclear registration' },
]);

export const APPRENTICESHIP_SCHEMES = Object.freeze([
  { id: 'naps_trade', label: 'NAPS (ApprenticeshipIndia — Trade / Optional)' },
  { id: 'nats_grad_diploma', label: 'NATS (Graduate / Technician / Diploma)' },
  { id: 'state_apprenticeship', label: 'State Apprenticeship Scheme' },
  { id: 'unknown_scheme', label: 'Not sure / Contract copy unclear' },
]);

export const HAZARD_CATEGORIES = Object.freeze([
  { id: 'unguarded_machinery', label: 'Unguarded machinery or unsafe interlocks', defaultUrgency: 'high' },
  { id: 'electrical_fire', label: 'Electrical shock hazard or fire-exit blockage', defaultUrgency: 'critical' },
  { id: 'chemical_fumes', label: 'Hazardous chemicals, toxic fumes, or poor ventilation', defaultUrgency: 'critical' },
  { id: 'fall_confined_space', label: 'Working at height, scaffolding, or confined space risk', defaultUrgency: 'critical' },
  { id: 'missing_ppe', label: 'Missing / defective PPE or safety training', defaultUrgency: 'high' },
  { id: 'excess_hours_fatigue', label: 'Unsafe shift hours, night-shift violation, or fatigue', defaultUrgency: 'moderate' },
  { id: 'heat_sanitation', label: 'Extreme heat, drinking water, or sanitation failure', defaultUrgency: 'moderate' },
  { id: 'workplace_harassment', label: 'Sexual harassment or hostile workplace safety threat', defaultUrgency: 'critical' },
  { id: 'injury_medical_denial', label: 'Workplace injury or denial of first-aid / medical care', defaultUrgency: 'critical' },
  { id: 'retaliation_coercion', label: 'Threat of termination or retaliation after raising safety concern', defaultUrgency: 'high' },
]);

export const CONTRACT_STATUSES = Object.freeze([
  { id: 'active_registered', label: 'Registered active contract on portal' },
  { id: 'pending_approval', label: 'Contract pending approval / unsigned' },
  { id: 'informal_unregistered', label: 'No written contract / informal trainee' },
  { id: 'terminated_after_report', label: 'Terminated or suspended after raising issue' },
  { id: 'unknown_contract', label: 'Not sure' },
]);

export const FOLLOWUP_MILESTONES = Object.freeze([
  { id: 'immediate_safety_secured', label: 'Personal immediate safety confirmed (away from active danger)' },
  { id: 'local_record_kept', label: 'Offline non-sensitive incident timeline notes saved privately' },
  { id: 'internal_safety_notified', label: 'Internal supervisor / safety officer notified (only if safe)' },
  { id: 'external_portal_submitted', label: 'Complaint submitted directly on an official government portal' },
  { id: 'acknowledgement_noted', label: 'Official portal acknowledgement received (keep ID offline only)' },
  { id: 'inspection_or_response', label: 'Inspection, hearing, or official written response received' },
]);

const VALID_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates strict YYYY-MM-DD calendar date.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !VALID_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Parses days between two valid ISO dates (toDate - fromDate). Returns null if invalid.
 */
export function daysBetweenIso(fromDate, toDate) {
  if (!isValidIsoDate(fromDate) || !isValidIsoDate(toDate)) return null;
  const [fy, fm, fd] = fromDate.split('-').map(Number);
  const [ty, tm, td] = toDate.split('-').map(Number);
  const ms = Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd);
  return Math.round(ms / 86400000);
}

/**
 * Returns a clean default intake case containing strictly non-sensitive facts.
 */
export function createDefaultCaseState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    jurisdictionId: 'MH',
    establishmentType: 'factory_manufacturing',
    scheme: 'naps_trade',
    hazardCategory: 'missing_ppe',
    contractStatus: 'active_registered',
    immediateDanger: false,
    injuryOccurred: false,
    minorApprentice: false,
    retaliationRisk: false,
    multiStateEstablishment: false,
    incidentDate: '2026-12-20',
    internalReportAttempted: false,
    internalResponseReceived: false,
    daysSinceInternalReport: 0,
    externalPortalFiled: false,
    daysSinceExternalFiling: 0,
    guidanceBoundaryConfirmed: false,
    notes: '',
  };
}

/**
 * Validates non-sensitive case intake fields and returns errors + warnings + normalized copy.
 */
export function validateCaseInput(raw = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const defaults = createDefaultCaseState();
  const errors = [];
  const warnings = [];

  const jurisdictionId =
    typeof raw.jurisdictionId === 'string' && raw.jurisdictionId.trim()
      ? raw.jurisdictionId.trim().toUpperCase().slice(0, 12)
      : defaults.jurisdictionId;

  const estIds = new Set(ESTABLISHMENT_TYPES.map((e) => e.id));
  const establishmentType = estIds.has(raw.establishmentType)
    ? raw.establishmentType
    : defaults.establishmentType;
  if (raw.establishmentType && !estIds.has(raw.establishmentType)) {
    errors.push({ field: 'establishmentType', message: 'Select a valid establishment category.' });
  }

  const schemeIds = new Set(APPRENTICESHIP_SCHEMES.map((s) => s.id));
  const scheme = schemeIds.has(raw.scheme) ? raw.scheme : defaults.scheme;
  if (raw.scheme && !schemeIds.has(raw.scheme)) {
    errors.push({ field: 'scheme', message: 'Select a valid apprenticeship scheme.' });
  }

  const hazardIds = new Set(HAZARD_CATEGORIES.map((h) => h.id));
  const hazardCategory = hazardIds.has(raw.hazardCategory)
    ? raw.hazardCategory
    : defaults.hazardCategory;
  if (raw.hazardCategory && !hazardIds.has(raw.hazardCategory)) {
    errors.push({ field: 'hazardCategory', message: 'Select a valid workplace safety issue.' });
  }

  const contractIds = new Set(CONTRACT_STATUSES.map((c) => c.id));
  const contractStatus = contractIds.has(raw.contractStatus)
    ? raw.contractStatus
    : defaults.contractStatus;
  if (raw.contractStatus && !contractIds.has(raw.contractStatus)) {
    errors.push({ field: 'contractStatus', message: 'Select a valid contract status.' });
  }

  let incidentDate = defaults.incidentDate;
  if (raw.incidentDate !== undefined && raw.incidentDate !== '') {
    if (!isValidIsoDate(raw.incidentDate)) {
      errors.push({ field: 'incidentDate', message: 'Incident date must be a valid YYYY-MM-DD date.' });
    } else {
      incidentDate = raw.incidentDate;
      const ageDays = daysBetweenIso(incidentDate, referenceDate);
      if (ageDays !== null && ageDays < 0) {
        errors.push({ field: 'incidentDate', message: 'Incident date cannot be in the future.' });
      } else if (ageDays !== null && ageDays > 365) {
        warnings.push({
          field: 'incidentDate',
          message: 'Incident is older than 12 months. Verify statutory limitation rules with the official authority or legal aid.',
        });
      }
    }
  }

  const rawInternalDays = Number(raw.daysSinceInternalReport ?? 0);
  const daysSinceInternalReport = Number.isFinite(rawInternalDays)
    ? Math.max(0, Math.min(3650, Math.floor(rawInternalDays)))
    : 0;
  if (!Number.isFinite(rawInternalDays) || rawInternalDays < 0 || rawInternalDays > 3650) {
    errors.push({
      field: 'daysSinceInternalReport',
      message: 'Days since internal report must be between 0 and 3650.',
    });
  }

  const rawExternalDays = Number(raw.daysSinceExternalFiling ?? 0);
  const daysSinceExternalFiling = Number.isFinite(rawExternalDays)
    ? Math.max(0, Math.min(3650, Math.floor(rawExternalDays)))
    : 0;
  if (!Number.isFinite(rawExternalDays) || rawExternalDays < 0 || rawExternalDays > 3650) {
    errors.push({
      field: 'daysSinceExternalFiling',
      message: 'Days since external filing must be between 0 and 3650.',
    });
  }

  const normalized = {
    schemaVersion: SCHEMA_VERSION,
    jurisdictionId,
    establishmentType,
    scheme,
    hazardCategory,
    contractStatus,
    immediateDanger: Boolean(raw.immediateDanger),
    injuryOccurred: Boolean(raw.injuryOccurred),
    minorApprentice: Boolean(raw.minorApprentice),
    retaliationRisk: Boolean(raw.retaliationRisk),
    multiStateEstablishment: Boolean(raw.multiStateEstablishment),
    incidentDate,
    internalReportAttempted: Boolean(raw.internalReportAttempted),
    internalResponseReceived: Boolean(raw.internalResponseReceived),
    daysSinceInternalReport,
    externalPortalFiled: Boolean(raw.externalPortalFiled),
    daysSinceExternalFiling,
    guidanceBoundaryConfirmed: Boolean(raw.guidanceBoundaryConfirmed),
    notes: typeof raw.notes === 'string' ? raw.notes.slice(0, MAX_NOTES_LENGTH) : '',
  };

  if (normalized.immediateDanger) {
    warnings.push({
      field: 'immediateDanger',
      message:
        'Immediate life or physical danger flagged. Prioritise moving to safety and contacting emergency services (112 / 108 / 101) — this tool is not emergency dispatch.',
    });
  }
  if (normalized.minorApprentice) {
    warnings.push({
      field: 'minorApprentice',
      message:
        'Under-18 apprentice protection flagged. Hazardous-process restrictions and child-welfare / labour escalation rules may apply.',
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    normalized,
  };
}

/**
 * Validates a jurisdiction configuration record or steward-applied override.
 */
export function validateJurisdictionConfig(config = {}) {
  const errors = [];

  if (!config || typeof config !== 'object') {
    return { valid: false, errors: [{ field: 'config', message: 'Configuration must be an object.' }] };
  }
  if (typeof config.id !== 'string' || !/^[A-Z]{2,12}(_[A-Z0-9]+)?$/.test(config.id)) {
    errors.push({ field: 'id', message: 'Jurisdiction ID must be 2–12 uppercase letters (e.g., IN, MH, KA).' });
  }
  if (typeof config.name !== 'string' || config.name.trim().length < 2) {
    errors.push({ field: 'name', message: 'Jurisdiction name must be at least 2 characters.' });
  }
  if (typeof config.configVersion !== 'string' || !/^\d+\.\d+\.\d+$/.test(config.configVersion)) {
    errors.push({ field: 'configVersion', message: 'Config version must follow semver (e.g., 1.2.0).' });
  }
  if (!isValidIsoDate(config.effectiveFrom)) {
    errors.push({ field: 'effectiveFrom', message: 'effectiveFrom must be a valid YYYY-MM-DD date.' });
  }

  const slaInternal = Number(config.internalResponseIndicativeDays);
  if (!Number.isFinite(slaInternal) || slaInternal < 1 || slaInternal > 60) {
    errors.push({
      field: 'internalResponseIndicativeDays',
      message: 'Internal response indicative days must be between 1 and 60.',
    });
  }

  const slaExternal = Number(config.externalFollowupIndicativeDays);
  if (!Number.isFinite(slaExternal) || slaExternal < 3 || slaExternal > 120) {
    errors.push({
      field: 'externalFollowupIndicativeDays',
      message: 'External follow-up indicative days must be between 3 and 120.',
    });
  }

  const slaEscalation = Number(config.escalationThresholdDays);
  if (!Number.isFinite(slaEscalation) || slaEscalation < slaExternal || slaEscalation > 180) {
    errors.push({
      field: 'escalationThresholdDays',
      message: 'Escalation threshold days must be between external follow-up days and 180.',
    });
  }

  if (typeof config.safetyInspectorateName !== 'string' || config.safetyInspectorateName.trim().length < 3) {
    errors.push({ field: 'safetyInspectorateName', message: 'Safety inspectorate name is required.' });
  }
  if (typeof config.stateAdviserBody !== 'string' || config.stateAdviserBody.trim().length < 3) {
    errors.push({ field: 'stateAdviserBody', message: 'State apprenticeship adviser body name is required.' });
  }
  if (!Array.isArray(config.sourceIds) || config.sourceIds.length === 0) {
    errors.push({ field: 'sourceIds', message: 'At least one official sourceId must be cited.' });
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Validates a reviewer action on an ambiguity item.
 */
export function validateAmbiguityDecision({ roleId, action, rationale } = {}) {
  const errors = [];
  const role = USER_ROLE_MAP[roleId];
  if (!role) {
    errors.push({ field: 'roleId', message: 'Unknown actor role.' });
  } else if (!role.canResolveAmbiguity) {
    errors.push({
      field: 'roleId',
      message: `${role.label} cannot resolve or escalate ambiguities. Switch to a Trained Case Reviewer or Source Steward role.`,
    });
  }

  const allowedActions = new Set(['start_review', 'resolve', 'escalate', 'reopen']);
  if (!allowedActions.has(action)) {
    errors.push({ field: 'action', message: 'Invalid ambiguity review action.' });
  }

  const cleanRationale = typeof rationale === 'string' ? rationale.trim() : '';
  if (action !== 'start_review' && cleanRationale.length < 10) {
    errors.push({
      field: 'rationale',
      message: 'Provide a concise non-sensitive rationale (at least 10 characters).',
    });
  }
  if (cleanRationale.length > 500) {
    errors.push({
      field: 'rationale',
      message: 'Rationale must be 500 characters or fewer.',
    });
  }

  return { valid: errors.length === 0, errors, rationale: cleanRationale };
}

/**
 * Creates an immutable version-history audit entry.
 */
export function createVersionHistoryEntry({
  versionId,
  timestamp = new Date().toISOString(),
  actorRole = 'source_steward',
  changeType = 'rule_update',
  summary = '',
  jurisdictionId = 'IN',
  sourceIds = [],
  diffSummary = '',
  previousVersionId = null,
}) {
  const safeId =
    typeof versionId === 'string' && versionId.trim()
      ? versionId.trim().slice(0, 64)
      : `ver-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  return Object.freeze({
    versionId: safeId,
    schemaVersion: SCHEMA_VERSION,
    timestamp: typeof timestamp === 'string' ? timestamp : new Date().toISOString(),
    actorRole: USER_ROLE_MAP[actorRole] ? actorRole : 'source_steward',
    changeType: String(changeType || 'rule_update').slice(0, 40),
    summary: String(summary || '').trim().slice(0, 240),
    jurisdictionId: String(jurisdictionId || 'IN').trim().toUpperCase().slice(0, 12),
    sourceIds: Array.isArray(sourceIds)
      ? sourceIds.filter((s) => typeof s === 'string').slice(0, 12)
      : [],
    diffSummary: String(diffSummary || '').trim().slice(0, 320),
    previousVersionId: previousVersionId ? String(previousVersionId).slice(0, 64) : null,
  });
}
