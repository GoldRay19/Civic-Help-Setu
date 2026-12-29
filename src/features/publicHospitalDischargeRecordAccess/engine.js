/**
 * @file engine.js
 * @description Pure domain logic for the Public Hospital Patient Discharge Summary,
 * Referral and Record Access Guide (#6441): multi-dimensional authority resolution,
 * expected document field checks, demographic correction classification, source-health
 * auditing, privacy-safe draft creation, printable outline generation, and safe CSV export.
 */

import {
  DEMOGRAPHIC_CORRECTION_FIELDS,
  DEPARTMENTS,
  DISTRICT_PROFILES,
  DRAFT_STATUS_OPTIONS,
  FACILITY_TIERS,
  GRIEVANCE_LADDER,
  NON_SUBMISSION_DISCLAIMER,
  OFFICIAL_SOURCES,
  REQUESTER_ROLES,
  SERVICE_GUIDES,
  STATE_PROFILES,
} from './catalog.js';
import {
  isVerifiedOfficialUrl,
  redactDraftForStorage,
  redactSummaryForExport,
  sanitizeCsvCell,
} from './privacy.js';
import {
  DATA_LAYERS,
  SCHEMA_VERSION,
  evaluateSourceHealth,
  todayIsoDate,
  validateDraftRecord,
} from './schemas.js';

export function getServiceById(id) {
  return SERVICE_GUIDES.find((s) => s.id === id) || SERVICE_GUIDES[0];
}

export function getStateById(id) {
  return (
    STATE_PROFILES.find((s) => s.id === id) ||
    STATE_PROFILES.find((s) => s.id === 'other') ||
    STATE_PROFILES[0]
  );
}

export function getDistrictsForState(stateId) {
  const general = DISTRICT_PROFILES.find((d) => d.id === 'general_district');
  const matching = DISTRICT_PROFILES.filter(
    (d) => d.id !== 'general_district' && d.stateId === stateId,
  );
  return general ? [general, ...matching] : matching;
}

export function getDistrictById(id, stateId = 'all_india') {
  const available = getDistrictsForState(stateId);
  return available.find((d) => d.id === id) || available[0] || DISTRICT_PROFILES[0];
}

export function getFacilityTierById(id) {
  return (
    FACILITY_TIERS.find((t) => t.id === id) ||
    FACILITY_TIERS.find((t) => t.id === 'district_hospital') ||
    FACILITY_TIERS[0]
  );
}

export function getDepartmentById(id) {
  return (
    DEPARTMENTS.find((d) => d.id === id) ||
    DEPARTMENTS.find((d) => d.id === 'mrd') ||
    DEPARTMENTS[0]
  );
}

export function getRequesterRoleById(id) {
  return REQUESTER_ROLES.find((r) => r.id === id) || REQUESTER_ROLES[0];
}

export function getCorrectionFieldById(id) {
  return (
    DEMOGRAPHIC_CORRECTION_FIELDS.find((f) => f.id === id) ||
    DEMOGRAPHIC_CORRECTION_FIELDS[0]
  );
}

export function getDraftStatusLabel(statusId) {
  return (
    DRAFT_STATUS_OPTIONS.find((s) => s.id === statusId)?.label || 'Preparing checklist'
  );
}

export function getSourceById(id) {
  return OFFICIAL_SOURCES.find((s) => s.id === id) || null;
}

/**
 * Enriches a source object with computed health/freshness status and URL verification flag.
 * Derived indicators are explicitly flagged as isOfficialFact: false.
 */
export function enrichSource(source, referenceDate = todayIsoDate()) {
  if (!source) return null;
  const health = evaluateSourceHealth(source, referenceDate);
  const urlVerified = isVerifiedOfficialUrl(source.canonicalUrl);
  return {
    ...source,
    urlVerified,
    health,
    isActionable: urlVerified && health.isTrustworthyForAction,
  };
}

/**
 * Filters official sources (and optional source-health demonstration records) by search text,
 * state/jurisdiction, source type, and computed source-health state.
 */
