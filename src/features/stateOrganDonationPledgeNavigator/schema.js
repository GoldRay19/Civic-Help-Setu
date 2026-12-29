/**
 * schema.js
 *
 * Versioned domain contracts, enums, URL trust validation, freshness rules,
 * and schema validators for Issue #6443:
 * State Organ Donation Pledge Registration and Family Communication Navigator.
 *
 * Strict Boundaries:
 * - Informational navigation only: never submits applications or verifies eligibility.
 * - Medical eligibility is decided exclusively by authorized medical professionals.
 * - Every time-sensitive claim carries a source reference, jurisdiction, and date.
 */

export const SCHEMA_VERSION = '1.0.0';
export const ISSUE_NUMBER = 6443;
export const DEFAULT_REFERENCE_DATE = '2026-12-29';

export const FRESHNESS_THRESHOLDS_DAYS = Object.freeze({
  VERIFIED_MAX: 60,
  REVIEW_DUE_MAX: 90,
});

export const WORKFLOW_TABS = Object.freeze([
  Object.freeze({
    id: 'authority',
    label: '1. Authority & Scope',
    shortLabel: 'Authority',
    description: 'Identify the responsible national, state, district, or department authority.',
  }),
  Object.freeze({
    id: 'registration',
    label: '2. Pledge & Identity',
    shortLabel: 'Pledge Steps',
    description: 'Review official registration routes, Form 7 vs Form 2, and identity requirements.',
  }),
  Object.freeze({
    id: 'updates',
    label: '3. Updates & Withdrawal',
    shortLabel: 'Updates',
    description: 'Understand how to check status, revise preferences, or withdraw a pledge.',
  }),
  Object.freeze({
    id: 'family',
    label: '4. Family Communication',
    shortLabel: 'Family Guide',
    description: 'Prepare a local-only family discussion checklist and review Form 8 & Form 10.',
  }),
  Object.freeze({
    id: 'sources',
    label: '5. Official Sources',
    shortLabel: 'Sources',
    description: 'Inspect source URLs, trust tiers, verification dates, and freshness warnings.',
  }),
]);

export const SERVICE_TYPES = Object.freeze([
  Object.freeze({
    id: 'new_pledge_online',
    label: 'Online Pledge Registration (NOTTO–ABDM Form 7)',
    shortLabel: 'Online Form 7',
    departmentId: 'central_mohfw_notto',
  }),
  Object.freeze({
    id: 'new_pledge_offline',
    label: 'Paper / Institutional Pledge (THOTA Form 7 + 2 Witnesses)',
    shortLabel: 'Offline Form 7',
    departmentId: 'state_sotto_rotto',
  }),
  Object.freeze({
    id: 'driving_licence_declaration',
    label: 'Driving Licence Organ Declaration (MoRTH Form 2)',
    shortLabel: 'DL Form 2',
    departmentId: 'central_morth_parivahan',
  }),
  Object.freeze({
    id: 'record_update_or_preference_change',
    label: 'Record Update / Preference Modification',
    shortLabel: 'Update Record',
    departmentId: 'central_mohfw_notto',
  }),
  Object.freeze({
    id: 'pledge_withdrawal',
    label: 'Pledge Withdrawal / Cancellation',
    shortLabel: 'Withdraw Pledge',
    departmentId: 'state_sotto_rotto',
  }),
  Object.freeze({
    id: 'family_consent_and_hospital_process',
    label: 'Hospital Coordination & Family Consent (Form 8 / Form 10)',
    shortLabel: 'Hospital & Family',
    departmentId: 'district_hospital_ntorc',
  }),
  Object.freeze({
    id: 'status_check_and_grievance',
    label: 'Status Inquiry, RTI, or Public Grievance Escalation',
    shortLabel: 'Status & Grievance',
    departmentId: 'grievance_redressal',
  }),
]);

export const DEPARTMENT_TYPES = Object.freeze([
  Object.freeze({
    id: 'all',
    label: 'All Departments / Authorities',
  }),
  Object.freeze({
    id: 'central_mohfw_notto',
    label: 'MoHFW / NOTTO / ABDM (Central)',
  }),
  Object.freeze({
    id: 'state_sotto_rotto',
    label: 'State Health / SOTTO / ROTTO',
  }),
  Object.freeze({
    id: 'central_morth_parivahan',
    label: 'MoRTH / State Transport (Parivahan)',
  }),
  Object.freeze({
    id: 'district_hospital_ntorc',
    label: 'District Health / Hospital Transplant Coordinator (NTORC)',
  }),
  Object.freeze({
    id: 'grievance_redressal',
    label: 'Public Grievance / RTI / Citizen Helpline',
  }),
]);

