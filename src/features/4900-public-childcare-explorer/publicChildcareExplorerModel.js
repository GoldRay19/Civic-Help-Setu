/**
 * Reusable jurisdiction-aware data model, official-source provenance validator,
 * childcare facility schema (age range, capacity, operating authority, accessibility,
 * service scope), legally-published inspection & compliance notice ingestion engine,
 * child-privacy & PII guard, official-vs-community separation, and concern routing
 * builder for Issue #4900:
 * Public Childcare Service Quality, Capacity and Inspection Record Explorer.
 *
 * Explicit boundaries & safety invariants:
 *  - NEVER collects, accepts, stores, or displays children's names, images/videos,
 *    DOBs, immunization cards, or individual child attendance logs.
 *  - Strictly distinguishes official .gov.in/.nic.in inspection & compliance findings
 *    (`originType: 'official_record'`) from user-submitted, human-moderated community
 *    feedback (`originType: 'user_submitted'`).
 *  - Separates day-care / crèche services from formal school admission (RTE / Balvatika)
 *    and residential Child-Care Institutions (CCIs under JJ Act, 2015).
 *  - Never guesses a winner on conflicting official records or auto-mutates official records.
 */

import {
  validateJurisdiction,
  getApplicabilityLabel,
  getApplicabilityDetails,
  matchesJurisdiction,
} from '../../services/jurisdictionService.js';
import { redactPersonalData, minimizeForExternal } from '../../utils/dataMinimization.js';
import { sanitizePlainText } from '../../utils/safeContent.js';

export const CHILDCARE_EXPLORER_SCHEMA_VERSION = 1;
export const SUPPRESSION_THRESHOLD = 5;
export const DEFAULT_SOURCE_FRESHNESS_DAYS = 90;

export const AUTHORITY_LEVELS = Object.freeze([
  'central',
  'state',
  'district',
  'municipal',
]);

export const FACILITY_TYPES = Object.freeze([
  'palna_anganwadi_cum_creche',
  'palna_standalone_creche',
  'workplace_maternity_creche',
  'bocw_worksite_creche',
  'mgnrega_worksite_creche',
  'state_municipal_daycare_creche',
]);

export const ACCESSIBILITY_FEATURES = Object.freeze([
  'stepFreeEntrance',
  'accessibleToilet',
  'safeDrinkingWater',
  'lactationPrivateCorner',
  'disabilityInclusionReady',
]);

export const AGE_GROUP_FILTERS = Object.freeze([
  'all',
  'infant_6_18m',
  'toddler_18_36m',
  'preschool_3_6y',
]);

export const INSPECTION_OUTCOMES = Object.freeze([
  'compliant',
  'minor_deficiencies_noted',
  'remediation_directed',
  'temporarily_suspended',
  'unpublished',
]);

export const COMPLIANCE_NOTICE_TYPES = Object.freeze([
  'inspection_summary',
  'compliance_directive',
  'safety_rectification_notice',
  'temporary_suspension_order',
  'restoration_clearance',
]);

export const DATA_STATUSES = Object.freeze([
  'supported',
  'missing',
  'conflicting',
  'unverified',
  'unavailable',
]);

export const LINK_STATUSES = Object.freeze([
  'active',
  'stale',
  'broken',
  'unverified',
]);

export const SUBMISSION_KINDS = Object.freeze([
  'correction_flag',
  'community_feedback',
]);

export const SUBMISSION_CATEGORIES = Object.freeze([
  'wrong_capacity_or_age_range',
  'accessibility_mismatch',
  'missing_facility_record',
  'duplicate_facility_entry',
  'missing_or_outdated_inspection',
  'changed_or_superseded_notice',
  'stale_or_broken_link',
  'conflicting_jurisdiction_data',
  'service_scope_or_hours_feedback',
  'cleanliness_water_safety_feedback',
  'general_correction',
]);

export const REVIEW_DECISIONS = Object.freeze([
  'pending_review',
  'approved',
  'needs_correction',
  'rejected',
  'retired',
]);

export const PROGRESS_STATUSES = Object.freeze([
  'not_started',
  'comparing_facilities',
  'inspections_reviewed',
  'concern_drafted_locally',
  'submitted_to_authority',
]);

export const CHILD_PRIVACY_POLICY_NOTICE =
  'Child-level privacy guarantee: Enrolled children\'s names, photographs/videos, dates of birth, immunization cards, and individual attendance registers are never collected, stored, or displayed.';

export const OFFICIAL_VS_COMMUNITY_NOTICE =
  'Source separation: Official inspection findings and compliance notices link directly to .gov.in / .nic.in authority disclosures. Community feedback is explicitly labelled user-submitted and undergoes human moderation before display; it never auto-modifies official facility or inspection records.';

export const SERVICE_SCOPE_BOUNDARY_NOTICE =
  'Service scope boundary: Publicly supported childcare/crèche facilities offer daytime care and early stimulation. They are distinct from formal school admissions (RTE / Balvatika) and residential Child-Care Institutions (CCIs under the Juvenile Justice Act, 2015).';

export const NON_GUARANTEE_NOTICE =
  'Informational civic explorer only: Sanctioned capacity, accessibility disclosures, and historical inspection summaries do not guarantee seat allotment, admission, or real-time vacancy. Confirm live enrolment directly with the local operating authority.';

const DAY_MS = 86400000;
const ISO_ZONE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{3})?)?(?:Z|[+-]\d{2}:\d{2})$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const YEAR_RE = /^(?:20\d{2}|20\d{2}-\d{2})$/;

