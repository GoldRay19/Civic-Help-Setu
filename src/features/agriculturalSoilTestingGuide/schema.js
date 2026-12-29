/**
 * schema.js
 *
 * Validation helpers for sampling plans, sample tracking records,
 * soil report readings, and official source records (Issue #6448).
 */

import {
  LAB_CATEGORIES,
  SAMPLE_STAGES,
  SAMPLING_PROFILES,
  SOIL_PARAMETERS,
  STATE_OPTIONS,
} from './catalog.js';
import { isSafeOfficialGovUrl } from './privacy.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const VALID_STATES = new Set(STATE_OPTIONS.map((s) => s.code).filter((c) => c !== 'ALL'));
const VALID_LAB_CATEGORIES = new Set(LAB_CATEGORIES.map((c) => c.id));
const VALID_PROFILES = new Set(SAMPLING_PROFILES.map((p) => p.id));
const VALID_STAGES = new Set(SAMPLE_STAGES.map((s) => s.id));
const VALID_PARAMETERS = new Set(SOIL_PARAMETERS.map((p) => p.id));

export function parseIsoDateMs(dateStr) {
  if (typeof dateStr !== 'string' || !ISO_DATE_RE.test(dateStr.trim())) return null;
  const [y, m, d] = dateStr.trim().split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt.getTime();
}

export function validateSampleRecord(input, referenceDate = '2026-12-29') {
  const errors = {};
  const data = input && typeof input === 'object' ? input : {};
  const refMs = parseIsoDateMs(referenceDate) ?? Date.UTC(2026, 11, 29);
  const maxFutureMs = refMs + 86400000;

  if (!String(data.fieldLabel ?? '').trim()) {
    errors.fieldLabel = 'Enter a short non-personal plot label (e.g., North Plot or Plot A).';
  }
  if (!VALID_STATES.has(data.stateCode)) {
    errors.stateCode = 'Select a valid State, UT, or Other fallback option.';
  }
  if (!String(data.district ?? '').trim()) {
    errors.district = 'Enter a district or block label.';
  }
  if (!VALID_LAB_CATEGORIES.has(data.labCategory)) {
    errors.labCategory = 'Select a recognized laboratory category.';
  }
  if (!VALID_PROFILES.has(data.cropProfileId)) {
    errors.cropProfileId = 'Select a crop/depth sampling profile.';
  }
  if (!VALID_STAGES.has(data.stage)) {
    errors.stage = 'Select a valid tracking stage.';
  }

  const colMs = data.collectionDate ? parseIsoDateMs(data.collectionDate) : null;
  if (data.collectionDate && colMs === null) {
    errors.collectionDate = 'Use a valid YYYY-MM-DD collection date.';
  } else if (colMs !== null && colMs > maxFutureMs) {
    errors.collectionDate = 'Collection date cannot be in the future.';
  }

  const subMs = data.submissionDate ? parseIsoDateMs(data.submissionDate) : null;
  if (data.submissionDate && subMs === null) {
    errors.submissionDate = 'Use a valid YYYY-MM-DD submission date.';
  } else if (subMs !== null && subMs > maxFutureMs) {
    errors.submissionDate = 'Submission date cannot be in the future.';
  } else if (colMs !== null && subMs !== null && subMs < colMs) {
    errors.submissionDate = 'Submission date cannot be earlier than collection date.';
  }

  if (
    ['submitted', 'awaiting_result', 'result_received', 'reviewed_with_officer'].includes(
      data.stage
    ) &&
    !data.submissionDate
  ) {
    errors.submissionDate = 'Add a submission date once the sample reaches Submitted or later.';
  }

  if (data.expectedDays !== '' && data.expectedDays !== null && data.expectedDays !== undefined) {
    const num = Number(data.expectedDays);
    if (!Number.isFinite(num) || num < 1 || num > 180) {
      errors.expectedDays = 'Expected turnaround inquiry window must be between 1 and 180 days.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateSamplingPlanInput(input) {
  const errors = {};
  const data = input && typeof input === 'object' ? input : {};
  if (!VALID_PROFILES.has(data.profileId)) {
    errors.profileId = 'Choose a valid sampling profile.';
  }
  const area = Number(data.plotAreaHectares);
  if (!Number.isFinite(area) || area <= 0 || area > 500) {
    errors.plotAreaHectares = 'Enter a plot area between 0.05 and 500 hectares.';
  }
  if (data.recentFertilizerDays !== '' && data.recentFertilizerDays !== null && data.recentFertilizerDays !== undefined) {
    const days = Number(data.recentFertilizerDays);
    if (!Number.isFinite(days) || days < 0 || days > 3650) {
      errors.recentFertilizerDays = 'Enter days since last fertilizer/manure application (0–3650).';
    }
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateReadingEntry(reading) {
  const errors = [];
  if (!reading || typeof reading !== 'object') {
    return ['Reading entry must be an object.'];
  }
  if (!VALID_PARAMETERS.has(reading.parameterId)) {
    errors.push('Unknown soil parameter.');
  }
  if (reading.value !== '' && reading.value !== null && reading.value !== undefined) {
    const num = Number(reading.value);
    if (!Number.isFinite(num)) {
      errors.push('Entered value must be a readable number.');
    }
  }
  return errors;
}

export function validateSourceRecord(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return ['Source record is missing.'];
  }
  if (!String(source.title ?? '').trim()) errors.push('Source title is required.');
  if (!String(source.authority ?? '').trim()) errors.push('Issuing authority is required.');
  if (!String(source.jurisdiction ?? '').trim()) errors.push('Jurisdiction is required.');
  if (source.url && !isSafeOfficialGovUrl(source.url)) {
    errors.push('Source URL must be an HTTPS official .gov.in, .nic.in, or .res.in host.');
  }
  if (source.lastVerifiedDate && parseIsoDateMs(source.lastVerifiedDate) === null) {
    errors.push('lastVerifiedDate must be a valid YYYY-MM-DD date.');
  }
  return errors;
}