export function filterOfficialSources({
  query = '',
  stateId = 'all',
  sourceType = 'all',
  healthState = 'all',
  includeDemos = true,
  referenceDate = todayIsoDate(),
} = {}) {
  const q = String(query ?? '').trim().toLowerCase();
  const stateProfile = stateId && stateId !== 'all' ? getStateById(stateId) : null;
  const allowedStateIds = stateProfile
    ? new Set([
        ...stateProfile.healthPortalSourceIds,
        ...stateProfile.grievancePortalSourceIds,
      ])
    : null;

  return OFFICIAL_SOURCES.map((source) => enrichSource(source, referenceDate)).filter(
    (source) => {
      if (!includeDemos && source.isHealthStateDemo) return false;
      if (sourceType !== 'all' && source.sourceType !== sourceType) return false;
      if (healthState !== 'all' && source.health.state !== healthState) return false;
      if (allowedStateIds && !source.isHealthStateDemo) {
        const isNational =
          /all india|india/i.test(source.jurisdiction || '') ||
          allowedStateIds.has(source.id);
        if (!isNational) return false;
      }
      if (q) {
        const haystack = [
          source.title,
          source.issuingAuthority,
          source.jurisdiction,
          source.scopeNote,
          source.sourceType,
          source.canonicalUrl,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    },
  );
}

/**
 * Resolves a complete, transparent, non-hard-coded guidance bundle tailored to the
 * citizen's selected state, district, facility tier, department, service, and requester role.
 */
export function resolveGuidanceBundle({
  serviceTypeId = 'discharge_summary',
  stateId = 'all_india',
  districtId = 'general_district',
  facilityTierId = 'district_hospital',
  departmentId = 'mrd',
  requesterRoleId = 'patient_self',
  correctionFieldId = 'name_spelling',
  referenceDate = todayIsoDate(),
} = {}) {
  const service = getServiceById(serviceTypeId);
  const state = getStateById(stateId);
  const district = getDistrictById(districtId, state.id);
  const facilityTier = getFacilityTierById(facilityTierId);
  const department = getDepartmentById(departmentId);
  const requesterRole = getRequesterRoleById(requesterRoleId);
  const correctionField =
    service.id === 'demographic_correction'
      ? getCorrectionFieldById(correctionFieldId)
      : null;

  const sourceIdSet = new Set([
    ...service.sourceIds,
    ...facilityTier.sourceIds,
    ...state.healthPortalSourceIds,
    ...state.grievancePortalSourceIds,
  ]);

  const relevantSources = Array.from(sourceIdSet)
    .map((id) => enrichSource(getSourceById(id), referenceDate))
    .filter(Boolean);

  const staleOrUnavailableSources = relevantSources.filter(
    (s) => !s.health.isTrustworthyForAction,
  );

  // Build state- & tier-aware grievance ladder without claiming legal eligibility.
  const grievanceLadder = GRIEVANCE_LADDER.map((stage) => {
    const stageSourceIds = new Set(stage.sourceIds);
    if (stage.step === 4) {
      for (const sid of state.grievancePortalSourceIds) {
        stageSourceIds.add(sid);
      }
    }
    const sources = Array.from(stageSourceIds)
      .map((id) => enrichSource(getSourceById(id), referenceDate))
      .filter((s) => {
        if (!s) return false;
        // Hide unrelated state-specific grievance portals when a specific state is selected.
        if (s.id === 'state-up-jansunwai' && state.id !== 'uttar_pradesh') return false;
        if (s.id === 'state-rj-sampark' && state.id !== 'rajasthan') return false;
        return true;
      });

    return {
      ...stage,
      sources,
    };
  });

  const authoritySummary = {
    primaryCustodian: service.primaryCustodian,
    departmentNote: department.custodianNote,
    tierHint: facilityTier.hint,
    rtiHint: facilityTier.rtiHint,
    stateNote: state.localNote,
    ceaNote: state.ceaNote,
    districtNote: district.note,
    districtIsSyntheticSample: Boolean(district.isSyntheticSample),
  };

  const demographicClassification = correctionField
    ? {
        field: correctionField,
        isClerical: correctionField.scope === 'clerical_addendum',
        explanation:
          correctionField.scope === 'clinical_review_required'
            ? 'Clinical observations and diagnoses are NOT demographic errors and cannot be altered by a registration or clerical counter. Request a documented medical review or addendum from the treating unit.'
            : 'Administrative demographic error: request a dated addendum or erratum preserving the original audit trail. Do not discard earlier slips until the updated copy is verified.',
      }
    : null;

  return {
    schemaVersion: SCHEMA_VERSION,
    referenceDate,
    service,
    state,
    district,
    facilityTier,
    department,
    requesterRole,
    authoritySummary,
    demographicClassification,
    relevantSources,
    staleOrUnavailableSources,
    grievanceLadder,
    disclaimers: {
      nonSubmission: NON_SUBMISSION_DISCLAIMER,
      assumesAuthority: false,
      verifiesEligibility: false,
      submitsApplications: false,
      collectsClinicalRecords: false,
    },
  };
}

/**
 * Evaluates completion of the expected document field checklist (never collects actual clinical data).
 */
export function evaluateChecklistProgress(serviceTypeId, checkedFieldIds = []) {
  const service = getServiceById(serviceTypeId);
  const checkedSet = new Set(Array.isArray(checkedFieldIds) ? checkedFieldIds : []);
  const requiredFields = service.expectedFields.filter((f) => f.required);
  const requiredChecked = requiredFields.filter((f) => checkedSet.has(f.id));
  const requiredMissing = requiredFields.filter((f) => !checkedSet.has(f.id));
  const checkedCount = service.expectedFields.filter((f) => checkedSet.has(f.id)).length;
  const totalCount = service.expectedFields.length;
  return {
    checkedCount,
    totalCount,
    requiredCount: requiredFields.length,
    requiredCheckedCount: requiredChecked.length,
    requiredMissing,
    allRequiredChecked: requiredMissing.length === 0,
    percent: totalCount === 0 ? 0 : Math.round((checkedCount / totalCount) * 100),
  };
}

/**
 * Validates and sanitizes a local-only draft request checklist.
 * Returns { ok, errors, warnings, draft } without throwing.
 */
export function buildDraftObject(formInput = {}, { referenceDate = todayIsoDate() } = {}) {
  const candidate = {
    ...formInput,
    schemaVersion: SCHEMA_VERSION,
    dataLayer: DATA_LAYERS.LOCAL_DRAFT,
    containsClinicalRecords: false,
    submittedToGovernment: false,
    verifiedOfficial: false,
  };
  const validation = validateDraftRecord(candidate, referenceDate);
  if (!validation.valid) {
    return {
      ok: false,
      errors: validation.errors,
      warnings: validation.warnings,
      draft: null,
      privacyReport: validation.privacyReport,
    };
  }

  const scrubbed = redactDraftForStorage({
    id:
      typeof formInput.id === 'string' && formInput.id.trim()
        ? formInput.id.trim()
        : `DRAFT-${Date.now()}`,
    schemaVersion: SCHEMA_VERSION,
    dataLayer: DATA_LAYERS.LOCAL_DRAFT,
    serviceTypeId: formInput.serviceTypeId,
    stateId: formInput.stateId || 'all_india',
    districtId: formInput.districtId || 'general_district',
    facilityTierId: formInput.facilityTierId || 'district_hospital',
    departmentId: formInput.departmentId || 'mrd',
    requesterRoleId: formInput.requesterRoleId || 'patient_self',
    statusId: formInput.statusId || 'preparing',
    referenceAlias: formInput.referenceAlias || '',
    facilityLabel: formInput.facilityLabel || '',
    eventDate: formInput.eventDate || '',
    requestDate: formInput.requestDate || '',
    correctionFieldId: formInput.correctionFieldId || '',
    correctionFieldNote: formInput.correctionFieldNote || '',
    checkedFieldIds: Array.isArray(formInput.checkedFieldIds)
      ? Array.from(new Set(formInput.checkedFieldIds))
      : [],
    localNote: formInput.localNote || '',
    updatedAt: referenceDate,
  });

  return {
    ok: true,
    errors: [],
    warnings: validation.warnings,
    draft: scrubbed,
    privacyReport: validation.privacyReport,
  };
}

/**
 * Generates a plain-language, offline-ready request outline with [FILL OFFLINE] placeholders.
 * Sensitive IDs, clinical text, and personal names are redacted by default.
 */
export function buildPrintableOutline(
  draft = {},
  { redactIdentifiers = true, referenceDate = todayIsoDate() } = {},
) {
  const safe = redactSummaryForExport(draft, { redactIdentifiers });
  const bundle = resolveGuidanceBundle({
    serviceTypeId: safe.serviceTypeId || 'discharge_summary',
    stateId: safe.stateId || 'all_india',
    districtId: safe.districtId || 'general_district',
    facilityTierId: safe.facilityTierId || 'district_hospital',
    departmentId: safe.departmentId || 'mrd',
    requesterRoleId: safe.requesterRoleId || 'patient_self',
    correctionFieldId: safe.correctionFieldId || 'name_spelling',
    referenceDate,
  });
  const progress = evaluateChecklistProgress(
    bundle.service.id,
    safe.checkedFieldIds || [],
  );

  const missingLines = progress.requiredMissing.length
    ? progress.requiredMissing.map((f) => `  - [ ] ${f.field}`)
    : ['  - All required expected-field checks marked complete.'];

  const sourceLines = bundle.relevantSources.map(
    (s) =>
      `  - ${s.title} (${s.jurisdiction}) — ${s.canonicalUrl} [Last verified: ${s.lastVerifiedDate || 'missing'} | Status: ${s.health.label}]`,
  );

  return [
    'PUBLIC HOSPITAL RECORD ACCESS — OFFLINE REQUEST OUTLINE',
    `Prepared on: ${referenceDate} | Local Draft Only (NOT submitted to any government portal)`,
    `Local reminder label: ${safe.referenceAlias || '[FILL OFFLINE]'}`,
    '',
    '1. REQUEST SUMMARY',
    `  - Service: ${bundle.service.label}`,
    `  - State / UT: ${bundle.state.name}`,
    `  - District context: ${bundle.district.name}`,
    `  - Facility tier: ${bundle.facilityTier.label}`,
    `  - Facility label (local): ${safe.facilityLabel || '[FILL OFFLINE]'}`,
    `  - Department: ${bundle.department.label}`,
    `  - Requester role (authority NOT verified here): ${bundle.requesterRole.label}`,
    `  - Visit / Discharge / Referral date: ${safe.eventDate || '[FILL OFFLINE]'}`,
    `  - Request date: ${safe.requestDate || '[FILL OFFLINE]'}`,
    `  - Local tracking status: ${getDraftStatusLabel(safe.statusId)}`,
    bundle.service.id === 'demographic_correction' && bundle.demographicClassification
      ? `  - Correction item: ${bundle.demographicClassification.field.label} (${bundle.demographicClassification.isClerical ? 'Clerical addendum' : 'Clinical review required'})`
      : null,
    '',
    '2. OFFLINE DETAILS TO FILL ON THE HOSPITAL’S OFFICIAL FORM',
    '  - Patient full name: [FILL OFFLINE]',
    '  - Hospital UHID / IPD / OPD / Lab Receipt Ref: [FILL OFFLINE]',
    '  - Registered mobile number (if required by hospital counter): [FILL OFFLINE]',
    '  - Relationship / consent / guardianship proof (if applicable): [CONFIRM WITH FACILITY]',
    '',
    '3. EXPECTED DOCUMENT FIELDS STILL TO CHECK AT COUNTER',
    ...missingLines,
    '',
    '4. PRIMARY AUTHORITY & LOCAL NOTE',
    `  - Custodian: ${bundle.authoritySummary.primaryCustodian}`,
    `  - Department note: ${bundle.authoritySummary.departmentNote}`,
    `  - Redacted local note: ${safe.localNote || '(none)'}`,
    '',
    '5. OFFICIAL SOURCES & LAST-VERIFIED DATES',
    ...sourceLines,
    '',
    '6. IMPORTANT DISCLAIMER',
    `  ${NON_SUBMISSION_DISCLAIMER}`,
    '  Do not share OTPs, passwords, Aadhaar/ABHA credentials, or upload clinical files into unofficial tools.',
  ]
    .filter((line) => line !== null)
    .join('\n');
}

/**
 * Exports local drafts as a formula-safe CSV file preserving official source URL,
 * last-verified date, data layer, and out-of-scope disclaimer.
 */
export function buildExportCsv(drafts = [], referenceDate = todayIsoDate()) {
  const headers = [
    'draft_id',
    'data_layer',
    'service_type',
    'state',
    'district_context',
    'facility_tier',
    'department',
    'requester_role',
    'status',
    'reference_alias_redacted',
    'event_date',
    'request_date',
    'official_source_url',
    'last_verified_date',
    'submitted_to_government',
    'contains_clinical_records',
    'disclaimer',
  ];

  const rows = (Array.isArray(drafts) ? drafts : []).map((draft) => {
    const safe = redactSummaryForExport(draft, { redactIdentifiers: true });
    const service = getServiceById(safe.serviceTypeId);
    const state = getStateById(safe.stateId);
    const district = getDistrictById(safe.districtId, state.id);
    const tier = getFacilityTierById(safe.facilityTierId);
    const dept = getDepartmentById(safe.departmentId);
    const role = getRequesterRoleById(safe.requesterRoleId);
    const primarySource = enrichSource(getSourceById(service.sourceIds[0]), referenceDate);

    return [
      safe.id || '',
      DATA_LAYERS.LOCAL_DRAFT,
      service.label,
      state.name,
      district.name,
      tier.label,
      dept.label,
      role.label,
      getDraftStatusLabel(safe.statusId),
      safe.referenceAlias || '',
      safe.eventDate || '',
      safe.requestDate || '',
      primarySource?.canonicalUrl || '',
      primarySource?.lastVerifiedDate || '',
      'false',
      'false',
      'Local practice checklist only. Not submitted to government; no clinical records stored.',
    ]
      .map(sanitizeCsvCell)
      .join(',');
  });

  return [headers.map(sanitizeCsvCell).join(','), ...rows].join('\n');
}
