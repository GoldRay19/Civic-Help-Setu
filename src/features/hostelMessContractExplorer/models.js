/**
 * Normalized data models for Public State Student Hostel Mess Contract
 * and Food Service Inspection Disclosure Explorer (#5631).
 *
 * Design guarantees:
 * - Normalized entities: authorities, locations, assets (hostels / programmes),
 *   contracts, menuObligations, documents, reportingPeriods, inspectionSummaries,
 *   grievanceResponses, actionNotices, communityReports, and editorialReviews.
 * - Strict provenance separation: 'official' | 'derived' | 'community'.
 * - Every material record tracks official sourceUrl (when official), retrievedAt,
 *   lastVerifiedDate, documentVersion, and checksum metadata where feasible.
 * - No student identities / PII are ever permitted in published records.
 * - Out of scope: no official certification, legal entitlement decision,
 *   unsupported ranking/grade, or automatic government transaction.
 */

export const SCHEMA_VERSION = '1.0.0';
export const SUPPORTED_LEGACY_VERSIONS = Object.freeze(['0.9.0']);

export const PROVENANCE = Object.freeze({
  OFFICIAL: 'official',
  DERIVED: 'derived',
  COMMUNITY: 'community',
});

export const PROVENANCE_LABELS = Object.freeze({
  official: 'Official Record',
  derived: 'Derived Analysis',
  community: 'Community-Submitted',
});

export const PROVENANCE_DESCRIPTIONS = Object.freeze({
  official:
    'Published by a government department, hostel welfare directorate, or food-safety authority on an HTTPS .gov.in / .nic.in portal.',
  derived:
    'Computed programmatically from linked official records (timelines, comparisons, checksum audits, conflict flags, and health checks). Not an official finding.',
  community:
    'Sanitized student, parent, or public report/correction draft stored separately from official records. Never publishes student identities and never alters official records directly.',
});

export const ENTITY_TYPES = Object.freeze([
  'authority',
  'location',
  'asset',
  'contract',
  'menu_obligation',
  'document',
  'reporting_period',
  'inspection_summary',
  'grievance_response',
  'action_notice',
  'community_report',
  'editorial_review',
]);

export const HEALTH_STATUS = Object.freeze({
  MISSING_PROVENANCE: 'missing_provenance',
  CONFLICTING: 'conflicting',
  UNAVAILABLE: 'unavailable',
  STALE: 'stale',
  REVIEW_DUE_SOON: 'review_due_soon',
  HEALTHY: 'healthy',
});

export const HEALTH_LABELS = Object.freeze({
  missing_provenance: 'Missing Provenance',
  conflicting: 'Conflicting Records',
  unavailable: 'Source Unavailable',
  stale: 'Stale (>180 days)',
  review_due_soon: 'Review Due Soon',
  healthy: 'Healthy',
});

export const RETRIEVAL_STATUS = Object.freeze({
  VERIFIED: 'verified',
  ARCHIVED: 'archived',
  UNAVAILABLE: 'unavailable',
  WITHDRAWN: 'withdrawn',
  MISSING_PROVENANCE: 'missing_provenance',
});

export const HOSTEL_PROGRAMME_TYPES = Object.freeze({
  POST_MATRIC_SC: 'post_matric_sc',
  POST_MATRIC_ST: 'post_matric_st',
  OBC_WELFARE: 'obc_welfare',
  MINORITY_WELFARE: 'minority_welfare',
  HIGHER_ED_GOVT: 'higher_ed_govt',
  GIRLS_RESIDENTIAL: 'girls_residential',
  POLYTECHNIC_ITI: 'polytechnic_iti',
});

export const HOSTEL_PROGRAMME_LABELS = Object.freeze({
  post_matric_sc: 'Post-Matric SC Welfare Hostel',
  post_matric_st: 'Post-Matric ST Welfare Hostel',
  obc_welfare: 'Backward Classes (OBC) Welfare Hostel',
  minority_welfare: 'Minority Welfare Hostel',
  higher_ed_govt: 'Government College / University Hostel',
  girls_residential: 'Girls Residential Welfare Hostel',
  polytechnic_iti: 'Government Polytechnic / ITI Hostel',
});

