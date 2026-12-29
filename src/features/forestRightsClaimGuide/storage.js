/**
 * @file storage.js
 * @description SSR-safe, privacy-guarded localStorage persistence with an in-memory
 * fallback for the Forest Rights Claim Status and Gram Sabha Documentation Guide (#7319).
 * No data is ever transmitted to a server.
 */

import { redactSensitiveText } from './privacy.js';
import { CLAIM_STAGES, CLAIM_TYPES, CLAIMANT_CATEGORIES, REJECTION_REASONS, SUPPORTED_LANGUAGES } from './schema.js';

export const STORAGE_KEY = 'chs_fra_claim_guide_v1';

const CLAIM_TYPE_SET = new Set(CLAIM_TYPES.map((c) => c.id));
const CLAIMANT_SET = new Set(CLAIMANT_CATEGORIES.map((c) => c.id));
const STAGE_SET = new Set(CLAIM_STAGES);
const REASON_SET = new Set(REJECTION_REASONS);
const LANG_SET = new Set(SUPPORTED_LANGUAGES);

export const DEFAULT_LOCAL_STATE = Object.freeze({
  language: 'en',
  stateId: 'central_default',
  claimType: 'ifr',
  claimantCategory: 'fdst',
  stage: 'gram_sabha_filed',
  rejectionReason: 'not_stated',
  receiptDate: '',
  maskedRefInput: '',
  checkedEvidenceIds: [],
  checkedRecordIds: [],
  personalNotes: '',
});

const memoryFallback = new Map();

function getStorage(customStorage) {
  if (customStorage) return customStorage;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

/**
 * Normalizes and privacy-guards any parsed payload before exposing it to the UI.
 */
export function sanitizeLocalState(raw = {}) {
  const obj = raw && typeof raw === 'object' ? raw : {};
  const checkedEvidenceIds = Array.isArray(obj.checkedEvidenceIds)
    ? [...new Set(obj.checkedEvidenceIds.filter((id) => typeof id === 'string' && id.length <= 80))]
    : [];
  const checkedRecordIds = Array.isArray(obj.checkedRecordIds)
    ? [...new Set(obj.checkedRecordIds.filter((id) => typeof id === 'string' && id.length <= 80))]
    : [];

  return {
    language: LANG_SET.has(obj.language) ? obj.language : DEFAULT_LOCAL_STATE.language,
    stateId: typeof obj.stateId === 'string' && obj.stateId.trim() ? obj.stateId.trim().slice(0, 48) : DEFAULT_LOCAL_STATE.stateId,
    claimType: CLAIM_TYPE_SET.has(obj.claimType) ? obj.claimType : DEFAULT_LOCAL_STATE.claimType,
    claimantCategory: CLAIMANT_SET.has(obj.claimantCategory)
      ? obj.claimantCategory
      : DEFAULT_LOCAL_STATE.claimantCategory,
    stage: STAGE_SET.has(obj.stage) ? obj.stage : DEFAULT_LOCAL_STATE.stage,
    rejectionReason: REASON_SET.has(obj.rejectionReason)
      ? obj.rejectionReason
      : DEFAULT_LOCAL_STATE.rejectionReason,
    receiptDate: typeof obj.receiptDate === 'string' ? obj.receiptDate.trim().slice(0, 10) : '',
    maskedRefInput: typeof obj.maskedRefInput === 'string' ? obj.maskedRefInput.trim().slice(0, 24) : '',
    checkedEvidenceIds,
    checkedRecordIds,
    personalNotes: redactSensitiveText(typeof obj.personalNotes === 'string' ? obj.personalNotes : '', {
      max: 1500,
      multiline: true,
    }),
  };
}

/**
 * Loads locally stored state; falls back cleanly to memory or defaults if unavailable/corrupt.
 */
export function loadLocalState(customStorage) {
  const storage = getStorage(customStorage);
  try {
    const raw = storage ? storage.getItem(STORAGE_KEY) : memoryFallback.get(STORAGE_KEY);
    if (!raw) {
      return { state: { ...DEFAULT_LOCAL_STATE }, mode: storage ? 'local' : 'memory', warning: null };
    }
    const parsed = JSON.parse(raw);
    return {
      state: sanitizeLocalState(parsed),
      mode: storage ? 'local' : 'memory',
      warning: null,
    };
  } catch {
    return {
      state: { ...DEFAULT_LOCAL_STATE },
      mode: 'memory',
      warning: 'Local storage could not be read; using temporary in-memory notes for this session.',
    };
  }
}

/**
 * Persists sanitized state to localStorage or memory fallback when quota/privacy blocks storage.
 */
export function saveLocalState(nextState, customStorage) {
  const safe = sanitizeLocalState(nextState);
  const serialized = JSON.stringify(safe);
  const storage = getStorage(customStorage);

  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, serialized);
      return { saved: true, mode: 'local', warning: null };
    } catch {
      memoryFallback.set(STORAGE_KEY, serialized);
      return {
        saved: true,
        mode: 'memory',
        warning: 'Browser storage is blocked or full; notes are kept only in memory until you close this tab.',
      };
    }
  }

  memoryFallback.set(STORAGE_KEY, serialized);
  return { saved: true, mode: 'memory', warning: null };
}

/**
 * Clears all locally persisted notes and checklist ticks for this guide.
 */
export function clearLocalState(customStorage) {
  memoryFallback.delete(STORAGE_KEY);
  const storage = getStorage(customStorage);
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
      return { cleared: true, warning: null };
    } catch {
      return {
        cleared: false,
        warning: 'Could not erase browser storage automatically; clear site data in browser settings if needed.',
      };
    }
  }
  return { cleared: true, warning: null };
}
