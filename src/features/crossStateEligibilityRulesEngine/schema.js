/**
 * @file schema.js
 * @description Canonical schema constants and validators for the reusable
 * Cross-State Civic Service Eligibility Rules and Jurisdiction Engine (#7339).
 *
 * Reuses:
 *  - FORBIDDEN_FIELDS, SENSITIVE_FIELDS, validateRuleSet from
 *    src/services/versionedEligibilityPolicyService.js
 *  - normalizeJurisdiction, validateJurisdiction from
 *    src/services/jurisdictionService.js
 *  - INDIAN_STATES_AND_UTS from src/data/jurisdictions.js
 */

import {
  FORBIDDEN_FIELDS,
  SENSITIVE_FIELDS,
  validateRuleSet,
} from '../../services/versionedEligibilityPolicyService.js';
import {
  normalizeJurisdiction,
  validateJurisdiction,
} from '../../services/jurisdictionService.js';
import { INDIAN_STATES_AND_UTS } from '../../data/jurisdictions.js';

export { FORBIDDEN_FIELDS, SENSITIVE_FIELDS, INDIAN_STATES_AND_UTS };

export const ENGINE_SCHEMA_VERSION = 'cross-state-rules-v1';

/**
 * Specificity precedence order (lowest to highest).
 * Higher-ranked layers override or supplement lower-ranked layers when active.
 */
export const LAYER_SCOPES = Object.freeze([
  'national',
  'state',
  'district',
  'municipality',
  'applicant_category',
]);

export const LAYER_PRECEDENCE = Object.freeze({
  national: 1,
  state: 2,
  district: 3,
  municipality: 4,
  applicant_category: 5,
});

export const LAYER_SCOPE_LABELS = Object.freeze({
  national: 'National / Central',
  state: 'State / UT',
  district: 'District',
  municipality: 'Municipality / Local Body',
  applicant_category: 'Applicant Category Overlay',
});

export const DATA_STATUSES = Object.freeze([
  'verified',
  'stale',
  'expired',
  'not_yet_effective',
  'conflicting',
  'missing',
  'unavailable',
]);

export const OUTCOME_CODES = Object.freeze([
  'meets_criteria',
  'does_not_meet_criteria',
  'needs_information',
  'not_in_effect',
  'conflicting_rules',
  'jurisdiction_unresolved',
  'unavailable',
]);

export const OFFICIAL_HOST_SUFFIXES = Object.freeze([
  '.gov.in',
  '.nic.in',
  '.sansad.in',
]);

