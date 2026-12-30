/**
 * @file schemas.js
 * @description Domain schemas, URL safety checks, source freshness evaluation,
 * and workflow input validation for Government School Transfer and Inter-State
 * Student Record Continuity (#6898).
 */

export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const STALE_THRESHOLD_DAYS = 180;
export const SCHEMA_VERSION = '1.0.0';

export const AUTHORITY_LEVELS = Object.freeze({
  CENTRAL: 'central',
  STATE: 'state',
  DISTRICT: 'district',
  LOCAL_BODY: 'local_body',
});

export const AUTHORITY_LEVEL_ORDER = Object.freeze([
  AUTHORITY_LEVELS.CENTRAL,
  AUTHORITY_LEVELS.STATE,
  AUTHORITY_LEVELS.DISTRICT,
  AUTHORITY_LEVELS.LOCAL_BODY,
]);

export const AUTHORITY_LEVEL_META = Object.freeze({
  [AUTHORITY_LEVELS.CENTRAL]: Object.freeze({
    id: AUTHORITY_LEVELS.CENTRAL,
    label: 'Central / National',
    shortLabel: 'Central',
    description:
      'Parliamentary statutes, Ministry of Education (DSEL), UDISE+, central school systems (KVS/NVS), national boards (CBSE/NIOS), and central grievance/record portals.',
  }),
  [AUTHORITY_LEVELS.STATE]: Object.freeze({
    id: AUTHORITY_LEVELS.STATE,
    label: 'State / Union Territory',
    shortLabel: 'State / UT',
    description:
      'State/UT School Education Department, SCERT, State Examination Board, and state EMIS portals governing transfer certificates, language transition, and equivalence.',
  }),
  [AUTHORITY_LEVELS.DISTRICT]: Object.freeze({
    id: AUTHORITY_LEVELS.DISTRICT,
    label: 'District / Block',
    shortLabel: 'District / Block',
    description:
      'District Education Officer (DEO), District Board Nodal / Countersignature desk, and Block Education Officer (BEO / BRC) coordinating seat placement and escalation.',
  }),
  [AUTHORITY_LEVELS.LOCAL_BODY]: Object.freeze({
    id: AUTHORITY_LEVELS.LOCAL_BODY,
    label: 'Local Body & School Level',
    shortLabel: 'Local Body',
    description:
      'Municipal Corporation/Council Education Department, Zilla Parishad / Panchayat Samiti, ward catchment offices, and School Management Committees (SMC).',
  }),
});

export const FRESHNESS_STATUSES = Object.freeze({
  VERIFIED: 'verified',
  STALE: 'stale',
  CONFLICTING: 'conflicting',
  INCOMPLETE: 'incomplete',
  UNAVAILABLE: 'unavailable',
  SUPERSEDED: 'superseded',
});

export const FRESHNESS_STATUS_META = Object.freeze({
  [FRESHNESS_STATUSES.VERIFIED]: Object.freeze({
    id: FRESHNESS_STATUSES.VERIFIED,
    label: 'Verified',
    tone: 'ok',
    requiresVerification: false,
    description: 'Primary source or official portal verified within the 180-day freshness window.',
  }),
  [FRESHNESS_STATUSES.STALE]: Object.freeze({
    id: FRESHNESS_STATUSES.STALE,
    label: 'Outdated / Stale',
    tone: 'warn',
    requiresVerification: true,
    description: 'Last verified more than 180 days ago. Confirm current rules directly on the official portal.',
  }),
  [FRESHNESS_STATUSES.CONFLICTING]: Object.freeze({
    id: FRESHNESS_STATUSES.CONFLICTING,
    label: 'Conflicting Notices',
    tone: 'danger',
    requiresVerification: true,
    description: 'Official sources disagree or show overlapping transition rules. Escalate for written clarification.',
  }),
  [FRESHNESS_STATUSES.INCOMPLETE]: Object.freeze({
    id: FRESHNESS_STATUSES.INCOMPLETE,
    label: 'Incomplete Metadata',
    tone: 'warn',
    requiresVerification: true,
    description: 'Some jurisdiction-specific details, notice numbers, or dates are missing. Verify with local office.',
  }),
  [FRESHNESS_STATUSES.UNAVAILABLE]: Object.freeze({
    id: FRESHNESS_STATUSES.UNAVAILABLE,
    label: 'Source Unavailable',
    tone: 'muted',
    requiresVerification: true,
    description: 'No direct online circular or portal link is currently available for this local/specific rule.',
  }),
  [FRESHNESS_STATUSES.SUPERSEDED]: Object.freeze({
    id: FRESHNESS_STATUSES.SUPERSEDED,
    label: 'Superseded Version',
    tone: 'info',
    requiresVerification: true,
    description: 'A newer circular or notice version replaces this historical entry.',
  }),
});

