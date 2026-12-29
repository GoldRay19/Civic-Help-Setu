/**
 * @file schema.js
 * @description Strict validators for citizen workflow inputs, ISO calendar dates,
 * official source provenance metadata, and gap/correction drafts (#7272).
 */

import {
  STATE_PROFILES,
  WORK_SECTORS,
  HIRING_MODES,
  RATION_CARD_TYPES,
} from './catalog.js';
import { safeHttpUrl } from '../../utils/safeContent.js';

const STATE_IDS = new Set(STATE_PROFILES.map((s) => s.id));
const SECTOR_IDS = new Set(WORK_SECTORS.map((s) => s.id));
const HIRING_IDS = new Set(HIRING_MODES.map((h) => h.id));
const RATION_IDS = new Set(RATION_CARD_TYPES.map((r) => r.id));

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates that a string is a real YYYY-MM-DD calendar date (e.g. rejects 2026-02-30).
 */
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
 * Validates an official source entry to guarantee transparent provenance.
 */
export function validateSourceEntry(source) {
  const issues = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, issues: ['Source record is missing or malformed.'] };
  }
  if (!source.id || typeof source.id !== 'string') issues.push('Missing source id.');
  if (!source.title || typeof source.title !== 'string') issues.push('Missing source title.');
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string') {
    issues.push('Missing jurisdiction.');
  }
  if (source.url) {
    if (!safeHttpUrl(source.url) || !source.url.startsWith('https://')) {
      issues.push('Source URL must be a valid https:// address.');
    }
  } else {
    issues.push('Missing official source URL.');
  }
  if (!source.lastVerifiedDate) {
    issues.push('Missing lastVerifiedDate.');
  } else if (!isValidIsoDate(source.lastVerifiedDate)) {
    issues.push('Invalid lastVerifiedDate format (expected YYYY-MM-DD).');
  }
  return { valid: issues.length === 0, issues };
}

/**
 * Validates citizen workflow inputs without requiring any personal data.
 */
export function validateGuideInput(input = {}, referenceDate = '2026-12-30') {
  const errors = {};
  const warnings = [];

  if (!input.originStateId || !STATE_IDS.has(input.originStateId)) {
    errors.originStateId = 'Please choose a valid origin state or fallback option.';
  }
  if (!input.destinationStateId || !STATE_IDS.has(input.destinationStateId)) {
    errors.destinationStateId = 'Please choose a valid destination state or fallback option.';
  }
  if (!input.sectorId || !SECTOR_IDS.has(input.sectorId)) {
    errors.sectorId = 'Please select your primary work sector.';
  }
  if (!input.hiringMode || !HIRING_IDS.has(input.hiringMode)) {
    errors.hiringMode = 'Please select how you are hired or engaged.';
  }
  if (!input.rationCardType || !RATION_IDS.has(input.rationCardType)) {
    errors.rationCardType = 'Please select your ration card category.';
  }

  if (input.daysAtDestination !== '' && input.daysAtDestination !== undefined && input.daysAtDestination !== null) {
    const raw = String(input.daysAtDestination).trim();
    if (raw !== '') {
      const parsed = Number(raw);
      if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed < 0 || parsed > 18250) {
        errors.daysAtDestination = 'Enter a whole number of days between 0 and 18250 (or leave blank).';
      }
    }
  }

  if (input.moveDate) {
    if (!isValidIsoDate(input.moveDate)) {
      errors.moveDate = 'Enter a valid date in YYYY-MM-DD format.';
    } else if (isValidIsoDate(referenceDate) && input.moveDate > referenceDate) {
      errors.moveDate = 'Migration start date cannot be in the future for current-status guidance.';
    }
  }

  if (input.originStateId && input.destinationStateId && input.originStateId === input.destinationStateId) {
    if (input.originStateId !== 'other-fallback') {
      warnings.push(
        'Origin and destination are the same state. Intra-state rules apply instead of Inter-State Migrant Workmen (ISMW) rules.',
      );
    }
  }

  if (input.originStateId === 'other-fallback' || input.destinationStateId === 'other-fallback') {
    warnings.push(
      'One or both states use generic fallback guidance. Confirm state-specific welfare fees, renewals, and portals directly at the District Labour Office.',
    );
  }

  if (input.notes && String(input.notes).length > 1000) {
    errors.notes = 'Notes must be 1000 characters or fewer.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    warnings,
  };
}

/**
 * Validates a community/source gap correction draft (never submits externally).
 */
export function validateCorrectionDraft(draft = {}) {
  const errors = {};
  if (!draft.topic || String(draft.topic).trim().length < 5) {
    errors.topic = 'Briefly describe the policy, portal, or rule gap (at least 5 characters).';
  }
  if (!draft.jurisdiction || String(draft.jurisdiction).trim().length < 2) {
    errors.jurisdiction = 'Specify the state, UT, or central jurisdiction affected.';
  }
  if (!draft.issueType || !['stale', 'broken_link', 'conflicting', 'missing_state', 'incorrect_fee'].includes(draft.issueType)) {
    errors.issueType = 'Select the type of issue found.';
  }
  if (draft.officialUrl && String(draft.officialUrl).trim() !== '') {
    const url = safeHttpUrl(String(draft.officialUrl).trim());
    if (!url || !url.startsWith('https://')) {
      errors.officialUrl = 'Provide an official https:// URL only (or leave blank).';
    }
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
