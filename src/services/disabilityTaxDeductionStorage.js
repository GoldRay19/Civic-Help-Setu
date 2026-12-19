/**
 * @file disabilityTaxDeductionStorage.js
 * @description Consent-gated, PII-screened browser-local storage for Disability Tax Deduction
 * filing preparation checklists and private notes (#3740).
 *
 * - Registered in `STORAGE_INVENTORY_ALLOWLIST` as `chs_disability_tax_prep_v1` (`consentRequired: true`).
 * - Writes go through `safeStorageWrite` and never sync to shareable URLs, public maps, or analytics.
 * - Supports JSON export, individual clearing, and complete deletion on consent withdrawal.
 */

import { sanitizePlainText } from '../utils/safeContent.js';
import { safeStorageWrite } from './sensitiveStorageGuardService.js';
import { hasSensitivePersonalData } from './disabilityTaxDeductionService.js';

export const DISABILITY_TAX_STORAGE_KEY = 'chs_disability_tax_prep_v1';

export const TAX_FILING_PREP_STAGES = Object.freeze([
  'not_started',
  'collecting_certificate',
  'comparing_regimes',
  'ready_to_file',
  'filed_verified',
]);

const MAX_NOTE_LENGTH = 1000;

export const EMPTY_TAX_PREP_STATE = Object.freeze({
  consentGranted: false,
  filingStage: 'not_started',
  selectedTaxYear: 'AY_2026_27',
  note: '',
  completedChecklist: {},
  updatedAt: '',
});

const resolveStorage = (customStorage) => {
  if (customStorage !== undefined) return customStorage;
  try {
    return typeof globalThis.localStorage !== 'undefined' ? globalThis.localStorage : null;
  } catch {
    return null;
  }
};

export function readDisabilityTaxPrep(storage = resolveStorage()) {
  if (!storage) return { ...EMPTY_TAX_PREP_STATE, completedChecklist: {} };
  const raw = storage.getItem(DISABILITY_TAX_STORAGE_KEY);
  if (!raw) return { ...EMPTY_TAX_PREP_STATE, completedChecklist: {} };

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Saved tax preparation notes are corrupted and could not be read.');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Saved tax preparation format is invalid.');
  }

  if (!parsed.consentGranted) {
    return { ...EMPTY_TAX_PREP_STATE, completedChecklist: {} };
  }

  const filingStage = TAX_FILING_PREP_STAGES.includes(parsed.filingStage)
    ? parsed.filingStage
    : 'not_started';
  const selectedTaxYear =
    typeof parsed.selectedTaxYear === 'string' && parsed.selectedTaxYear.length <= 32
      ? parsed.selectedTaxYear
      : 'AY_2026_27';
  const note = sanitizePlainText(typeof parsed.note === 'string' ? parsed.note : '', {
    max: MAX_NOTE_LENGTH,
    multiline: true,
  });
  const completedChecklist =
    parsed.completedChecklist &&
    typeof parsed.completedChecklist === 'object' &&
    !Array.isArray(parsed.completedChecklist)
      ? Object.fromEntries(
          Object.entries(parsed.completedChecklist).filter(
            ([k, done]) => typeof k === 'string' && typeof done === 'boolean'
          )
        )
      : {};
  const updatedAt = typeof parsed.updatedAt === 'string' ? parsed.updatedAt.slice(0, 32) : '';

  return {
    consentGranted: true,
    filingStage,
    selectedTaxYear,
    note,
    completedChecklist,
    updatedAt,
  };
}

export function setDisabilityTaxStorageConsent(granted, storage = resolveStorage()) {
  if (!storage) {
    throw new Error('Local storage is unavailable in this browser.');
  }

  if (!granted) {
    storage.removeItem(DISABILITY_TAX_STORAGE_KEY);
    return { ...EMPTY_TAX_PREP_STATE, completedChecklist: {} };
  }

  let existing = { ...EMPTY_TAX_PREP_STATE, completedChecklist: {} };
  try {
    existing = readDisabilityTaxPrep(storage);
  } catch {
    existing = { ...EMPTY_TAX_PREP_STATE, completedChecklist: {} };
  }

  const payload = {
    ...existing,
    consentGranted: true,
    updatedAt: new Date().toISOString(),
  };

  const ok = safeStorageWrite(DISABILITY_TAX_STORAGE_KEY, payload, storage);
  if (!ok) {
    throw new Error('Unable to enable local storage due to browser storage guard.');
  }
  return payload;
}

export function saveDisabilityTaxPrep(entry, storage = resolveStorage()) {
  if (!storage) {
    throw new Error('Local storage is unavailable in this browser.');
  }
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
    throw new Error('Invalid tax preparation entry.');
  }

  let currentConsent = Boolean(entry.consentGranted);
  try {
    const existing = readDisabilityTaxPrep(storage);
    currentConsent = currentConsent || existing.consentGranted;
  } catch {
    // Allow explicit entry consent to overwrite corrupted data only after PII validation
  }

  if (!currentConsent) {
    throw new Error('Enable local storage consent before saving private notes or checklist progress.');
  }

  const rawNote = typeof entry.note === 'string' ? entry.note : '';
  if (hasSensitivePersonalData(rawNote)) {
    throw new Error(
      'Do not store PAN, Aadhaar, UDID numbers, IFSC/bank details, phone numbers, emails, or OTPs in local notes.'
    );
  }

  const sanitized = {
    consentGranted: true,
    filingStage: TAX_FILING_PREP_STAGES.includes(entry.filingStage)
      ? entry.filingStage
      : 'not_started',
    selectedTaxYear:
      typeof entry.selectedTaxYear === 'string' && entry.selectedTaxYear.length <= 32
        ? entry.selectedTaxYear
        : 'AY_2026_27',
    note: sanitizePlainText(rawNote, { max: MAX_NOTE_LENGTH, multiline: true }),
    completedChecklist:
      entry.completedChecklist &&
      typeof entry.completedChecklist === 'object' &&
      !Array.isArray(entry.completedChecklist)
        ? Object.fromEntries(
            Object.entries(entry.completedChecklist).filter(
              ([k, done]) => typeof k === 'string' && typeof done === 'boolean'
            )
          )
        : {},
    updatedAt: new Date().toISOString(),
  };

  const ok = safeStorageWrite(DISABILITY_TAX_STORAGE_KEY, sanitized, storage);
  if (!ok) {
    throw new Error('Storage write was blocked by the sensitive-data guard.');
  }
  return sanitized;
}

export function deleteDisabilityTaxPrep(storage = resolveStorage()) {
  if (!storage) return;
  storage.removeItem(DISABILITY_TAX_STORAGE_KEY);
}

export function exportDisabilityTaxPrep(storage = resolveStorage()) {
  const data = readDisabilityTaxPrep(storage);
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      privacyNotice:
        'Local-only disability tax deduction preparation export. Do not share publicly or attach to public issues.',
      preparation: data,
    },
    null,
    2
  );
}
