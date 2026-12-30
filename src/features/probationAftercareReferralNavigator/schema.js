import {
  AVAILABILITY_STATES,
  CROSS_JURISDICTION_RULES,
  DATA_KINDS,
  FRESHNESS_STATES,
  REFERRAL_MODES,
  SERVICE_CATEGORIES,
} from './catalog.js';
import {
  findForbiddenKeys,
  isOfficialGovHttpsUrl,
  sanitizeAndRedactText,
  scanForSensitiveContent,
} from './privacy.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const FRESHNESS_SET = new Set(FRESHNESS_STATES);
const DATA_KIND_SET = new Set(DATA_KINDS);
const CATEGORY_SET = new Set(SERVICE_CATEGORIES.filter((c) => c.id !== 'all').map((c) => c.id));
const AVAILABILITY_SET = new Set(AVAILABILITY_STATES);
const CROSS_RULE_SET = new Set(CROSS_JURISDICTION_RULES);
const REFERRAL_MODE_SET = new Set(REFERRAL_MODES.filter((m) => m.id !== 'all').map((m) => m.id));

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function validateSourceRecord(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  const forbidden = findForbiddenKeys(source);
  if (forbidden.length > 0) errors.push(`Forbidden key(s): ${forbidden.join(', ')}`);
  if (!source.id || typeof source.id !== 'string') errors.push('Source id is required.');
  if (!source.title || typeof source.title !== 'string') errors.push('Source title is required.');
  if (!source.authority || typeof source.authority !== 'string') errors.push('Source authority is required.');
  if (!isOfficialGovHttpsUrl(source.sourceUrl)) {
    errors.push('Source URL must be an official HTTPS .gov.in or .nic.in URL.');
  }
  if (!isValidIsoDate(source.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a valid YYYY-MM-DD ISO date.');
  }
  if (!FRESHNESS_SET.has(source.freshnessState)) {
    errors.push(`Invalid freshnessState: ${source.freshnessState}`);
  }
  if (!DATA_KIND_SET.has(source.dataKind)) {
    errors.push(`Invalid dataKind: ${source.dataKind}`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateDistrictRecord(district) {
  const errors = [];
  if (!district || typeof district !== 'object') {
    return { valid: false, errors: ['District record must be an object.'] };
  }
  const forbidden = findForbiddenKeys(district);
  if (forbidden.length > 0) errors.push(`Forbidden key(s): ${forbidden.join(', ')}`);
  if (!district.id || !district.name) errors.push('District id and name are required.');
  if (!district.stateCode || !district.stateName) errors.push('stateCode and stateName are required.');
  if (!isValidIsoDate(district.lastVerifiedAt)) errors.push('lastVerifiedAt must be YYYY-MM-DD.');
  if (!FRESHNESS_SET.has(district.freshnessState)) {
    errors.push(`Invalid freshnessState: ${district.freshnessState}`);
  }
  if (!DATA_KIND_SET.has(district.dataKind)) {
    errors.push(`Invalid dataKind: ${district.dataKind}`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateServiceRecord(service, sourceIdSet = null, districtIdSet = null) {
  const errors = [];
  if (!service || typeof service !== 'object') {
    return { valid: false, errors: ['Service record must be an object.'] };
  }
  const forbidden = findForbiddenKeys(service);
  if (forbidden.length > 0) errors.push(`Forbidden key(s): ${forbidden.join(', ')}`);
  if (!service.id || !service.name) errors.push('Service id and name are required.');
  if (!CATEGORY_SET.has(service.category)) errors.push(`Invalid category: ${service.category}`);
  if (!AVAILABILITY_SET.has(service.availabilityStatus)) {
    errors.push(`Invalid availabilityStatus: ${service.availabilityStatus}`);
  }
  if (!CROSS_RULE_SET.has(service.crossJurisdictionRule)) {
    errors.push(`Invalid crossJurisdictionRule: ${service.crossJurisdictionRule}`);
  }
  if (!Array.isArray(service.districtIds) || service.districtIds.length === 0) {
    errors.push('At least one districtId is required.');
  } else if (districtIdSet) {
    service.districtIds.forEach((id) => {
      if (!districtIdSet.has(id)) errors.push(`Unknown districtId: ${id}`);
    });
  }
  if (!Array.isArray(service.referralModes) || service.referralModes.length === 0) {
    errors.push('At least one referralMode is required.');
  } else {
    service.referralModes.forEach((mode) => {
      if (!REFERRAL_MODE_SET.has(mode)) errors.push(`Invalid referralMode: ${mode}`);
    });
  }
  if (!Array.isArray(service.eligibilityRequirements) || service.eligibilityRequirements.length === 0) {
    errors.push('Eligibility requirements must be documented.');
  }
  if (!Array.isArray(service.referralRequirements) || service.referralRequirements.length === 0) {
    errors.push('Referral requirements must be documented.');
  }
  if (!service.confidentialityNote) errors.push('confidentialityNote is required.');
  if (!isValidIsoDate(service.lastVerifiedAt)) errors.push('lastVerifiedAt must be YYYY-MM-DD.');
  if (!FRESHNESS_SET.has(service.freshnessState)) {
    errors.push(`Invalid freshnessState: ${service.freshnessState}`);
  }
  if (!DATA_KIND_SET.has(service.dataKind)) {
    errors.push(`Invalid dataKind: ${service.dataKind}`);
  }
  if (!Array.isArray(service.sourceIds) || service.sourceIds.length === 0) {
    errors.push('At least one sourceId is required.');
  } else if (sourceIdSet) {
    service.sourceIds.forEach((id) => {
      if (!sourceIdSet.has(id)) errors.push(`Unknown sourceId: ${id}`);
    });
  }
  return { valid: errors.length === 0, errors };
}

export function validateReferralBriefInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Referral brief input must be an object.'], sensitiveIssues: [] };
  }
  const forbidden = findForbiddenKeys(input);
  if (forbidden.length > 0) {
    errors.push(`Sensitive or disallowed field(s) blocked: ${forbidden.join(', ')}.`);
  }
  const rawNotes = String(input.notes ?? '');
  const scan = scanForSensitiveContent(rawNotes);
  if (scan.hasSensitiveData) {
    errors.push(
      `Personal or case details blocked for your privacy: ${scan.issues.map((i) => i.label).join('; ')}. Remove identifying details before generating the brief.`,
    );
  }
  const cleanNotes = sanitizeAndRedactText(rawNotes, { max: 400, multiline: true });
  return {
    valid: errors.length === 0,
    errors,
    sensitiveIssues: scan.issues,
    cleanNotes,
  };
}

export function validateSourceCorrectionInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Correction note must be an object.'], sensitiveIssues: [] };
  }
  const forbidden = findForbiddenKeys(input);
  if (forbidden.length > 0) {
    errors.push(`Disallowed field(s) blocked: ${forbidden.join(', ')}.`);
  }
  const rawDetails = String(input.details ?? '');
  const scan = scanForSensitiveContent(rawDetails);
  if (scan.hasSensitiveData) {
    errors.push(
      `Note blocked for privacy: ${scan.issues.map((i) => i.label).join('; ')}. Include only public service info.`,
    );
  }
  const cleanDetails = sanitizeAndRedactText(rawDetails, { max: 500, multiline: true });
  if (cleanDetails.length < 12) {
    errors.push('Describe the outdated or unavailable public listing in at least 12 characters.');
  }
  if (input.suggestedUrl && !isOfficialGovHttpsUrl(input.suggestedUrl)) {
    errors.push('Suggested link must be an official HTTPS .gov.in or .nic.in URL.');
  }
  return {
    valid: errors.length === 0,
    errors,
    sensitiveIssues: scan.issues,
    cleanDetails,
  };
}