export const EXACT_OFFICIAL_HOSTS = Object.freeze([
  'gov.in',
  'nic.in',
  'sansad.in',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SAFE_ID_RE = /^[a-z0-9][a-z0-9_-]{1,79}$/i;

/**
 * Validates that a string is a real YYYY-MM-DD calendar date.
 * Rejects impossible dates such as 2026-02-30 or 2026-13-01.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Checks that a URL uses HTTPS and points to an official government host
 * (.gov.in, .nic.in, .sansad.in).
 */
export function isOfficialUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  let parsed;
  try {
    parsed = new URL(value.trim());
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  const host = parsed.hostname.toLowerCase();
  if (EXACT_OFFICIAL_HOSTS.includes(host)) return true;
  return OFFICIAL_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix));
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function mapLayerJurisdictionToCore(jurisdiction) {
  if (!jurisdiction || typeof jurisdiction !== 'object') return null;
  if (jurisdiction.level === 'municipality') {
    return {
      level: 'local',
      states: jurisdiction.states || [],
      districts: jurisdiction.districts || [],
      localBody: jurisdiction.municipality || jurisdiction.localBody || '',
    };
  }
  return jurisdiction;
}

/**
 * Validates an official source record. Every rule, fee, deadline, and authority
 * detail must link to a valid source entry.
 */
export function validateSourceRecord(source) {
  const errors = [];
  if (!source || typeof source !== 'object' || Array.isArray(source)) {
    return { ok: false, errors: ['Source record must be an object.'] };
  }
  if (!isNonEmptyString(source.id) || !SAFE_ID_RE.test(source.id)) {
    errors.push('Source id must be a valid identifier.');
  }
  if (!isNonEmptyString(source.title)) {
    errors.push('Source title is required.');
  }
  if (!isNonEmptyString(source.authority)) {
    errors.push('Source administering authority is required.');
  }
  if (!isOfficialUrl(source.url)) {
    errors.push('Source url must use HTTPS on an official .gov.in, .nic.in, or .sansad.in domain.');
  }
  if (!isValidIsoDate(source.lastVerifiedAt)) {
    errors.push('Source lastVerifiedAt must be a valid YYYY-MM-DD date.');
  }
  if (!DATA_STATUSES.includes(source.status)) {
    errors.push(`Source status must be one of: ${DATA_STATUSES.join(', ')}.`);
  }
  if (source.effectiveFrom !== null && source.effectiveFrom !== undefined && !isValidIsoDate(source.effectiveFrom)) {
    errors.push('Source effectiveFrom must be null or a valid YYYY-MM-DD date.');
  }
  if (source.effectiveTo !== null && source.effectiveTo !== undefined && !isValidIsoDate(source.effectiveTo)) {
    errors.push('Source effectiveTo must be null or a valid YYYY-MM-DD date.');
  }
  if (
    isValidIsoDate(source.effectiveFrom) &&
    isValidIsoDate(source.effectiveTo) &&
    source.effectiveTo <= source.effectiveFrom
  ) {
    errors.push('Source effectiveTo must be after effectiveFrom.');
  }
  return { ok: errors.length === 0, errors };
}

/**
 * Validates a policy detail object (fee, deadline, authority, portal).
 * Rejects unlinked entries and prevents inventing values when missing/unavailable.
 */
export function validatePolicyField(field, fieldName, sourceIds = null) {
  const errors = [];
  if (!field || typeof field !== 'object' || Array.isArray(field)) {
    return { ok: false, errors: [`${fieldName} must be an object.`] };
  }
  if (!DATA_STATUSES.includes(field.status)) {
    errors.push(`${fieldName}.status must be one of: ${DATA_STATUSES.join(', ')}.`);
  }
  if (!isNonEmptyString(field.sourceId)) {
    errors.push(`${fieldName}.sourceId is required to maintain provenance.`);
  } else if (sourceIds && !sourceIds.has(field.sourceId)) {
    errors.push(`${fieldName}.sourceId "${field.sourceId}" does not exist in sources catalog.`);
  }
  if (!isNonEmptyString(field.note)) {
    errors.push(`${fieldName}.note must explain the detail in plain language.`);
  }
  if ((field.status === 'missing' || field.status === 'unavailable') && field.value !== null && field.value !== undefined) {
    errors.push(`${fieldName}.value must be null when status is "${field.status}" (do not invent values).`);
  }
  if (field.status === 'conflicting') {
    if (!Array.isArray(field.competingClaims) || field.competingClaims.length < 2) {
      errors.push(`${fieldName}.competingClaims must list at least 2 competing official claims when status is "conflicting".`);
    }
  }
  return { ok: errors.length === 0, errors };
}

/**
 * Validates a jurisdiction-layered rule definition.
 * Delegates declarative rule syntax and forbidden-field enforcement to
 * versionedEligibilityPolicyService.validateRuleSet and hierarchy validation
 * to jurisdictionService.validateJurisdiction.
 */
export function validateRuleLayer(layer, sourceIds = null) {
  const errors = [];
  if (!layer || typeof layer !== 'object' || Array.isArray(layer)) {
    return { ok: false, errors: ['Rule layer must be an object.'], validatedRuleSet: null };
  }
  if (!isNonEmptyString(layer.id) || !SAFE_ID_RE.test(layer.id)) {
    errors.push('Layer id must be a valid identifier.');
  }
  if (!isNonEmptyString(layer.serviceId)) {
    errors.push('Layer serviceId is required.');
  }
  if (!LAYER_SCOPES.includes(layer.scope)) {
    errors.push(`Layer scope must be one of: ${LAYER_SCOPES.join(', ')}.`);
  }
  if (!isNonEmptyString(layer.title)) {
    errors.push('Layer title is required.');
  }
  if (!isNonEmptyString(layer.sourceId)) {
    errors.push('Layer sourceId is required.');
  } else if (sourceIds && !sourceIds.has(layer.sourceId)) {
    errors.push(`Layer sourceId "${layer.sourceId}" does not exist in sources catalog.`);
  }
  if (!isValidIsoDate(layer.effectiveFrom)) {
    errors.push('Layer effectiveFrom must be a valid YYYY-MM-DD date.');
  }
  if (layer.effectiveTo !== null && layer.effectiveTo !== undefined) {
    if (!isValidIsoDate(layer.effectiveTo)) {
      errors.push('Layer effectiveTo must be null or a valid YYYY-MM-DD date.');
    } else if (isValidIsoDate(layer.effectiveFrom) && layer.effectiveTo <= layer.effectiveFrom) {
      errors.push('Layer effectiveTo must be after effectiveFrom.');
    }
  }

  // Validate jurisdiction scope using shared core jurisdictionService
  if (layer.scope !== 'applicant_category') {
    const coreJ = mapLayerJurisdictionToCore(layer.jurisdiction);
    const normalized = normalizeJurisdiction(coreJ);
    if (!normalized) {
      errors.push('Layer jurisdiction is missing or invalid.');
    } else {
      const jErrors = validateJurisdiction(normalized);
      jErrors.forEach((msg) => errors.push(`Jurisdiction: ${msg}`));
    }
  } else if (!isNonEmptyString(layer.applicantCategory)) {
    errors.push('applicant_category layer must specify applicantCategory.');
  }

  // Validate optional declarative ruleSet using versionedEligibilityPolicyService
  let validatedRuleSet = null;
  if (layer.ruleSet !== null && layer.ruleSet !== undefined) {
    const check = validateRuleSet(layer.ruleSet);
    if (!check.ok) {
      check.errors.forEach((e) => errors.push(`RuleSet [${e.path}]: ${e.code}`));
    } else {
      validatedRuleSet = check.value;
      // Ensure every criterion maps to an official source
      const citations = layer.criterionSources || {};
      const leafIds = collectLeafIds(check.value.rule);
      leafIds.forEach((leafId) => {
        const sid = citations[leafId];
        if (!isNonEmptyString(sid)) {
          errors.push(`Criterion "${leafId}" is missing an official sourceId in criterionSources.`);
        } else if (sourceIds && !sourceIds.has(sid)) {
          errors.push(`Criterion "${leafId}" links to unknown sourceId "${sid}".`);
        }
      });
    }
  }

  // Validate optional policy detail overrides
  if (layer.fee) {
    errors.push(...validatePolicyField(layer.fee, 'fee', sourceIds).errors);
  }
  if (layer.deadline) {
    errors.push(...validatePolicyField(layer.deadline, 'deadline', sourceIds).errors);
  }
  if (layer.authority) {
    errors.push(...validatePolicyField(layer.authority, 'authority', sourceIds).errors);
  }
  if (layer.portal) {
    errors.push(...validatePolicyField(layer.portal, 'portal', sourceIds).errors);
  }
  if (Array.isArray(layer.evidenceChecklist)) {
    layer.evidenceChecklist.forEach((item, idx) => {
      if (!isNonEmptyString(item?.id) || !isNonEmptyString(item?.label)) {
        errors.push(`evidenceChecklist[${idx}] requires id and label.`);
      }
      if (!isNonEmptyString(item?.sourceId)) {
        errors.push(`evidenceChecklist[${idx}] requires sourceId.`);
      } else if (sourceIds && !sourceIds.has(item.sourceId)) {
        errors.push(`evidenceChecklist[${idx}].sourceId "${item.sourceId}" is unknown.`);
      }
    });
  }

  return { ok: errors.length === 0, errors, validatedRuleSet };
}

function collectLeafIds(node, out = []) {
  if (!node || typeof node !== 'object') return out;
  if (Array.isArray(node.all)) node.all.forEach((n) => collectLeafIds(n, out));
  else if (Array.isArray(node.any)) node.any.forEach((n) => collectLeafIds(n, out));
  else if (node.not) collectLeafIds(node.not, out);
  else if (typeof node.id === 'string') out.push(node.id);
  return out;
}

/**
 * Validates user-supplied applicant inputs against field specifications and
 * enforces data-minimization (blocks forbidden fields such as Aadhaar/biometrics).
 */
export function validateApplicantInput(input = {}, fieldSpecs = []) {
  const fieldErrors = {};
  const sanitized = {};

  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {
      ok: false,
      fieldErrors: { _form: 'Applicant input must be an object.' },
      sanitized: {},
    };
  }

  // Block forbidden sensitive identifiers immediately
  Object.keys(input).forEach((key) => {
    if (FORBIDDEN_FIELDS.includes(key.toLowerCase())) {
      fieldErrors[key] = 'Do not provide national ID numbers or biometric data. This field is blocked for privacy.';
    }
  });

  fieldSpecs.forEach((spec) => {
    const raw = input[spec.field];
    if (raw === undefined || raw === null || raw === '') {
      // Missing values are permitted so three-valued logic returns needs_information
      return;
    }

    if (spec.kind === 'number') {
      const num = typeof raw === 'number' ? raw : Number(raw);
      if (!Number.isFinite(num)) {
        fieldErrors[spec.field] = `${spec.label} must be a valid number.`;
        return;
      }
      if (typeof spec.min === 'number' && num < spec.min) {
        fieldErrors[spec.field] = `${spec.label} must be at least ${spec.min}.`;
        return;
      }
      if (typeof spec.max === 'number' && num > spec.max) {
        fieldErrors[spec.field] = `${spec.label} must be at most ${spec.max}.`;
        return;
      }
      sanitized[spec.field] = num;
      return;
    }

    if (spec.kind === 'boolean') {
      if (raw === true || raw === 'true' || raw === 'yes') {
        sanitized[spec.field] = true;
      } else if (raw === false || raw === 'false' || raw === 'no') {
        sanitized[spec.field] = false;
      } else {
        fieldErrors[spec.field] = `Select Yes or No for ${spec.label}.`;
      }
      return;
    }

    if (spec.kind === 'choice') {
      const allowed = (spec.options || []).map((o) => o.value);
      if (typeof raw !== 'string' || !allowed.includes(raw)) {
        fieldErrors[spec.field] = `Select a valid option for ${spec.label}.`;
        return;
      }
      sanitized[spec.field] = raw;
      return;
    }

    if (typeof raw === 'string') {
      sanitized[spec.field] = raw.trim();
    }
  });

  return {
    ok: Object.keys(fieldErrors).length === 0,
    fieldErrors,
    sanitized,
  };
}
