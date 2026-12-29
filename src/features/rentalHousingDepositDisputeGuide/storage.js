/**
 * @file storage.js
 * @description Offline-first localStorage persistence with automatic pre-save
 * redaction, schema validation, explicit reset, and safe in-memory fallback for
 * the Rental Housing Deposit Dispute and Tenant Grievance Guide (#7312).
 */

import { redactHousingText } from './privacy.js';
import {
  ALLOWED_AGREEMENT_STATUSES,
  ALLOWED_DEDUCTION_CATEGORIES,
  ALLOWED_DISPUTE_TYPES,
  ALLOWED_FOLLOW_UP_STAGES,
  ALLOWED_PREMISES_TYPES,
  MAX_DEDUCTION_ITEMS,
  MAX_FOLLOW_UP_ENTRIES,
  isValidIsoDate,
  parseCurrencyAmount,
} from './schema.js';

export const STORAGE_KEY = 'chs_rental_deposit_dispute_guide_v1';

let memoryFallback = null;

export function getDefaultGuideState() {
  return {
    stateId: 'tamil_nadu',
    premisesType: 'residential',
    agreementStatus: 'registered_written',
    disputeType: 'deposit_withheld',
    isUrgentEssentialCutoff: false,
    totalDepositInput: '',
    monthlyRentInput: '',
    deductions: [],
    termAnswers: {},
    checkedEvidenceIds: [],
    followUpEntries: [],
    storageConsent: false,
  };
}

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function sanitizeDeduction(item) {
  if (!item || typeof item !== 'object') return null;
  const amount = parseCurrencyAmount(item.amount, { allowZero: false });
  if (amount === null) return null;
  if (!ALLOWED_DEDUCTION_CATEGORIES.includes(item.category)) return null;
  const label = redactHousingText(item.label || '', { max: 140, multiline: false });
  if (label.length < 2) return null;
  return {
    id: typeof item.id === 'string' && item.id ? item.id.slice(0, 64) : `ded-${Date.now()}`,
    label,
    amount,
    category: item.category,
    tenantStatus: ['disputed', 'accepted', 'needs_proof'].includes(item.tenantStatus)
      ? item.tenantStatus
      : 'disputed',
    hasWrittenInvoice: Boolean(item.hasWrittenInvoice),
    hasBeforeAfterPhoto: Boolean(item.hasBeforeAfterPhoto),
    claimDate: isValidIsoDate(item.claimDate) ? item.claimDate : '',
    note: redactHousingText(item.note || '', { max: 300 }),
  };
}

function sanitizeFollowUp(entry) {
  if (!entry || typeof entry !== 'object') return null;
  const title = redactHousingText(entry.title || '', { max: 140, multiline: false });
  if (title.length < 3) return null;
  if (!isValidIsoDate(entry.date)) return null;
  if (!ALLOWED_FOLLOW_UP_STAGES.includes(entry.stage)) return null;
  return {
    id: typeof entry.id === 'string' && entry.id ? entry.id.slice(0, 64) : `flw-${Date.now()}`,
    title,
    date: entry.date,
    stage: entry.stage,
    forum: redactHousingText(entry.forum || '', { max: 120, multiline: false }),
    notes: redactHousingText(entry.notes || '', { max: 400 }),
    nextCheckDate: isValidIsoDate(entry.nextCheckDate) ? entry.nextCheckDate : '',
  };
}

function normalizeState(raw) {
  const base = getDefaultGuideState();
  if (!raw || typeof raw !== 'object') return base;

  const termAnswers = {};
  if (raw.termAnswers && typeof raw.termAnswers === 'object') {
    for (const [k, v] of Object.entries(raw.termAnswers)) {
      if (['yes', 'no', 'unsure'].includes(v)) {
        termAnswers[k.slice(0, 64)] = v;
      }
    }
  }

  return {
    stateId: typeof raw.stateId === 'string' && raw.stateId ? raw.stateId.slice(0, 48) : base.stateId,
    premisesType: ALLOWED_PREMISES_TYPES.includes(raw.premisesType)
      ? raw.premisesType
      : base.premisesType,
    agreementStatus: ALLOWED_AGREEMENT_STATUSES.includes(raw.agreementStatus)
      ? raw.agreementStatus
      : base.agreementStatus,
    disputeType: ALLOWED_DISPUTE_TYPES.includes(raw.disputeType)
      ? raw.disputeType
      : base.disputeType,
    isUrgentEssentialCutoff: Boolean(raw.isUrgentEssentialCutoff),
    totalDepositInput:
      raw.totalDepositInput === '' || parseCurrencyAmount(raw.totalDepositInput) !== null
        ? String(raw.totalDepositInput)
        : '',
    monthlyRentInput:
      raw.monthlyRentInput === '' || parseCurrencyAmount(raw.monthlyRentInput, { allowZero: false }) !== null
        ? String(raw.monthlyRentInput)
        : '',
    deductions: Array.isArray(raw.deductions)
      ? raw.deductions.map(sanitizeDeduction).filter(Boolean).slice(0, MAX_DEDUCTION_ITEMS)
      : [],
    termAnswers,
    checkedEvidenceIds: Array.isArray(raw.checkedEvidenceIds)
      ? [...new Set(raw.checkedEvidenceIds.filter((x) => typeof x === 'string').map((x) => x.slice(0, 64)))]
      : [],
    followUpEntries: Array.isArray(raw.followUpEntries)
      ? raw.followUpEntries.map(sanitizeFollowUp).filter(Boolean).slice(0, MAX_FOLLOW_UP_ENTRIES)
      : [],
    storageConsent: Boolean(raw.storageConsent),
  };
}

/**
 * Loads saved state from localStorage (or memory fallback). Never throws.
 */
export function loadGuideState() {
  const storage = getStorage();
  if (!storage) {
    return memoryFallback ? normalizeState(memoryFallback) : getDefaultGuideState();
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultGuideState();
    return normalizeState(JSON.parse(raw));
  } catch {
    return getDefaultGuideState();
  }
}

/**
 * Persists redacted state ONLY when storageConsent is true; otherwise clears storage.
 */
export function saveGuideState(state) {
  const normalized = normalizeState(state);
  if (!normalized.storageConsent) {
    clearGuideState();
    return false;
  }
  const storage = getStorage();
  if (!storage) {
    memoryFallback = normalized;
    return true;
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    return true;
  } catch {
    memoryFallback = normalized;
    return false;
  }
}

/**
 * Clears persisted data and memory fallback completely.
 */
export function clearGuideState() {
  memoryFallback = null;
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage removal errors in restricted browsing contexts
  }
}