export const DOCUMENT_TYPES = Object.freeze({
  CONTRACT_AWARD: 'contract_award',
  CONTRACT_ADDENDUM: 'contract_addendum',
  MENU_SCHEDULE: 'menu_schedule',
  SERVICE_STANDARD: 'service_standard',
  INSPECTION_REPORT: 'inspection_report',
  FOOD_SAFETY_SAMPLING: 'food_safety_sampling',
  GRIEVANCE_SUMMARY: 'grievance_summary',
  ACTION_NOTICE: 'action_notice',
  CORRIGENDUM: 'corrigendum',
  WITHDRAWAL_NOTICE: 'withdrawal_notice',
  DERIVED_NOTE: 'derived_note',
  COMMUNITY_REPORT: 'community_report',
});

export const DOCUMENT_TYPE_LABELS = Object.freeze({
  contract_award: 'Mess Contract Award Extract',
  contract_addendum: 'Contract Addendum / Extension',
  menu_schedule: 'Published Weekly Menu Schedule',
  service_standard: 'Hostel Food Service Standard',
  inspection_report: 'Food-Service Inspection Summary',
  food_safety_sampling: 'Food Safety Sampling Notice',
  grievance_summary: 'Grievance Response Summary',
  action_notice: 'Authority Action / Show-Cause Notice',
  corrigendum: 'Official Corrigendum',
  withdrawal_notice: 'Notice of Withdrawal',
  derived_note: 'Derived Reconciliation Note',
  community_report: 'Community-Submitted Observation',
});

export const GRIEVANCE_STATUS = Object.freeze({
  PUBLISHED_RESPONSE: 'published_response',
  UNDER_REVIEW: 'under_review',
  NO_PUBLIC_RECORD: 'no_public_record',
  ACTION_ISSUED: 'action_issued',
  DISPUTED: 'disputed',
});

export const GRIEVANCE_STATUS_LABELS = Object.freeze({
  published_response: 'Official Response Published',
  under_review: 'Response Under Authority Review',
  no_public_record: 'No Public Record Linked',
  action_issued: 'Action Notice Issued',
  disputed: 'Conflicting Status Reported',
});

export const OFFICIAL_DOMAIN_SUFFIXES = Object.freeze([
  '.gov.in',
  '.nic.in',
  '.ac.in',
  '.edu.in',
]);

export const FORBIDDEN_PII_KEYS = Object.freeze([
  'studentName',
  'student_name',
  'studentId',
  'student_id',
  'rollNumber',
  'roll_number',
  'admissionNumber',
  'admission_number',
  'roomNumber',
  'room_number',
  'hostelBedNumber',
  'bedNumber',
  'complainantName',
  'complainant_name',
  'reporterName',
  'reporter_name',
  'reporterEmail',
  'reporterPhone',
  'aadhaar',
  'aadhar',
  'pan',
  'panNumber',
  'phone',
  'phoneNumber',
  'mobile',
  'email',
  'bankAccount',
  'ifsc',
  'dateOfBirth',
  'homeAddress',
  'guardianName',
  'parentName',
  'parentPhone',
]);

export const FORBIDDEN_VERDICT_KEYS = Object.freeze([
  'officialCertification',
  'isCertified',
  'legalEntitlement',
  'entitlementDecision',
  'starRating',
  'hygieneGrade',
  'safetyScore',
  'rankingPosition',
  'overallVerdict',
  'complianceVerdict',
  'autoTransactionId',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_DATETIME_RE =
  /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2}))?$/;
const SEMVER_RE = /^\d+\.\d+\.\d+$/;
const PERIOD_ID_RE = /^\d{4}-(?:Q[1-4]|H[12]|(?:0[1-9]|1[0-2])|FY\d{2})$/;
const CHECKSUM_RE = /^(?:sha256:[a-f0-9]{64}|fnv1a64:[a-f0-9]{16})$/i;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === value;
}