export const FRESHNESS_STATUS = Object.freeze({
  VERIFIED: 'verified',
  REVIEW_DUE_SOON: 'review_due_soon',
  STALE: 'stale',
  MISSING_DATE: 'missing_date',
  UNAVAILABLE: 'unavailable',
  CONFLICTING: 'conflicting',
  INCOMPLETE: 'incomplete',
});

export const HOST_TRUST_TIER = Object.freeze({
  OFFICIAL_GOV_NIC: 'official_gov_nic',
  RECOGNIZED_INSTITUTIONAL_PARTNER: 'recognized_institutional_partner',
  UNTRUSTED_OR_INVALID: 'untrusted_or_invalid',
});

export const LAYER_KIND = Object.freeze({
  OFFICIAL_SOURCE: 'official',
  LOCAL_USER_NOTE: 'local_note',
  DERIVED_GUIDANCE: 'derived',
});

export const SOURCE_AVAILABILITY = Object.freeze({
  ACTIVE: 'active',
  UNAVAILABLE: 'unavailable',
  DEGRADED: 'degraded',
});

export const RECOGNIZED_INSTITUTIONAL_HOSTS = Object.freeze([
  'sottoupdoha.in',
  'www.sottoupdoha.in',
  'rottosottokem.in',
  'www.rottosottokem.in',
]);

export const FORBIDDEN_DATA_KEYS = Object.freeze([
  'aadhaar',
  'aadhaarNumber',
  'abhaId',
  'abhaNumber',
  'pan',
  'panNumber',
  'passportNumber',
  'voterId',
  'drivingLicenceNumber',
  'fullName',
  'donorName',
  'familyMemberName',
  'dateOfBirth',
  'dob',
  'otp',
  'pin',
  'password',
  'bankAccount',
  'upiId',
  'phone',
  'mobile',
  'email',
  'residentialAddress',
  'homeAddress',
  'bloodGroup',
  'medicalHistory',
  'diagnosis',
  'diagnoses',
  'medications',
  'labResults',
  'comorbidities',
  'hivStatus',
  'hepatitisStatus',
  'organHealth',
  'medicalEligibilityResult',
  'isMedicallyEligible',
  'officialSubmissionId',
  'governmentSubmitted',
  'verifiedPledgeStatus',
]);

export const NON_CLAIM_NOTICES = Object.freeze({
  NO_OFFICIAL_SUBMISSION:
    'Independent civic guide only. This workflow does NOT submit organ donation pledges, update government registries, withdraw pledges, or check live official status.',
  NO_MEDICAL_ELIGIBILITY:
    'This workflow never predicts, pre-screens, or decides medical eligibility for organ or tissue donation. Clinical suitability is decided solely at the relevant time by authorized medical professionals and statutory medical boards.',
  NO_LEGAL_VERIFICATION:
    'Rules, forms, and procedures vary by state, hospital, and time. Verify current statutory requirements directly with NOTTO, your State SOTTO, or authorized legal/medical authorities before acting.',
  PRIVACY_LOCAL_ONLY:
    'Do NOT enter Aadhaar, ABHA IDs, mobile numbers, emails, addresses, OTPs, blood group, diagnoses, or medical reports. Optional reference notes are masked and kept in browser memory unless you explicitly opt in to local storage.',
});

export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  const [year, month, day] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function diffDaysUtc(fromIsoDate, toIsoDate) {
  if (!isValidIsoDate(fromIsoDate) || !isValidIsoDate(toIsoDate)) return null;
  const [fy, fm, fd] = fromIsoDate.trim().split('-').map(Number);
  const [ty, tm, td] = toIsoDate.trim().split('-').map(Number);
  const fromMs = Date.UTC(fy, fm - 1, fd);
  const toMs = Date.UTC(ty, tm - 1, td);
  return Math.floor((toMs - fromMs) / (24 * 60 * 60 * 1000));
}

/**
 * Classifies a URL strictly into HTTPS .gov.in/.nic.in, explicitly allowlisted
 * hospital-hosted SOTTO/ROTTO institutional partner domains, or untrusted/invalid.
 */