export const TRUSTED_OFFICIAL_HOST_SUFFIXES = Object.freeze([
  '.gov.in',
  '.nic.in',
  '.edu.in',
  '.ac.in',
]);

export const VALID_TRANSFER_SCOPES = Object.freeze([
  'intra_district',
  'inter_district',
  'inter_state',
]);

export const VALID_SCHOOL_MANAGEMENTS = Object.freeze([
  'state_govt',
  'local_body',
  'aided',
  'kvs',
  'nvs',
  'open_school',
]);

export const VALID_LOCAL_BODY_TYPES = Object.freeze([
  'municipal_corp',
  'municipality_town',
  'zilla_parishad_panchayat',
  'cantonment_or_other',
]);

export const VALID_GRADE_STAGES = Object.freeze([
  'elementary_1_8',
  'secondary_9_10',
  'senior_secondary_11_12',
]);

export const VALID_TC_STATUSES = Object.freeze([
  'not_requested',
  'available',
  'delayed',
  'withheld',
  'lost_duplicate',
]);

export const VALID_BOARD_TRANSITIONS = Object.freeze([
  'same_board',
  'inter_board_state_to_state',
  'state_to_central',
  'central_to_state',
  'open_school_bridge',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

export function daysSinceDate(dateStr, referenceDateStr = DEFAULT_REFERENCE_DATE) {
  if (!isValidIsoDate(dateStr) || !isValidIsoDate(referenceDateStr)) return null;
  const targetMs = Date.parse(`${dateStr}T00:00:00.000Z`);
  const refMs = Date.parse(`${referenceDateStr}T00:00:00.000Z`);
  return Math.floor((refMs - targetMs) / MS_PER_DAY);
}

export function isSafeOfficialUrl(rawUrl) {
  if (rawUrl === null || rawUrl === undefined || rawUrl === '') {
    return {
      safe: false,
      isOfficialGovDomain: false,
      normalizedUrl: null,
      reason: 'No URL provided.',
    };
  }
  if (typeof rawUrl !== 'string') {
    return {
      safe: false,
      isOfficialGovDomain: false,
      normalizedUrl: null,
      reason: 'URL must be a string.',
    };
  }
  const trimmed = rawUrl.trim();
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      safe: false,
      isOfficialGovDomain: false,
      normalizedUrl: null,
      reason: 'Invalid URL syntax.',
    };
  }
  if (parsed.protocol !== 'https:') {
    return {
      safe: false,
      isOfficialGovDomain: false,
      normalizedUrl: null,
      reason: `Only HTTPS official URLs are permitted (received ${parsed.protocol}).`,
    };
  }
  if (parsed.username || parsed.password) {
    return {
      safe: false,
      isOfficialGovDomain: false,
      normalizedUrl: null,
      reason: 'URLs containing embedded credentials are blocked.',
    };
  }
  const host = parsed.hostname.toLowerCase();
  const isOfficialGovDomain = TRUSTED_OFFICIAL_HOST_SUFFIXES.some(
    (suffix) => host.endsWith(suffix) && host.length > suffix.length,
  );
  return {
    safe: true,
    isOfficialGovDomain,
    normalizedUrl: parsed.href,
    reason: isOfficialGovDomain
      ? 'Verified HTTPS government/academic domain.'
      : 'HTTPS link is outside standard .gov.in/.nic.in/.edu.in/.ac.in allowlist.',
  };
}