export function isValidIsoTimestamp(value) {
  if (typeof value !== 'string' || !ISO_DATETIME_RE.test(value)) return false;
  const parsed = new Date(value);
  return !Number.isNaN(parsed.getTime());
}

export function isValidSemver(value) {
  return typeof value === 'string' && SEMVER_RE.test(value);
}

export function isValidReportingPeriodId(value) {
  return typeof value === 'string' && PERIOD_ID_RE.test(value);
}

export function isValidChecksum(value) {
  return typeof value === 'string' && CHECKSUM_RE.test(value);
}

export function isSafeHttpsUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function isOfficialSourceUrl(value) {
  if (!isSafeHttpsUrl(value)) return false;
  const hostname = new URL(value).hostname.toLowerCase();
  return OFFICIAL_DOMAIN_SUFFIXES.some(
    (suffix) => hostname === suffix.slice(1) || hostname.endsWith(suffix),
  );
}

export function hasUnsupportedVerdictText(text) {
  if (typeof text !== 'string' || !text.trim()) return false;
  return /\b(?:officially certified|certified safe|legally entitled|legal entitlement granted|5-star rated|guaranteed safe|automatic refund approved|official compliance certificate)\b/i.test(
    text,
  );
}

export function detectForbiddenKeys(record, forbiddenKeys = [...FORBIDDEN_PII_KEYS, ...FORBIDDEN_VERDICT_KEYS]) {
  const hits = [];
  const forbiddenSet = new Set(forbiddenKeys.map((k) => k.toLowerCase()));

  function walk(node, path) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach((item, index) => walk(item, `${path}[${index}]`));
      return;
    }
    Object.keys(node).forEach((key) => {
      const nextPath = path ? `${path}.${key}` : key;
      if (forbiddenSet.has(key.toLowerCase())) {
        hits.push(nextPath);
      }
      walk(node[key], nextPath);
    });
  }

  walk(record, '');
  return hits;
}