export function classifySourceUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return {
      isValidUrl: false,
      isHttps: false,
      isOfficialGovDomain: false,
      isSafeClickable: false,
      host: '',
      hostTier: HOST_TRUST_TIER.UNTRUSTED_OR_INVALID,
      reason: 'Missing or empty source URL.',
    };
  }

  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return {
      isValidUrl: false,
      isHttps: false,
      isOfficialGovDomain: false,
      isSafeClickable: false,
      host: '',
      hostTier: HOST_TRUST_TIER.UNTRUSTED_OR_INVALID,
      reason: 'Malformed URL syntax.',
    };
  }

  const host = parsed.hostname.toLowerCase();
  const isHttps = parsed.protocol === 'https:';

  if (!isHttps) {
    return {
      isValidUrl: true,
      isHttps: false,
      isOfficialGovDomain: false,
      isSafeClickable: false,
      host,
      hostTier: HOST_TRUST_TIER.UNTRUSTED_OR_INVALID,
      reason: `Rejected non-HTTPS protocol (${parsed.protocol}).`,
    };
  }

  if (parsed.username || parsed.password) {
    return {
      isValidUrl: true,
      isHttps: true,
      isOfficialGovDomain: false,
      isSafeClickable: false,
      host,
      hostTier: HOST_TRUST_TIER.UNTRUSTED_OR_INVALID,
      reason: 'Embedded credentials in source URL are not allowed.',
    };
  }

  const isGovOrNic =
    host === 'gov.in' ||
    host.endsWith('.gov.in') ||
    host === 'nic.in' ||
    host.endsWith('.nic.in');

  if (isGovOrNic) {
    return {
      isValidUrl: true,
      isHttps: true,
      isOfficialGovDomain: true,
      isSafeClickable: true,
      host,
      hostTier: HOST_TRUST_TIER.OFFICIAL_GOV_NIC,
      reason: 'Verified HTTPS Indian government (.gov.in / .nic.in) host.',
    };
  }

  if (RECOGNIZED_INSTITUTIONAL_HOSTS.includes(host)) {
    return {
      isValidUrl: true,
      isHttps: true,
      isOfficialGovDomain: false,
      isSafeClickable: true,
      host,
      hostTier: HOST_TRUST_TIER.RECOGNIZED_INSTITUTIONAL_PARTNER,
      reason:
        'Hospital-hosted institutional SOTTO/ROTTO partner domain outside .gov.in/.nic.in; cross-check via notto.mohfw.gov.in.',
    };
  }

  return {
    isValidUrl: true,
    isHttps: true,
    isOfficialGovDomain: false,
    isSafeClickable: false,
    host,
    hostTier: HOST_TRUST_TIER.UNTRUSTED_OR_INVALID,
    reason: 'Host is not an official .gov.in/.nic.in domain or allowlisted institutional SOTTO/ROTTO portal.',
  };
}

/**
 * Evaluates source freshness in fail-safe precedence order so higher-risk
 * defects (missing date, unavailable/invalid URL, conflict) are never hidden.
 */
export function evaluateSourceRecord(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const safeSource = source && typeof source === 'object' ? source : {};
  const urlCheck = classifySourceUrl(safeSource.url);
  const effectiveRefDate = isValidIsoDate(referenceDate)
    ? referenceDate
    : DEFAULT_REFERENCE_DATE;
  const ageDays = diffDaysUtc(safeSource.lastVerifiedDate, effectiveRefDate);

  let status = FRESHNESS_STATUS.VERIFIED;
  let explanation = `Verified ${ageDays === 0 ? 'today' : `${ageDays} day(s) ago`} (${safeSource.lastVerifiedDate}).`;
  let isClickable = urlCheck.isSafeClickable;

  if (!urlCheck.isSafeClickable || safeSource.availability === SOURCE_AVAILABILITY.UNAVAILABLE) {
    status = FRESHNESS_STATUS.UNAVAILABLE;
    isClickable = false;
    explanation = !urlCheck.isSafeClickable
      ? `Link suppressed: ${urlCheck.reason}`
      : 'Upstream government portal marked temporarily unavailable; clickable link suppressed. Use the 24x7 NOTTO helpline (1800-11-4770) or retry later.';
  } else if (!isValidIsoDate(safeSource.lastVerifiedDate)) {
    status = FRESHNESS_STATUS.MISSING_DATE;
    explanation =
      'Verification date is missing or invalid; treat time-sensitive details as unverified until confirmed directly with the authority.';
  } else if (safeSource.conflictGroupId) {
    status = FRESHNESS_STATUS.CONFLICTING;
    explanation =
      safeSource.conflictNote ||
      'Multiple sources describe differing procedural wording. Shown side-by-side without guessing a winner.';
  } else if (ageDays > FRESHNESS_THRESHOLDS_DAYS.REVIEW_DUE_MAX) {
    status = FRESHNESS_STATUS.STALE;
    explanation = `Last verified ${ageDays} days ago (${safeSource.lastVerifiedDate}), exceeding the ${FRESHNESS_THRESHOLDS_DAYS.REVIEW_DUE_MAX}-day freshness threshold. Recheck directly on the official portal.`;
  } else if (safeSource.completeness === 'partial') {
    status = FRESHNESS_STATUS.INCOMPLETE;
    explanation =
      safeSource.completenessNote ||
      'Official portal listed, but district-level circular or offline form attachment is incomplete.';
  } else if (ageDays < 0 || ageDays > FRESHNESS_THRESHOLDS_DAYS.VERIFIED_MAX) {
    status = FRESHNESS_STATUS.REVIEW_DUE_SOON;
    explanation =
      ageDays < 0
        ? `Verification date (${safeSource.lastVerifiedDate}) is ahead of the reference date (${effectiveRefDate}); confirm system clock or audit date.`
        : `Last verified ${ageDays} days ago (${safeSource.lastVerifiedDate}); review due soon (threshold: ${FRESHNESS_THRESHOLDS_DAYS.REVIEW_DUE_MAX} days).`;
  }

  return {
    ...safeSource,
    urlCheck,
    ageDays,
    freshnessStatus: status,
    freshnessExplanation: explanation,
    isClickable,
    requiresManualCrossCheck:
      status !== FRESHNESS_STATUS.VERIFIED ||
      urlCheck.hostTier === HOST_TRUST_TIER.RECOGNIZED_INSTITUTIONAL_PARTNER,
  };
}