export function computeFreshnessStatus(record, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!record || typeof record !== 'object') {
    return {
      ...FRESHNESS_STATUS_META[FRESHNESS_STATUSES.UNAVAILABLE],
      ageDays: null,
      futureDated: false,
      summary: 'Source record missing or unreadable.',
    };
  }

  const declared = record.status;
  const ageDays = isValidIsoDate(record.lastVerified)
    ? daysSinceDate(record.lastVerified, referenceDate)
    : null;
  const futureDated = ageDays !== null && ageDays < 0;

  if (declared === FRESHNESS_STATUSES.SUPERSEDED) {
    return {
      ...FRESHNESS_STATUS_META[FRESHNESS_STATUSES.SUPERSEDED],
      ageDays,
      futureDated,
      summary: record.supersededBy
        ? `Superseded by ${record.supersededBy}. Use the newer notice version instead.`
        : FRESHNESS_STATUS_META[FRESHNESS_STATUSES.SUPERSEDED].description,
    };
  }

  if (declared === FRESHNESS_STATUSES.CONFLICTING) {
    return {
      ...FRESHNESS_STATUS_META[FRESHNESS_STATUSES.CONFLICTING],
      ageDays,
      futureDated,
      summary: record.conflictSummary || FRESHNESS_STATUS_META[FRESHNESS_STATUSES.CONFLICTING].description,
    };
  }

  if (declared === FRESHNESS_STATUSES.UNAVAILABLE || record.sourceUrl === null) {
    return {
      ...FRESHNESS_STATUS_META[FRESHNESS_STATUSES.UNAVAILABLE],
      ageDays,
      futureDated,
      summary: record.availabilityNote || FRESHNESS_STATUS_META[FRESHNESS_STATUSES.UNAVAILABLE].description,
    };
  }

  if (futureDated) {
    return {
      ...FRESHNESS_STATUS_META[FRESHNESS_STATUSES.INCOMPLETE],
      ageDays,
      futureDated: true,
      summary: `Last-verified date (${record.lastVerified}) is after the reference date (${referenceDate}). Verify record metadata.`,
    };
  }

  if (declared === FRESHNESS_STATUSES.INCOMPLETE) {
    return {
      ...FRESHNESS_STATUS_META[FRESHNESS_STATUSES.INCOMPLETE],
      ageDays,
      futureDated: false,
      summary: record.completenessNote || FRESHNESS_STATUS_META[FRESHNESS_STATUSES.INCOMPLETE].description,
    };
  }

  if (ageDays === null) {
    return {
      ...FRESHNESS_STATUS_META[FRESHNESS_STATUSES.INCOMPLETE],
      ageDays: null,
      futureDated: false,
      summary: 'Missing valid last-verified date (YYYY-MM-DD). Re-verify directly on the issuing portal.',
    };
  }

  if (declared === FRESHNESS_STATUSES.STALE || ageDays > STALE_THRESHOLD_DAYS) {
    return {
      ...FRESHNESS_STATUS_META[FRESHNESS_STATUSES.STALE],
      ageDays,
      futureDated: false,
      summary: `Last verified ${ageDays} days ago (exceeds ${STALE_THRESHOLD_DAYS}-day window). Confirm current circular before relying on it.`,
    };
  }

  return {
    ...FRESHNESS_STATUS_META[FRESHNESS_STATUSES.VERIFIED],
    ageDays,
    futureDated: false,
    summary: `Verified ${ageDays === 0 ? 'today' : `${ageDays} day${ageDays === 1 ? '' : 's'} ago`} (${record.lastVerified}).`,
  };
}

export function validateSourceRecord(record, { referenceDate = DEFAULT_REFERENCE_DATE } = {}) {
  const errors = [];
  const warnings = [];

  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return {
      valid: false,
      errors: ['Source record must be a plain object.'],
      warnings: [],
      freshness: computeFreshnessStatus(null, referenceDate),
    };
  }

  const requiredStrings = [
    ['id', 'Unique record ID'],
    ['title', 'Title'],
    ['issuingAuthority', 'Issuing authority'],
    ['applicableGeography', 'Applicable geography'],
    ['ruleVersion', 'Rule or notice version'],
  ];

  for (const [key, label] of requiredStrings) {
    if (typeof record[key] !== 'string' || !record[key].trim()) {
      errors.push(`${label} (${key}) is required.`);
    }
  }

  if (!Object.values(AUTHORITY_LEVELS).includes(record.authorityLevel)) {
    errors.push(`Invalid authorityLevel: "${String(record.authorityLevel)}".`);
  }

  if (!Object.values(FRESHNESS_STATUSES).includes(record.status)) {
    errors.push(`Invalid freshness status: "${String(record.status)}".`);
  }

  if (record.sourceUrl !== null) {
    const urlCheck = isSafeOfficialUrl(record.sourceUrl);
    if (!urlCheck.safe) {
      errors.push(`Unsafe or invalid sourceUrl: ${urlCheck.reason}`);
    } else if (!urlCheck.isOfficialGovDomain) {
      warnings.push(urlCheck.reason);
    }
  } else if (record.status === FRESHNESS_STATUSES.VERIFIED) {
    errors.push('Verified records must include an HTTPS sourceUrl (use status "unavailable" when offline/unlinked).');
  }

  if (record.lastVerified !== null && !isValidIsoDate(record.lastVerified)) {
    errors.push(`Invalid lastVerified calendar date: "${String(record.lastVerified)}". Expected YYYY-MM-DD.`);
  }

  if (record.status === FRESHNESS_STATUSES.VERIFIED && !record.lastVerified) {
    errors.push('Verified records require a lastVerified date.');
  }

  const freshness = computeFreshnessStatus(record, referenceDate);
  if (freshness.futureDated) {
    warnings.push(`lastVerified (${record.lastVerified}) is in the future relative to ${referenceDate}.`);
  }
  if (freshness.id === FRESHNESS_STATUSES.STALE) {
    warnings.push(`Source is stale (${freshness.ageDays ?? 'unknown'} days since last verification).`);
  }
  if (freshness.id === FRESHNESS_STATUSES.CONFLICTING && !record.conflictSummary) {
    warnings.push('Conflicting records should include a conflictSummary explaining the discrepancy.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    freshness,
  };
}

