/**
 * Strict validation schemas for Public Event Permission and Temporary Traffic
 * Diversion Information Hub (#6959).
 */

import { safeHttpUrl } from '../../utils/safeContent.js';
import {
  CORRECTION_ISSUE_TYPES,
  CROWD_SCALES,
  EVENT_TYPES,
  GEOGRAPHY_PROFILES,
  JURISDICTION_TIERS,
  ROAD_IMPACT_OPTIONS,
  ROAD_OWNER_OPTIONS,
} from './catalog.js';

export const ALLOWED_FRESHNESS_STATES = Object.freeze([
  'verified',
  'outdated',
  'conflicting',
  'unavailable',
  'incomplete',
]);

export const ALLOWED_DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_demo',
]);

const VALID_TIER_IDS = new Set(JURISDICTION_TIERS.map((t) => t.id));
const VALID_GEO_IDS = new Set(GEOGRAPHY_PROFILES.map((g) => g.id));
const VALID_EVENT_IDS = new Set(EVENT_TYPES.map((e) => e.id));
const VALID_CROWD_IDS = new Set(CROWD_SCALES.map((c) => c.id));
const VALID_IMPACT_IDS = new Set(ROAD_IMPACT_OPTIONS.map((i) => i.id));
const VALID_OWNER_IDS = new Set(ROAD_OWNER_OPTIONS.map((o) => o.id));
const VALID_ISSUE_IDS = new Set(CORRECTION_ISSUE_TYPES.map((t) => t.id));
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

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

/**
 * Accepts only clean HTTPS URLs on Indian government domains (`.gov.in` or `.nic.in`),
 * rejecting credentials, query strings, fragments, and non-HTTPS schemes.
 */
export function isValidOfficialGovUrl(rawUrl) {
  const safe = safeHttpUrl(rawUrl);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    if (parsed.search || parsed.hash) return false;
    const host = parsed.hostname.toLowerCase();
    return host.endsWith('.gov.in') || host.endsWith('.nic.in');
  } catch {
    return false;
  }
}

export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }

  for (const field of ['id', 'title', 'authority', 'geography', 'ruleVersion']) {
    if (typeof record[field] !== 'string' || !record[field].trim()) {
      errors.push(`Missing required field: ${field}`);
    }
  }

  if (!VALID_TIER_IDS.has(record.tier)) {
    errors.push(`Invalid jurisdiction tier: ${String(record.tier)}`);
  }

  if (!isValidOfficialGovUrl(record.sourceUrl)) {
    errors.push(`sourceUrl must be a clean HTTPS .gov.in or .nic.in URL: ${String(record.sourceUrl)}`);
  }

  if (!isValidIsoDate(record.lastVerifiedAt)) {
    errors.push(`lastVerifiedAt must be a valid YYYY-MM-DD date: ${String(record.lastVerifiedAt)}`);
  }

  if (
    record.maxAgeDays !== undefined &&
    (!Number.isInteger(record.maxAgeDays) || record.maxAgeDays < 1 || record.maxAgeDays > 365)
  ) {
    errors.push(`maxAgeDays must be an integer between 1 and 365: ${String(record.maxAgeDays)}`);
  }

  if (!ALLOWED_FRESHNESS_STATES.includes(record.freshnessState)) {
    errors.push(`Invalid freshnessState: ${String(record.freshnessState)}`);
  }

  if (!ALLOWED_DATA_KINDS.includes(record.dataKind)) {
    errors.push(`Invalid dataKind: ${String(record.dataKind)}`);
  }

  return { valid: errors.length === 0, errors };
}

export function validateIntakeInput(intake = {}) {
  const errors = {};

  if (!VALID_GEO_IDS.has(intake.geographyProfile)) {
    errors.geographyProfile = 'Select a supported geography profile.';
  }
  if (!VALID_EVENT_IDS.has(intake.eventType)) {
    errors.eventType = 'Select the closest event category.';
  }
  if (!VALID_CROWD_IDS.has(intake.crowdScale)) {
    errors.crowdScale = 'Select an estimated crowd scale range.';
  }
  if (!VALID_IMPACT_IDS.has(intake.roadImpact)) {
    errors.roadImpact = 'Select the expected public road impact.';
  }
  if (!VALID_OWNER_IDS.has(intake.roadOwner)) {
    errors.roadOwner = 'Select who manages the road or venue frontage.';
  }
  if (typeof intake.usesAmplifiedSound !== 'boolean') {
    errors.usesAmplifiedSound = 'Indicate whether amplified sound or loudspeakers will be used.';
  }
  if (typeof intake.hasTempStructures !== 'boolean') {
    errors.hasTempStructures = 'Indicate whether temporary stages, tents, or power units are planned.';
  }
  if (intake.eventDate) {
    if (!isValidIsoDate(intake.eventDate)) {
      errors.eventDate = 'Enter a valid date in YYYY-MM-DD format, or leave blank.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateCorrectionReportInput(input = {}) {
  const errors = {};
  const issueType = typeof input.issueType === 'string' ? input.issueType.trim() : '';
  const tier = typeof input.tier === 'string' ? input.tier.trim() : '';
  const geography = typeof input.geography === 'string' ? input.geography.trim() : '';
  const officialUrl = typeof input.officialUrl === 'string' ? input.officialUrl.trim() : '';
  const summary = typeof input.summary === 'string' ? input.summary.trim() : '';

  if (!VALID_ISSUE_IDS.has(issueType)) {
    errors.issueType = 'Select a valid correction issue category.';
  }
  if (!VALID_TIER_IDS.has(tier)) {
    errors.tier = 'Select the affected jurisdiction tier.';
  }
  if (geography.length < 3 || geography.length > 120) {
    errors.geography = 'Enter the affected state, district, or local body (3 to 120 characters).';
  }
  if (officialUrl && !isValidOfficialGovUrl(officialUrl)) {
    errors.officialUrl = 'Enter a clean HTTPS .gov.in or .nic.in URL without query tokens, or leave blank.';
  }
  if (summary.length < 15) {
    errors.summary = 'Provide a factual summary of at least 15 characters without personal details.';
  } else if (summary.length > 1200) {
    errors.summary = 'Keep the summary under 1,200 characters.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