const CHILD_AND_SENSITIVE_PATTERNS = [
  {
    code: 'child_name_or_list',
    label: 'child name or enrolled child roster',
    re: /\b(?:child(?:ren)?['’]?s?\s+(?:name|list|roster|profile)|enrolled\s+child(?:ren)?\s*(?:list|names)|student\s+(?:name|list)|baby\s+[A-Z][a-z]{2,}|ward\s+name\s*[:=])\b/i,
  },
  {
    code: 'child_image_or_video',
    label: 'child photograph, image, or video reference',
    re: /\b(?:child(?:ren)?['’]?s?\s+(?:photo(?:graph)?|image|pic(?:ture)?|video|cctv|face)|minor\s+(?:photo|image|video))\b/i,
  },
  {
    code: 'attendance_data',
    label: 'individual child attendance or roll-call record',
    re: /\b(?:individual\s+attendance|daily\s+attendance\s+(?:log|sheet|register|roll)|attendance\s+(?:register|roll|sheet)|roll\s*call|present\s+today\s*[:=]|absent\s+(?:list|children))\b/i,
  },
  {
    code: 'child_health_or_dob',
    label: 'child date of birth, immunization, or birth certificate identifier',
    re: /\b(?:child\s+(?:dob|date\s+of\s+birth|weight|muac|immunization\s+card|vaccination\s+card|aadhaar)|birth\s+certificate\s+no)\b/i,
  },
  {
    code: 'otp',
    label: 'OTP or verification PIN',
    re: /\b(?:otp|one[\s-]?time[\s-]?password|upi[\s-]?pin|mpin|cvv)\b/i,
  },
  {
    code: 'password',
    label: 'password or credential',
    re: /\b(?:password|passcode|secret[\s_-]?key|auth[\s_-]?token|bearer\s+[a-z0-9._-]+)\b/i,
  },
  {
    code: 'aadhaar',
    label: 'Aadhaar-like 12-digit identifier',
    re: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/,
  },
  {
    code: 'pan',
    label: 'PAN identifier',
    re: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i,
  },
  {
    code: 'abha',
    label: 'ABHA health ID pattern',
    re: /\b\d{2}-\d{4}-\d{4}-\d{4}\b/,
  },
  {
    code: 'phone',
    label: 'personal phone number',
    re: /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/,
  },
  {
    code: 'email',
    label: 'email address',
    re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z]{2,}\b/i,
  },
  {
    code: 'raw_file',
    label: 'embedded base64 image or document payload',
    re: /data:(?:image|video|application)\/[a-z0-9.+-]+;base64,/i,
  },
];

const FORBIDDEN_RECORD_KEYS = new Set([
  'childname',
  'childnames',
  'childrennames',
  'enrolledchildren',
  'enrolledchildlist',
  'childphoto',
  'childphotos',
  'childimage',
  'childimages',
  'childvideo',
  'attendance',
  'attendancelist',
  'attendancedata',
  'attendancerecord',
  'attendancerecords',
  'individualattendance',
  'dailyattendance',
  'rollcall',
  'childdob',
  'childageindividual',
  'immunizationcard',
  'guardianname',
  'parentname',
  'parentphone',
  'otp',
  'password',
  'passcode',
  'token',
  'aadhaar',
  'aadhaarnumber',
  'abha',
  'abhaid',
  'pan',
  'pannumber',
  'phone',
  'email',
  'attachmentbase64',
  'rawfile',
  'biometric',
]);

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const text = (v) => (typeof v === 'string' ? v.trim() : '');
const parseZoneTs = (v) => (typeof v === 'string' && ISO_ZONE_RE.test(v.trim()) ? Date.parse(v.trim()) : Number.NaN);

export function isRealDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) return false;
  const trimmed = value.trim();
  const parsed = Date.parse(`${trimmed}T00:00:00Z`);
  return !Number.isNaN(parsed) && new Date(parsed).toISOString().slice(0, 10) === trimmed;
}

/**
 * Validates that a URL uses HTTPS on an official Indian .gov.in or .nic.in domain
 * with no embedded credentials or control characters.
 */
export function isOfficialChildcareUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f-\u009f]/.test(rawUrl)) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return false;
    return /(^|\.)(gov|nic)\.in$/i.test(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Scans strings or nested objects for child-level identifiers, child photos/videos,
 * individual attendance records, PII, OTPs, credentials, or raw file payloads.
 */
export function scanChildPrivacyAndSensitiveInput(input) {
  const findings = [];
  const visit = (value, path) => {
    if (typeof value === 'string') {
      for (const rule of CHILD_AND_SENSITIVE_PATTERNS) {
        rule.re.lastIndex = 0;
        if (rule.re.test(value)) {
          findings.push({ code: rule.code, label: rule.label, path });
        }
      }
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((item, idx) => visit(item, `${path}[${idx}]`));
      return;
    }
    if (isObject(value)) {
      for (const [k, v] of Object.entries(value)) {
        const lower = k.toLowerCase();
        if (FORBIDDEN_RECORD_KEYS.has(lower) && v !== undefined && v !== null && String(v).trim() !== '') {
          findings.push({
            code: `forbidden_key_${lower}`,
            label: `prohibited child-level or sensitive field "${k}"`,
            path: `${path}.${k}`,
          });
        }
        visit(v, `${path}.${k}`);
      }
    }
  };
  visit(input, 'input');
  return {
    safe: findings.length === 0,
    findings,
    message:
      findings.length > 0
        ? `Blocked child-level or sensitive input (${findings.map((f) => f.label).join(', ')}). Never include children's names, photos/videos, attendance sheets, DOBs, Aadhaar/PAN, phone, or email.`
        : '',
  };
}

function scanForbiddenFields(node, path, errors) {
  if (Array.isArray(node)) {
    node.forEach((item, idx) => scanForbiddenFields(item, `${path}[${idx}]`, errors));
    return;
  }
  if (!isObject(node)) return;
  for (const [k, v] of Object.entries(node)) {
    const nextPath = path ? `${path}.${k}` : k;
    if (FORBIDDEN_RECORD_KEYS.has(k.toLowerCase())) {
      errors.push(`${nextPath}: prohibited child-level or sensitive field is not permitted.`);
    }
    scanForbiddenFields(v, nextPath, errors);
  }
}

/**
 * Validates an official source provenance block.
 */
export function validateSourceProvenance(source, { now = Date.now(), label = 'source' } = {}) {
  const errors = [];
  if (!isObject(source)) {
    return [`${label}: source provenance object is required.`];
  }
  if (!text(source.sourceTitle)) errors.push(`${label}.sourceTitle: source title is required.`);
  if (!text(source.issuingAuthority)) errors.push(`${label}.issuingAuthority: issuing authority is required.`);
  if (!isOfficialChildcareUrl(source.sourceUrl)) {
    errors.push(`${label}.sourceUrl: must be an https:// link on an official .gov.in or .nic.in domain.`);
  }
  if (source.linkStatus !== undefined && !LINK_STATUSES.includes(source.linkStatus)) {
    errors.push(`${label}.linkStatus: must be one of ${LINK_STATUSES.join(', ')}.`);
  }
  if (source.publishedAt !== undefined && source.publishedAt !== null && !isRealDate(source.publishedAt)) {
    errors.push(`${label}.publishedAt: must be a real YYYY-MM-DD date.`);
  }
  const verifiedTs = parseZoneTs(source.verifiedAt);
  if (Number.isNaN(verifiedTs)) {
    errors.push(`${label}.verifiedAt: ISO-8601 timestamp with timezone is required.`);
  } else if (verifiedTs > now + DAY_MS) {
    errors.push(`${label}.verifiedAt: verification timestamp cannot be in the future.`);
  }
  if (source.freshnessDays !== undefined && (!Number.isInteger(source.freshnessDays) || source.freshnessDays <= 0)) {
    errors.push(`${label}.freshnessDays: must be a positive integer.`);
  }
  return errors;
}

/**
 * Evaluates source freshness, expiration, broken links, and unverified timestamps
 * using exact millisecond boundaries.
 */
export function evaluateSourceStatus(
  source,
  { now = Date.now(), freshnessDays = DEFAULT_SOURCE_FRESHNESS_DAYS, effectiveTo = null } = {}
) {
  const verifiedMs = parseZoneTs(source?.verifiedAt);
  const linkStatus = source?.linkStatus || 'active';
  const expiryMs =
    typeof effectiveTo === 'string' && isRealDate(effectiveTo)
      ? Date.parse(`${effectiveTo}T23:59:59.999Z`) + 1
      : Number.NaN;

  if (!Number.isNaN(expiryMs) && now >= expiryMs) {
    return {
      status: 'expired',
      isCurrent: false,
      label: 'Expired circular / validity window',
      warning: 'Effective validity date has passed. Verify current status with the operating authority.',
    };
  }

  if (linkStatus === 'broken') {
    return {
      status: 'broken_link',
      isCurrent: false,
      label: 'Broken / unavailable authority link',
      warning: 'Official portal link could not be reached during verification. Use the authority escalation pathway below.',
    };
  }

  if (Number.isNaN(verifiedMs) || verifiedMs > now + DAY_MS || linkStatus === 'unverified') {
    return {
      status: 'unverified',
      isCurrent: false,
      label: 'Unverified source timestamp',
      warning: 'Verification timestamp is missing, future-dated, or unverified.',
    };
  }

  const ageMs = Math.max(0, now - verifiedMs);
  const ageDays = Math.floor(ageMs / DAY_MS);
  const maxDays =
    Number.isInteger(source?.freshnessDays) && source.freshnessDays > 0
      ? source.freshnessDays
      : freshnessDays;

  if (linkStatus === 'stale' || ageMs > maxDays * DAY_MS) {
    return {
      status: 'stale',
      ageDays,
      maxDays,
      isCurrent: false,
      label: `Stale check (${ageDays}d old; limit ${maxDays}d)`,
      warning: `Last verified ${ageDays} days ago, exceeding the ${maxDays}-day verification window.`,
    };
  }

  return {
    status: 'current',
    ageDays,
    maxDays,
    isCurrent: true,
    label: `Verified ${ageDays}d ago`,
    warning: null,
  };
}

function validateCommonJurisdictionAndDates(record, errors, { yearField = 'schemeYear' } = {}) {
  if (!text(record.id) || !SLUG_RE.test(record.id)) {
    errors.push('id: lowercase kebab-case identifier is required.');
  }
  if (!text(record.authorityId) || !SLUG_RE.test(record.authorityId)) {
    errors.push('authorityId: lowercase kebab-case authority identifier is required.');
  }
  if (!text(record.authorityName)) errors.push('authorityName: authority name is required.');
  if (!DATA_STATUSES.includes(record.dataStatus)) {
    errors.push(`dataStatus: must be one of ${DATA_STATUSES.join(', ')}.`);
  }
  if (!text(record[yearField]) || !YEAR_RE.test(String(record[yearField]).trim())) {
    errors.push(`${yearField}: visible scheme/registry year (e.g. "2026" or "2026-27") is required.`);
  }
  if (!isRealDate(record.effectiveFrom)) {
    errors.push('effectiveFrom: valid YYYY-MM-DD effective start date is required.');
  }
  if (record.effectiveTo !== null && record.effectiveTo !== undefined) {
    if (!isRealDate(record.effectiveTo)) {
      errors.push('effectiveTo: must be null or a valid YYYY-MM-DD date.');
    } else if (isRealDate(record.effectiveFrom) && record.effectiveTo < record.effectiveFrom) {
      errors.push('effectiveTo: cannot precede effectiveFrom.');
    }
  }
  const jErrors = validateJurisdiction(record.jurisdiction);
  jErrors.forEach((e) => errors.push(`jurisdiction: ${e}`));
}

/**
 * Validates a jurisdiction-aware childcare operating or oversight authority record.
 */
export function validateAuthorityRecord(record, { now = Date.now() } = {}) {
  const errors = [];
  if (!isObject(record)) return ['Authority record must be an object.'];
  scanForbiddenFields(record, '', errors);
  validateCommonJurisdictionAndDates(record, errors, { yearField: 'schemeYear' });

  if (!AUTHORITY_LEVELS.includes(record.authorityLevel)) {
    errors.push(`authorityLevel: must be one of ${AUTHORITY_LEVELS.join(', ')}.`);
  }
  if (!text(record.administeringScheme)) {
    errors.push('administeringScheme: administering scheme or statutory act is required.');
  }
  if (!text(record.complaintOfficeTitle)) {
    errors.push('complaintOfficeTitle: designated grievance/complaint office title is required.');
  }
  if (!isOfficialChildcareUrl(record.complaintPortalUrl)) {
    errors.push('complaintPortalUrl: official .gov.in / .nic.in grievance portal URL is required.');
  }
  errors.push(...validateSourceProvenance(record.source, { now, label: 'source' }));
  const privacy = scanChildPrivacyAndSensitiveInput(record);
  if (!privacy.safe) errors.push(privacy.message);
  return errors;
}

/**
 * Validates a public childcare facility profile with explicit fields for
 * age range, capacity, operating authority, accessibility, and service scope.
 */
export function validateChildcareFacilityRecord(record, { now = Date.now() } = {}) {
  const errors = [];
  if (!isObject(record)) return ['Facility record must be an object.'];
  scanForbiddenFields(record, '', errors);
  validateCommonJurisdictionAndDates(record, errors, { yearField: 'schemeYear' });

  if (!text(record.facilityName)) errors.push('facilityName: facility display name is required.');
  if (!FACILITY_TYPES.includes(record.facilityType)) {
    errors.push(`facilityType: must be one of ${FACILITY_TYPES.join(', ')}.`);
  }
  if (record.originType !== 'official_record') {
    errors.push('originType: official facility records must have originType "official_record".');
  }

  // Age range validation
  if (!isObject(record.ageRange)) {
    errors.push('ageRange: age range object is required.');
  } else {
    if (!Number.isInteger(record.ageRange.minMonths) || record.ageRange.minMonths < 0) {
      errors.push('ageRange.minMonths: non-negative integer is required.');
    }
    if (!Number.isInteger(record.ageRange.maxMonths) || record.ageRange.maxMonths <= 0) {
      errors.push('ageRange.maxMonths: positive integer is required.');
    }
    if (
      Number.isInteger(record.ageRange.minMonths) &&
      Number.isInteger(record.ageRange.maxMonths) &&
      record.ageRange.maxMonths < record.ageRange.minMonths
    ) {
      errors.push('ageRange.maxMonths: cannot be less than minMonths.');
    }
    if (!text(record.ageRange.label)) errors.push('ageRange.label: human-readable age range is required.');
  }

  // Capacity validation (aggregate facility capacity only — never individual attendance!)
  if (!isObject(record.capacity)) {
    errors.push('capacity: aggregate capacity object is required.');
  } else {
    if (
      record.capacity.sanctionedCapacity !== null &&
      (!Number.isInteger(record.capacity.sanctionedCapacity) || record.capacity.sanctionedCapacity <= 0)
    ) {
      errors.push('capacity.sanctionedCapacity: must be a positive integer or null if unpublished.');
    }
    if (!text(record.capacity.occupancyBand)) {
      errors.push('capacity.occupancyBand: aggregate occupancy band or unpublished status is required.');
    }
    if (!text(record.capacity.staffingNormSummary)) {
      errors.push('capacity.staffingNormSummary: staffing norm summary is required.');
    }
  }

  // Operating authority validation
  if (!isObject(record.operatingAuthority)) {
    errors.push('operatingAuthority: operating authority object is required.');
  } else {
    if (!text(record.operatingAuthority.operatorName)) {
      errors.push('operatingAuthority.operatorName: operator or department name is required.');
    }
    if (!text(record.operatingAuthority.supervisoryOfficer)) {
      errors.push('operatingAuthority.supervisoryOfficer: supervisory officer role is required.');
    }
    if (!text(record.operatingAuthority.administeringScheme)) {
      errors.push('operatingAuthority.administeringScheme: administering scheme is required.');
    }
  }

  // Accessibility validation
  if (!isObject(record.accessibility)) {
    errors.push('accessibility: accessibility object is required.');
  } else {
    for (const flag of ACCESSIBILITY_FEATURES) {
      if (typeof record.accessibility[flag] !== 'boolean' && record.accessibility[flag] !== 'unpublished') {
        errors.push(`accessibility.${flag}: must be boolean or "unpublished".`);
      }
    }
    if (!text(record.accessibility.summary)) {
      errors.push('accessibility.summary: plain-language accessibility summary is required.');
    }
  }

  // Service scope validation
  if (!isObject(record.serviceScope)) {
    errors.push('serviceScope: service scope object is required.');
  } else {
    if (!text(record.serviceScope.operatingHours)) {
      errors.push('serviceScope.operatingHours: operating hours summary is required.');
    }
    if (!Array.isArray(record.serviceScope.coreServices) || record.serviceScope.coreServices.length === 0) {
      errors.push('serviceScope.coreServices: non-empty list of core childcare services is required.');
    }
    if (!text(record.serviceScope.nonScopeBoundary)) {
      errors.push('serviceScope.nonScopeBoundary: explicit boundary statement (distinct from RTE schools & CCIs) is required.');
    }
  }

  if (record.revision !== undefined && (!Number.isInteger(record.revision) || record.revision < 1)) {
    errors.push('revision: positive integer revision is required.');
  }
  errors.push(...validateSourceProvenance(record.source, { now, label: 'source' }));
  const privacy = scanChildPrivacyAndSensitiveInput(record);
  if (!privacy.safe) errors.push(privacy.message);
  return errors;
}

/**
 * Validates an official legally-published inspection summary or public compliance notice.
 */
export function validateInspectionSummaryRecord(record, { now = Date.now() } = {}) {
  const errors = [];
  if (!isObject(record)) return ['Inspection record must be an object.'];
  scanForbiddenFields(record, '', errors);

  if (!text(record.id) || !SLUG_RE.test(record.id)) {
    errors.push('id: lowercase kebab-case inspection record id is required.');
  }
  if (!text(record.facilityId) || !SLUG_RE.test(record.facilityId)) {
    errors.push('facilityId: lowercase kebab-case facility identifier is required.');
  }
  if (!text(record.authorityId) || !SLUG_RE.test(record.authorityId)) {
    errors.push('authorityId: lowercase kebab-case authority identifier is required.');
  }
  if (record.originType !== 'official_record') {
    errors.push('originType: inspection & compliance records must have originType "official_record".');
  }
  if (!COMPLIANCE_NOTICE_TYPES.includes(record.noticeType)) {
    errors.push(`noticeType: must be one of ${COMPLIANCE_NOTICE_TYPES.join(', ')}.`);
  }
  if (!INSPECTION_OUTCOMES.includes(record.summaryOutcome)) {
    errors.push(`summaryOutcome: must be one of ${INSPECTION_OUTCOMES.join(', ')}.`);
  }
  if (typeof record.legallyPublished !== 'boolean') {
    errors.push('legallyPublished: boolean indicating whether the summary is legally published is required.');
  }
  if (record.inspectionDate !== null && record.inspectionDate !== undefined && !isRealDate(record.inspectionDate)) {
    errors.push('inspectionDate: must be null or a valid YYYY-MM-DD date.');
  }
  if (record.correctiveDeadline !== null && record.correctiveDeadline !== undefined && !isRealDate(record.correctiveDeadline)) {
    errors.push('correctiveDeadline: must be null or a valid YYYY-MM-DD date.');
  }
  if (!DATA_STATUSES.includes(record.dataStatus)) {
    errors.push(`dataStatus: must be one of ${DATA_STATUSES.join(', ')}.`);
  }
  if (!text(record.summaryText)) {
    errors.push('summaryText: facility-level inspection summary text is required.');
  }
  if (!Array.isArray(record.keyFindings)) {
    errors.push('keyFindings: array of facility-level findings is required.');
  }
  errors.push(...validateSourceProvenance(record.source, { now, label: 'source' }));
  const privacy = scanChildPrivacyAndSensitiveInput(record);
  if (!privacy.safe) errors.push(privacy.message);
  return errors;
}

/**
 * Validates a community feedback or correction record, ensuring strict
 * user-submitted labelling, moderation state consistency, and zero child-level data.
 */
export function validateCommunityFeedbackRecord(record) {
  const errors = [];
  if (!isObject(record)) return ['Community feedback record must be an object.'];
  scanForbiddenFields(record, '', errors);

  if (!text(record.id)) errors.push('id: feedback identifier is required.');
  if (record.originType !== 'user_submitted') {
    errors.push('originType: community feedback must always carry originType "user_submitted".');
  }
  if (!SUBMISSION_KINDS.includes(record.submissionKind)) {
    errors.push(`submissionKind: must be one of ${SUBMISSION_KINDS.join(', ')}.`);
  }
  if (!SUBMISSION_CATEGORIES.includes(record.category)) {
    errors.push(`category: must be one of ${SUBMISSION_CATEGORIES.join(', ')}.`);
  }
  if (!REVIEW_DECISIONS.includes(record.moderationStatus)) {
    errors.push(`moderationStatus: must be one of ${REVIEW_DECISIONS.join(', ')}.`);
  }
  if (typeof record.moderated !== 'boolean') {
    errors.push('moderated: boolean moderation flag is required.');
  } else if (record.moderationStatus === 'pending_review' && record.moderated) {
    errors.push('moderated: pending_review entries cannot be marked moderated.');
  } else if (record.moderationStatus !== 'pending_review' && !record.moderated) {
    errors.push('moderated: reviewed entries must set moderated=true.');
  }
  if (text(record.details).length < 10) {
    errors.push('details: description must be at least 10 characters.');
  }
  const privacy = scanChildPrivacyAndSensitiveInput(record);
  if (!privacy.safe) errors.push(privacy.message);
  return errors;
}

/**
 * Ingests an official inspection summary or compliance notice into an existing list:
 * - Validates schema, official .gov.in/.nic.in provenance, and zero child-level privacy.
 * - Resolves supersession (`corrects` field) without deleting prior history.
 * - Flags duplicate IDs or conflicting active records for the same facility & date.
 */
export function ingestOfficialInspectionOrNotice(existingRecords = [], incomingRecord, { now = Date.now() } = {}) {
  const errors = validateInspectionSummaryRecord(incomingRecord, { now });
  if (errors.length > 0) {
    return { ok: false, errors, records: existingRecords, alerts: [] };
  }

  const alerts = [];
  if (existingRecords.some((r) => r.id === incomingRecord.id)) {
    return {
      ok: false,
      errors: [`Duplicate inspection/notice id "${incomingRecord.id}" rejected without overwriting existing record.`],
      records: existingRecords,
      alerts,
    };
  }

  const updated = existingRecords.map((record) => {
    if (incomingRecord.corrects && record.id === incomingRecord.corrects) {
      alerts.push(`Supersedes prior notice "${record.id}" (archived as corrected).`);
      return {
        ...record,
        archived: true,
        archivedBecause: 'corrected',
        supersededBy: incomingRecord.id,
      };
    }
    if (
      !record.archived &&
      record.facilityId === incomingRecord.facilityId &&
      record.noticeType === incomingRecord.noticeType &&
      record.inspectionDate &&
      record.inspectionDate === incomingRecord.inspectionDate &&
      record.summaryOutcome !== incomingRecord.summaryOutcome &&
      incomingRecord.corrects !== record.id
    ) {
      alerts.push(
        `Conflicting ${incomingRecord.noticeType} outcomes recorded for "${incomingRecord.facilityId}" on ${incomingRecord.inspectionDate}.`
      );
      return {
        ...record,
        conflictFlag: true,
      };
    }
    return record;
  });

  const hasConflict = updated.some((r) => r.conflictFlag && r.facilityId === incomingRecord.facilityId);
  const nextRecord = {
    ...incomingRecord,
    isChangedNotice: Boolean(incomingRecord.corrects),
    conflictFlag: hasConflict,
  };

  return {
    ok: true,
    errors: [],
    alerts,
    ingestedRecord: nextRecord,
    records: [nextRecord, ...updated],
  };
}

/**
 * Projects a strictly allow-listed public facility profile with zero child-level fields.
 */
export function projectPublicFacilityProfile(facility) {
  if (!isObject(facility)) return null;
  return {
    id: sanitizePlainText(facility.id || '', { max: 120, multiline: false }),
    authorityId: sanitizePlainText(facility.authorityId || '', { max: 120, multiline: false }),
    authorityName: sanitizePlainText(facility.authorityName || '', { max: 200, multiline: false }),
    facilityName: sanitizePlainText(facility.facilityName || '', { max: 200, multiline: false }),
    facilityType: facility.facilityType,
    originType: 'official_record',
    jurisdiction: facility.jurisdiction,
    jurisdictionLabel: facility.jurisdictionLabel || getApplicabilityLabel({ jurisdiction: facility.jurisdiction }),
    schemeYear: facility.schemeYear,
    effectiveFrom: facility.effectiveFrom,
    effectiveTo: facility.effectiveTo || null,
    dataStatus: facility.dataStatus,
    revision: facility.revision || 1,
    ageRange: {
      minMonths: facility.ageRange?.minMonths ?? 0,
      maxMonths: facility.ageRange?.maxMonths ?? 72,
      label: sanitizePlainText(facility.ageRange?.label || '', { max: 100, multiline: false }),
    },
    capacity: {
      sanctionedCapacity: facility.capacity?.sanctionedCapacity ?? null,
      occupancyBand: sanitizePlainText(facility.capacity?.occupancyBand || 'Unpublished', { max: 120, multiline: false }),
      staffingNormSummary: sanitizePlainText(facility.capacity?.staffingNormSummary || '', { max: 200, multiline: false }),
      publishedAt: facility.capacity?.publishedAt || facility.source?.publishedAt || null,
    },
    operatingAuthority: {
      operatorName: sanitizePlainText(facility.operatingAuthority?.operatorName || '', { max: 200, multiline: false }),
      supervisoryOfficer: sanitizePlainText(facility.operatingAuthority?.supervisoryOfficer || '', { max: 200, multiline: false }),
      administeringScheme: sanitizePlainText(facility.operatingAuthority?.administeringScheme || '', { max: 200, multiline: false }),
      facilityCode: sanitizePlainText(facility.operatingAuthority?.facilityCode || 'Unpublished', { max: 80, multiline: false }),
    },
    accessibility: {
      stepFreeEntrance: facility.accessibility?.stepFreeEntrance ?? 'unpublished',
      accessibleToilet: facility.accessibility?.accessibleToilet ?? 'unpublished',
      safeDrinkingWater: facility.accessibility?.safeDrinkingWater ?? 'unpublished',
      lactationPrivateCorner: facility.accessibility?.lactationPrivateCorner ?? 'unpublished',
      disabilityInclusionReady: facility.accessibility?.disabilityInclusionReady ?? 'unpublished',
      summary: sanitizePlainText(facility.accessibility?.summary || '', { max: 400, multiline: false }),
    },
    serviceScope: {
      operatingHours: sanitizePlainText(facility.serviceScope?.operatingHours || '', { max: 160, multiline: false }),
      coreServices: Array.isArray(facility.serviceScope?.coreServices)
        ? facility.serviceScope.coreServices.map((s) => sanitizePlainText(String(s), { max: 120, multiline: false }))
        : [],
      nonScopeBoundary: sanitizePlainText(facility.serviceScope?.nonScopeBoundary || SERVICE_SCOPE_BOUNDARY_NOTICE, {
        max: 400,
        multiline: false,
      }),
    },
    source: facility.source,
  };
}

/**
 * Projects a strictly allow-listed public inspection / compliance notice record.
 */
export function projectPublicInspectionRecord(record) {
  if (!isObject(record)) return null;
  return {
    id: sanitizePlainText(record.id || '', { max: 120, multiline: false }),
    facilityId: sanitizePlainText(record.facilityId || '', { max: 120, multiline: false }),
    authorityId: sanitizePlainText(record.authorityId || '', { max: 120, multiline: false }),
    originType: 'official_record',
    noticeType: record.noticeType,
    summaryOutcome: record.summaryOutcome,
    legallyPublished: Boolean(record.legallyPublished),
    inspectionDate: record.inspectionDate || null,
    correctiveDeadline: record.correctiveDeadline || null,
    complianceStatus: sanitizePlainText(record.complianceStatus || '', { max: 120, multiline: false }),
    summaryText: sanitizePlainText(record.summaryText || '', { max: 800, multiline: true }),
    keyFindings: Array.isArray(record.keyFindings)
      ? record.keyFindings.map((item) => sanitizePlainText(String(item), { max: 240, multiline: false }))
      : [],
    dataStatus: record.dataStatus,
    corrects: record.corrects || null,
    archived: Boolean(record.archived),
    archivedBecause: record.archivedBecause || null,
    supersededBy: record.supersededBy || null,
    isChangedNotice: Boolean(record.isChangedNotice),
    conflictFlag: Boolean(record.conflictFlag),
    source: record.source,
  };
}

/**
 * Projects a strictly allow-listed user-submitted community feedback entry with explicit moderation labels.
 */
export function projectPublicCommunityFeedback(entry) {
  if (!isObject(entry)) return null;
  return {
    id: sanitizePlainText(entry.id || '', { max: 100, multiline: false }),
    facilityId: entry.facilityId ? sanitizePlainText(entry.facilityId, { max: 120, multiline: false }) : null,
    authorityId: sanitizePlainText(entry.authorityId || '', { max: 120, multiline: false }),
    jurisdictionLabel: sanitizePlainText(entry.jurisdictionLabel || '', { max: 160, multiline: false }),
    schemeYear: sanitizePlainText(entry.schemeYear || '', { max: 20, multiline: false }),
    submissionKind: SUBMISSION_KINDS.includes(entry.submissionKind) ? entry.submissionKind : 'community_feedback',
    category: entry.category,
    details: sanitizePlainText(entry.details || '', { max: 1200, multiline: true }),
    observedDate: entry.observedDate || null,
    originType: 'user_submitted',
    originLabel: entry.moderated ? 'User-submitted · Moderated' : 'User-submitted · Pending review',
    moderated: entry.moderationStatus !== 'pending_review',
    moderationStatus: entry.moderationStatus,
    moderatedAt: entry.moderatedAt || null,
    moderationNote: entry.moderationNote ? sanitizePlainText(entry.moderationNote, { max: 300, multiline: false }) : null,
    createdAt: entry.createdAt || null,
  };
}

/**
 * Aggregates community feedback and correction counts while suppressing small cells (< 5).
 */
export function buildFeedbackAndCorrectionSummary(entries = [], { suppressBelow = SUPPRESSION_THRESHOLD } = {}) {
  const byCategory = {};
  const byJurisdiction = {};
  const byKind = { correction_flag: 0, community_feedback: 0 };

  for (const item of entries) {
    if (!item) continue;
    const cat = item.category || 'general_correction';
    const jur = item.jurisdictionLabel || 'Unknown';
    const kind = item.submissionKind === 'correction_flag' ? 'correction_flag' : 'community_feedback';
    byCategory[cat] = (byCategory[cat] || 0) + 1;
    byJurisdiction[jur] = (byJurisdiction[jur] || 0) + 1;
    byKind[kind] += 1;
  }

  const mask = (counts) =>
    Object.fromEntries(
      Object.entries(counts).map(([k, count]) => [
        k,
        {
          suppressed: count > 0 && count < suppressBelow,
          display: count > 0 && count < suppressBelow ? `< ${suppressBelow}` : String(count),
          count: count > 0 && count < suppressBelow ? null : count,
        },
      ])
    );

  return {
    totalSubmissions: entries.length,
    suppressionThreshold: suppressBelow,
    byKind: mask(byKind),
    byCategory: mask(byCategory),
    byJurisdiction: mask(byJurisdiction),
  };
}

function matchesAgeGroup(facility, ageGroup) {
  if (!ageGroup || ageGroup === 'all') return true;
  const min = facility.ageRange?.minMonths ?? 0;
  const max = facility.ageRange?.maxMonths ?? 72;
  if (ageGroup === 'infant_6_18m') return min <= 18 && max >= 6;
  if (ageGroup === 'toddler_18_36m') return min <= 36 && max >= 18;
  if (ageGroup === 'preschool_3_6y') return max >= 36;
  return true;
}

/**
 * Resolves facility & inspection snapshots, supersession chains, freshness status,
 * jurisdiction filters, accessibility filters, duplicate/conflict alerts, and separated
 * official vs. moderated community views.
 */
export function buildChildcareExplorerSnapshot({
  authorities = [],
  facilities = [],
  inspections = [],
  communityFeedback = [],
  filters = {},
  now = Date.now(),
} = {}) {
  const correctedAuthorityIds = new Set(authorities.map((a) => a.corrects).filter(Boolean));
  const correctedFacilityIds = new Set(facilities.map((f) => f.corrects).filter(Boolean));
  const correctedInspectionIds = new Set(inspections.map((i) => i.corrects).filter(Boolean));

  const authorityById = new Map(authorities.map((a) => [a.id, a]));

  const resolvedAuthorities = authorities.map((auth) => {
    const sourceEval = evaluateSourceStatus(auth.source, { now, effectiveTo: auth.effectiveTo });
    const archivedBecause = correctedAuthorityIds.has(auth.id)
      ? 'corrected'
      : sourceEval.status === 'expired'
        ? 'expired'
        : null;
    return {
      ...auth,
      jurisdictionLabel: getApplicabilityLabel({ jurisdiction: auth.jurisdiction }),
      jurisdictionDetails: getApplicabilityDetails({ jurisdiction: auth.jurisdiction }),
      sourceStatus: sourceEval,
      archived: Boolean(archivedBecause),
      archivedBecause,
      isChangedNotice: Boolean(auth.corrects),
    };
  });

  const resolvedInspections = inspections.map((ins) => {
    const sourceEval = evaluateSourceStatus(ins.source, { now, effectiveTo: ins.effectiveTo || null });
    const archivedBecause = ins.archivedBecause || (correctedInspectionIds.has(ins.id) ? 'corrected' : null);
    const projected = projectPublicInspectionRecord(ins);
    return {
      ...projected,
      sourceStatus: sourceEval,
      archived: Boolean(archivedBecause),
      archivedBecause,
      isChangedNotice: Boolean(ins.corrects),
      effectiveStatus:
        ins.dataStatus === 'missing' || ins.dataStatus === 'unavailable' || !ins.legallyPublished
          ? ins.dataStatus === 'unavailable'
            ? 'unavailable'
            : 'missing'
          : ins.conflictFlag
            ? 'conflicting'
            : sourceEval.status,
    };
  });

  const facilityKeyGroups = new Map();
  for (const fac of facilities) {
    if (correctedFacilityIds.has(fac.id)) continue;
    const key = `${fac.facilityName.trim().toLowerCase()}|${(fac.jurisdiction?.states || []).join(',').toLowerCase()}|${(fac.jurisdiction?.districts || []).join(',').toLowerCase()}`;
    const list = facilityKeyGroups.get(key) || [];
    list.push(fac.id);
    facilityKeyGroups.set(key, list);
  }

  const resolvedFacilities = facilities.map((fac) => {
    const sourceEval = evaluateSourceStatus(fac.source, { now, effectiveTo: fac.effectiveTo });
    const archivedBecause = correctedFacilityIds.has(fac.id)
      ? 'corrected'
      : sourceEval.status === 'expired'
        ? 'expired'
        : null;

    const facInspections = resolvedInspections
      .filter((i) => i.facilityId === fac.id)
      .sort((a, b) => String(b.inspectionDate || '').localeCompare(String(a.inspectionDate || '')));

    const activeInspections = facInspections.filter((i) => !i.archived);
    const latestInspection = activeInspections[0] || facInspections[0] || null;
    const conflictInspections = activeInspections.filter((i) => i.conflictFlag || i.dataStatus === 'conflicting');

    const dupKey = `${fac.facilityName.trim().toLowerCase()}|${(fac.jurisdiction?.states || []).join(',').toLowerCase()}|${(fac.jurisdiction?.districts || []).join(',').toLowerCase()}`;
    const duplicateIds = (facilityKeyGroups.get(dupKey) || []).filter((id) => id !== fac.id);

    const facFeedback = communityFeedback
      .filter((fb) => fb.facilityId === fac.id && fb.moderationStatus === 'approved')
      .map(projectPublicCommunityFeedback);

    const effectiveStatus =
      fac.dataStatus === 'conflicting' || conflictInspections.length > 0
        ? 'conflicting'
        : fac.dataStatus === 'missing' || fac.dataStatus === 'unavailable'
          ? fac.dataStatus
          : archivedBecause === 'corrected'
            ? 'changed'
            : sourceEval.status;

    const projected = projectPublicFacilityProfile(fac);
    const authority = authorityById.get(fac.authorityId) || null;

    return {
      ...projected,
      authority,
      jurisdictionDetails: getApplicabilityDetails({ jurisdiction: fac.jurisdiction }),
      sourceStatus: sourceEval,
      effectiveStatus,
      archived: Boolean(archivedBecause),
      archivedBecause,
      isChangedNotice: Boolean(fac.corrects),
      duplicateIds,
      hasDuplicateFlag: duplicateIds.length > 0,
      hasInspectionConflict: conflictInspections.length > 0,
      inspections: facInspections,
      latestInspection,
      moderatedFeedback: facFeedback,
    };
  });

  const searchLower = text(filters.search).toLowerCase();
  const stateFilter = text(filters.state);
  const districtFilter = text(filters.district);
  const authorityLevelFilter = text(filters.authorityLevel);
  const facilityTypeFilter = text(filters.facilityType);
  const ageGroupFilter = text(filters.ageGroup || 'all');
  const accessibilityFilter = text(filters.accessibilityFeature);
  const freshnessFilter = text(filters.freshnessStatus);
  const includeArchived = Boolean(filters.includeArchived);

  const filteredFacilities = resolvedFacilities.filter((fac) => {
    if (!includeArchived && fac.archived) return false;
    if (stateFilter && stateFilter !== 'All') {
      const matchesPlace = matchesJurisdiction(
        { jurisdiction: fac.jurisdiction },
        { state: stateFilter, district: districtFilter || 'All' }
      );
      if (!matchesPlace) return false;
    } else if (districtFilter && districtFilter !== 'All') {
      const districts = (fac.jurisdiction?.districts || []).map((d) => d.toLowerCase());
      if (!districts.includes(districtFilter.toLowerCase())) return false;
    }
    if (authorityLevelFilter && authorityLevelFilter !== 'All') {
      if (fac.authority?.authorityLevel !== authorityLevelFilter) return false;
    }
    if (facilityTypeFilter && facilityTypeFilter !== 'All') {
      if (fac.facilityType !== facilityTypeFilter) return false;
    }
    if (!matchesAgeGroup(fac, ageGroupFilter)) return false;
    if (accessibilityFilter && accessibilityFilter !== 'All') {
      if (fac.accessibility?.[accessibilityFilter] !== true) return false;
    }
    if (freshnessFilter && freshnessFilter !== 'All') {
      if (fac.effectiveStatus !== freshnessFilter && fac.sourceStatus.status !== freshnessFilter) return false;
    }
    if (searchLower) {
      const haystack = [
        fac.facilityName,
        fac.authorityName,
        fac.jurisdictionLabel,
        fac.operatingAuthority?.operatorName,
        fac.operatingAuthority?.administeringScheme,
        fac.operatingAuthority?.facilityCode,
        fac.serviceScope?.operatingHours,
        fac.latestInspection?.summaryText,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(searchLower)) return false;
    }
    return true;
  });

  const moderatedCommunityFeedback = communityFeedback
    .filter((fb) => fb.moderationStatus === 'approved')
    .map(projectPublicCommunityFeedback);

  return {
    authorities: resolvedAuthorities,
    facilities: filteredFacilities,
    allFacilitiesCount: resolvedFacilities.filter((f) => !f.archived).length,
    inspections: resolvedInspections,
    moderatedCommunityFeedback,
    feedbackSummary: buildFeedbackAndCorrectionSummary(communityFeedback),
  };
}

/**
 * Generates a privacy-safe concern / escalation packet for the responsible authority.
 * Never prompts for or embeds children's names, images, or individual attendance data.
 */
export function buildPrintableChildcareConcernPacket({
  facility,
  authority,
  latestInspection,
  concernCategory = 'general_correction',
  observationNote = '',
  checkedChecklistIds = [],
} = {}) {
  const safeNote = sanitizePlainText(observationNote || '', { max: 800, multiline: true });
  const privacy = scanChildPrivacyAndSensitiveInput({ safeNote });
  const redactedNote = privacy.safe ? safeNote : redactPersonalData(safeNote);

  const facilityLine = facility
    ? `${facility.facilityName} (${facility.operatingAuthority?.facilityCode || facility.id})`
    : '[FILL OFFLINE: Childcare Facility Name / Code]';
  const jurisdictionLine = facility?.jurisdictionLabel || authority?.jurisdictionLabel || '[FILL OFFLINE: State / District / Ward]';
  const authorityOffice =
    authority?.complaintOfficeTitle ||
    facility?.operatingAuthority?.supervisoryOfficer ||
    'Child Development Project Officer (CDPO) / District Programme Officer (WCD)';
  const authorityPortal = authority?.complaintPortalUrl || 'https://wcd.nic.in';

  const lines = [
    'PUBLIC CHILDCARE SERVICE QUALITY & COMPLIANCE CONCERN SUMMARY',
    '================================================================',
    'Generated by Civic Help Setu (Offline/Privacy-Safe Caregiver Packet)',
    '',
    `Facility: ${facilityLine}`,
    `Jurisdiction: ${jurisdictionLine}`,
    `Scheme / Registry Year: ${facility?.schemeYear || authority?.schemeYear || '2026-27'}`,
    `Operating Authority: ${facility?.operatingAuthority?.operatorName || authority?.authorityName || '[FILL OFFLINE]'}`,
    `Age Range & Sanctioned Capacity: ${facility?.ageRange?.label || 'N/A'} | Capacity: ${facility?.capacity?.sanctionedCapacity ?? 'Unpublished'}`,
    `Official Source URL: ${facility?.source?.sourceUrl || authority?.source?.sourceUrl || 'https://wcd.nic.in'}`,
    `Source Verified At: ${facility?.source?.verifiedAt || authority?.source?.verifiedAt || 'Unverified'}`,
    '',
    'LATEST OFFICIAL INSPECTION / COMPLIANCE REFERENCE:',
    latestInspection
      ? `- Outcome: ${latestInspection.summaryOutcome} (${latestInspection.inspectionDate || 'Date unpublished'}) | Source: ${latestInspection.source?.sourceUrl}`
      : '- No published digital inspection summary available on record.',
    '',
    'RESPONSIBLE AUTHORITY ESCALATION PATHWAY:',
    `1. Primary Local Supervisory Office: ${authorityOffice}`,
    `2. Official Authority / Grievance Portal: ${authorityPortal}`,
    '3. State Escalation: State Dept. of Women & Child Development / SCPCR',
    '4. National Child Rights & Public Grievance: NCPCR (https://ncpcr.gov.in/) | CPGRAMS (https://pgportal.gov.in/)',
    '5. Immediate Child Safety / Distress Helpline: Childline 1098 | Emergency 112',
    '',
    `Concern Category: ${concernCategory}`,
    `Checklist Items Verified During Visit (${checkedChecklistIds.length}): ${checkedChecklistIds.length ? checkedChecklistIds.join(', ') : 'None checked'}`,
    `Facility-Level Observation Summary: ${redactedNote || '[FILL OFFLINE: Describe facility safety, accessibility, staffing, or record gap without any child names or personal PII]'}`,
    '',
    'PRIVACY & BOUNDARY NOTICE:',
    `- ${CHILD_PRIVACY_POLICY_NOTICE}`,
    `- ${NON_GUARANTEE_NOTICE}`,
  ];

  return minimizeForExternal(lines.join('\n'), { maxLength: 5000 });
}

/**
 * Formats immutable moderation & correction history entries for transparent review.
 */
export function buildAuditableCorrectionLedger(entries = []) {
  if (!Array.isArray(entries)) return [];
  return entries.map((entry) => ({
    id: sanitizePlainText(String(entry.id || ''), { max: 100, multiline: false }),
    recordId: sanitizePlainText(String(entry.recordId || ''), { max: 100, multiline: false }),
    timestamp: sanitizePlainText(String(entry.timestamp || ''), { max: 40, multiline: false }),
    previousStatus: sanitizePlainText(String(entry.previousStatus || ''), { max: 40, multiline: false }),
    nextStatus: sanitizePlainText(String(entry.nextStatus || ''), { max: 40, multiline: false }),
    reason: sanitizePlainText(String(entry.reason || ''), { max: 500, multiline: true }),
    reviewerId: sanitizePlainText(String(entry.reviewerId || 'moderator'), { max: 100, multiline: false }),
    jurisdictionLabel: sanitizePlainText(String(entry.jurisdictionLabel || ''), { max: 160, multiline: false }),
    schemeYear: sanitizePlainText(String(entry.schemeYear || ''), { max: 20, multiline: false }),
    originType: 'user_submitted',
    officialRecordsUnchanged: true,
  }));
}