/**
 * Validates a source record against the versioned contract.
 */
export function validateSourceRecord(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') {
    errors.push('Source id is required.');
  }
  if (!source.title || typeof source.title !== 'string') {
    errors.push('Source title is required.');
  }
  if (!source.authority || typeof source.authority !== 'string') {
    errors.push('Source authority is required.');
  }
  if (!source.jurisdictionCode || typeof source.jurisdictionCode !== 'string') {
    errors.push('Source jurisdictionCode is required.');
  }
  if (!source.departmentId || typeof source.departmentId !== 'string') {
    errors.push('Source departmentId is required.');
  }
  if (!Array.isArray(source.serviceIds) || source.serviceIds.length === 0) {
    errors.push('Source serviceIds must be a non-empty array.');
  }
  if (
    source.availability &&
    !Object.values(SOURCE_AVAILABILITY).includes(source.availability)
  ) {
    errors.push(`Unsupported availability value: ${source.availability}`);
  }
  if (
    source.lastVerifiedDate !== null &&
    source.lastVerifiedDate !== undefined &&
    source.lastVerifiedDate !== '' &&
    !isValidIsoDate(source.lastVerifiedDate)
  ) {
    errors.push(`Invalid lastVerifiedDate: ${source.lastVerifiedDate}`);
  }

  const forbiddenFound = FORBIDDEN_DATA_KEYS.filter((k) =>
    Object.prototype.hasOwnProperty.call(source, k)
  );
  if (forbiddenFound.length > 0) {
    errors.push(`Forbidden PII/health/claim key(s) present: ${forbiddenFound.join(', ')}`);
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates a citizen-entered local preparation reference note.
 * Never accepts official submission claims or sensitive health/ID fields.
 */
export function validateReferenceEntryInput(input) {
  const errors = {};
  const safe = input && typeof input === 'object' ? input : {};
  const stateCode = typeof safe.stateCode === 'string' ? safe.stateCode.trim() : '';
  const customStateName =
    typeof safe.customStateName === 'string' ? safe.customStateName.trim() : '';
  const district = typeof safe.district === 'string' ? safe.district.trim() : '';
  const referenceLabel =
    typeof safe.referenceLabel === 'string' ? safe.referenceLabel.trim() : '';
  const referenceCode =
    typeof safe.referenceCode === 'string' ? safe.referenceCode.trim() : '';
  const note = typeof safe.note === 'string' ? safe.note.trim() : '';

  if (!stateCode) {
    errors.stateCode = 'Select a state/UT or choose "Other State / UT (National Fallback)".';
  }
  if (stateCode === 'other_state_ut' && customStateName.length < 2) {
    errors.customStateName = 'Enter the State or UT name (at least 2 characters) for local notes.';
  }
  if (district.length > 80) {
    errors.district = 'District name must be 80 characters or fewer.';
  }
  if (referenceLabel.length < 3) {
    errors.referenceLabel =
      'Enter a short label (at least 3 characters), e.g., "Saved Form 7 PDF location".';
  } else if (referenceLabel.length > 80) {
    errors.referenceLabel = 'Label must be 80 characters or fewer.';
  }
  if (referenceCode.length > 40) {
    errors.referenceCode =
      'Reference code must be 40 characters or fewer (only the last 4 characters are kept).';
  }
  if (note.length > 400) {
    errors.note = 'Note must be 400 characters or fewer.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