export function normalizeJurisdictionKey({ state, district = '', block = '' } = {}) {
  const clean = (part) =>
    String(part || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  return [clean(state), clean(district), clean(block)].filter(Boolean).join(':');
}

export function matchJurisdiction(target, query) {
  if (!target || !query) {
    return { matched: false, score: 0, scope: 'none', reasons: ['Missing jurisdiction input.'] };
  }
  const norm = (val) => String(val || '').trim().toLowerCase();
  const targetState = norm(target.state);
  const queryState = norm(query.state);
  const targetDistrict = norm(target.district);
  const queryDistrict = norm(query.district);
  const targetBlock = norm(target.block || target.zone);
  const queryBlock = norm(query.block || query.zone);
  const targetType = norm(target.programmeType);
  const queryType = norm(query.programmeType);

  if (queryState && targetState && queryState !== targetState) {
    return {
      matched: false,
      score: 0,
      scope: 'state_mismatch',
      reasons: [`State mismatch (${target.state} ≠ ${query.state}).`],
    };
  }

  let score = 0;
  const reasons = [];
  let scope = 'state';

  if (queryState && targetState === queryState) {
    score += 40;
    reasons.push(`State matched: ${target.state}.`);
  }

  if (queryDistrict) {
    if (targetDistrict && targetDistrict === queryDistrict) {
      score += 35;
      scope = 'district';
      reasons.push(`District matched: ${target.district}.`);
    } else if (targetDistrict && targetDistrict !== queryDistrict) {
      return {
        matched: false,
        score: 0,
        scope: 'district_mismatch',
        reasons: [`District mismatch within ${target.state} (${target.district} ≠ ${query.district}).`],
      };
    } else {
      score += 10;
      reasons.push('State-level authority covers multiple districts.');
    }
  }

  if (queryBlock) {
    if (targetBlock && targetBlock === queryBlock) {
      score += 15;
      scope = 'block';
      reasons.push(`Block/Zone matched: ${target.block || target.zone}.`);
    } else {
      reasons.push('Block/Zone not narrowed on target record.');
    }
  }

  if (queryType) {
    if (targetType && targetType === queryType) {
      score += 10;
      reasons.push(`Programme matched: ${HOSTEL_PROGRAMME_LABELS[target.programmeType] || target.programmeType}.`);
    } else if (targetType && targetType !== queryType) {
      return {
        matched: false,
        score: 0,
        scope: 'programme_mismatch',
        reasons: [`Programme type mismatch (${target.programmeType} ≠ ${query.programmeType}).`],
      };
    }
  }

  const matched = score > 0;
  return {
    matched,
    score: Math.min(score, 100),
    scope: matched ? scope : 'none',
    reasons,
  };
}

export function indexById(items) {
  const map = new Map();
  (Array.isArray(items) ? items : []).forEach((item) => {
    if (item && item.id) {
      map.set(item.id, item);
    }
  });
  return map;
}

/**
 * Verifies referential integrity across a normalized dataset bundle.
 * Returns structured issues so tests and maintainers catch broken links,
 * missing provenance, student PII leakage, or forbidden certification claims.
 */
export function validateDatasetIntegrity(dataset) {
  const errors = [];
  const warnings = [];
  if (!dataset || typeof dataset !== 'object') {
    return { valid: false, errors: ['Dataset must be an object.'], warnings };
  }

  const authorities = indexById(dataset.authorities);
  const locations = indexById(dataset.locations);
  const assets = indexById(dataset.assets);
  const contracts = indexById(dataset.contracts);
  const reportingPeriods = indexById(dataset.reportingPeriods);
  const documents = indexById(dataset.documents);

  const allCollections = [
    ['authorities', dataset.authorities],
    ['locations', dataset.locations],
    ['assets', dataset.assets],
    ['contracts', dataset.contracts],
    ['menuObligations', dataset.menuObligations],
    ['documents', dataset.documents],
    ['reportingPeriods', dataset.reportingPeriods],
    ['inspectionSummaries', dataset.inspectionSummaries],
    ['grievanceResponses', dataset.grievanceResponses],
    ['actionNotices', dataset.actionNotices],
    ['communityReports', dataset.communityReports],
    ['editorialReviews', dataset.editorialReviews],
  ];

  allCollections.forEach(([name, list]) => {
    if (!Array.isArray(list)) {
      errors.push(`Collection "${name}" must be an array.`);
      return;
    }
    const seenIds = new Set();
    list.forEach((item) => {
      if (!item || typeof item !== 'object') {
        errors.push(`Invalid non-object entry in "${name}".`);
        return;
      }
      if (!item.id) {
        errors.push(`Entry in "${name}" is missing required "id".`);
      } else if (seenIds.has(item.id)) {
        errors.push(`Duplicate id "${item.id}" in "${name}".`);
      } else {
        seenIds.add(item.id);
      }
      const forbidden = detectForbiddenKeys(item);
      if (forbidden.length > 0) {
        errors.push(`Entry "${item.id || name}" contains forbidden PII/verdict keys: ${forbidden.join(', ')}.`);
      }
      if (item.provenance && !Object.values(PROVENANCE).includes(item.provenance)) {
        errors.push(`Entry "${item.id}" has invalid provenance "${item.provenance}".`);
      }
      if (item.provenance === PROVENANCE.OFFICIAL) {
        if (item.lastVerifiedDate && !isValidIsoDate(item.lastVerifiedDate)) {
          errors.push(`Official entry "${item.id}" has invalid lastVerifiedDate "${item.lastVerifiedDate}".`);
        }
        if (item.sourceUrl && !isOfficialSourceUrl(item.sourceUrl)) {
          warnings.push(`Official entry "${item.id}" uses non-standard sourceUrl "${item.sourceUrl}".`);
        }
      }
    });
  });

  (dataset.assets || []).forEach((asset) => {
    if (!authorities.has(asset.authorityId)) {
      errors.push(`Asset "${asset.id}" references missing authority "${asset.authorityId}".`);
    }
    if (!locations.has(asset.locationId)) {
      errors.push(`Asset "${asset.id}" references missing location "${asset.locationId}".`);
    }
  });

  (dataset.contracts || []).forEach((contract) => {
    if (!assets.has(contract.assetId)) {
      errors.push(`Contract "${contract.id}" references missing asset "${contract.assetId}".`);
    }
    if (!authorities.has(contract.authorityId)) {
      errors.push(`Contract "${contract.id}" references missing authority "${contract.authorityId}".`);
    }
    if (!reportingPeriods.has(contract.reportingPeriodId)) {
      errors.push(`Contract "${contract.id}" references missing reportingPeriod "${contract.reportingPeriodId}".`);
    }
    (contract.documentIds || []).forEach((docId) => {
      if (!documents.has(docId)) {
        errors.push(`Contract "${contract.id}" references missing document "${docId}".`);
      }
    });
  });

  (dataset.menuObligations || []).forEach((menu) => {
    if (!contracts.has(menu.contractId)) {
      errors.push(`Menu obligation "${menu.id}" references missing contract "${menu.contractId}".`);
    }
    if (!documents.has(menu.documentId)) {
      errors.push(`Menu obligation "${menu.id}" references missing document "${menu.documentId}".`);
    }
  });

  (dataset.documents || []).forEach((doc) => {
    if (doc.reportingPeriodId && !reportingPeriods.has(doc.reportingPeriodId)) {
      errors.push(`Document "${doc.id}" references missing reportingPeriod "${doc.reportingPeriodId}".`);
    }
    if (doc.checksum && !isValidChecksum(doc.checksum)) {
      errors.push(`Document "${doc.id}" has invalid checksum format "${doc.checksum}".`);
    }
    if (doc.provenance === PROVENANCE.OFFICIAL && doc.retrievalStatus === RETRIEVAL_STATUS.VERIFIED) {
      if (!doc.sourceUrl || !doc.retrievedAt || !doc.lastVerifiedDate) {
        errors.push(`Verified official document "${doc.id}" is missing sourceUrl, retrievedAt, or lastVerifiedDate.`);
      }
    }
  });

  (dataset.inspectionSummaries || []).forEach((insp) => {
    if (!assets.has(insp.assetId)) {
      errors.push(`Inspection "${insp.id}" references missing asset "${insp.assetId}".`);
    }
    if (!reportingPeriods.has(insp.reportingPeriodId)) {
      errors.push(`Inspection "${insp.id}" references missing reportingPeriod "${insp.reportingPeriodId}".`);
    }
    if (insp.documentId && !documents.has(insp.documentId)) {
      errors.push(`Inspection "${insp.id}" references missing document "${insp.documentId}".`);
    }
  });

  (dataset.grievanceResponses || []).forEach((grv) => {
    if (!assets.has(grv.assetId)) {
      errors.push(`Grievance summary "${grv.id}" references missing asset "${grv.assetId}".`);
    }
    if (grv.documentId && !documents.has(grv.documentId)) {
      errors.push(`Grievance summary "${grv.id}" references missing document "${grv.documentId}".`);
    }
  });

  (dataset.actionNotices || []).forEach((notice) => {
    if (!assets.has(notice.assetId)) {
      errors.push(`Action notice "${notice.id}" references missing asset "${notice.assetId}".`);
    }
    if (notice.contractId && !contracts.has(notice.contractId)) {
      errors.push(`Action notice "${notice.id}" references missing contract "${notice.contractId}".`);
    }
    if (notice.documentId && !documents.has(notice.documentId)) {
      errors.push(`Action notice "${notice.id}" references missing document "${notice.documentId}".`);
    }
  });

  (dataset.communityReports || []).forEach((report) => {
    if (report.provenance !== PROVENANCE.COMMUNITY) {
      errors.push(`Community report "${report.id}" must have provenance "community".`);
    }
    if (report.isOfficialFinding !== false) {
      errors.push(`Community report "${report.id}" must set isOfficialFinding to false.`);
    }
    if (!assets.has(report.assetId)) {
      errors.push(`Community report "${report.id}" references missing asset "${report.assetId}".`);
    }
  });

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