export function summarizeSourceHealth(records = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  const counts = {
    total: 0,
    verified: 0,
    stale: 0,
    conflicting: 0,
    incomplete: 0,
    unavailable: 0,
    superseded: 0,
    invalidCount: 0,
    futureDated: 0,
  };

  for (const record of Array.isArray(records) ? records : []) {
    counts.total += 1;
    const validation = validateSourceRecord(record, { referenceDate });
    if (!validation.valid) counts.invalidCount += 1;
    if (validation.freshness.futureDated) counts.futureDated += 1;
    const bucket = validation.freshness.id;
    if (bucket in counts) counts[bucket] += 1;
  }

  return {
    ...counts,
    needsAttentionCount:
      counts.stale + counts.conflicting + counts.incomplete + counts.unavailable + counts.superseded,
    hasWarnings:
      counts.stale > 0 ||
      counts.conflicting > 0 ||
      counts.incomplete > 0 ||
      counts.unavailable > 0 ||
      counts.invalidCount > 0 ||
      counts.futureDated > 0,
  };
}

export function validateWorkflowInput(input) {
  const fieldErrors = {};
  const warnings = [];
  const data = input && typeof input === 'object' ? input : {};

  if (!VALID_TRANSFER_SCOPES.includes(data.transferScope)) {
    fieldErrors.transferScope = 'Select whether the move is intra-district, inter-district, or inter-state.';
  }

  if (typeof data.originState !== 'string' || !data.originState.trim()) {
    fieldErrors.originState = 'Select the current (origin) State or Union Territory.';
  }

  if (data.transferScope === 'inter_state') {
    if (typeof data.destinationState !== 'string' || !data.destinationState.trim()) {
      fieldErrors.destinationState = 'Select the destination State or Union Territory for an inter-state transfer.';
    } else if (data.originState && data.destinationState === data.originState) {
      fieldErrors.destinationState =
        'Origin and destination states match. Choose a different destination state or switch transfer scope to Inter-district / Intra-district.';
    }
  }

  if (!VALID_SCHOOL_MANAGEMENTS.includes(data.schoolManagement)) {
    fieldErrors.schoolManagement = 'Select the current or target government school management type.';
  }

  if (data.schoolManagement === 'local_body' && !VALID_LOCAL_BODY_TYPES.includes(data.localBodyType)) {
    fieldErrors.localBodyType = 'Select the local-body authority type (Municipal, Zilla Parishad / Panchayat, or Other).';
  }

  if (!VALID_GRADE_STAGES.includes(data.gradeStage)) {
    fieldErrors.gradeStage = 'Select the student grade stage so statutory RTE vs board rules stay separated.';
  }

  if (!VALID_TC_STATUSES.includes(data.tcStatus)) {
    fieldErrors.tcStatus = 'Select the current Transfer Certificate (TC) status.';
  }

  if (!VALID_BOARD_TRANSITIONS.includes(data.boardTransition)) {
    fieldErrors.boardTransition = 'Select the education board transition scenario.';
  }

  if (data.transferScope !== 'inter_state' && data.boardTransition === 'inter_board_state_to_state') {
    warnings.push(
      'You selected an inter-state board transition while transfer scope is within the same state. Confirm whether the move crosses state boundaries.',
    );
  }

  if (data.gradeStage === 'elementary_1_8' && data.tcStatus === 'withheld') {
    warnings.push(
      'Under RTE Act 2009 Section 5(3), covered elementary schools (Classes I–VIII) cannot delay or deny admission for lack of a TC. Use the safe escalation guide below.',
    );
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
    warnings,
  };
}
