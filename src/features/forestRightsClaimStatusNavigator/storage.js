/**
 * @file storage.js
 * @description SSR-safe, privacy-guarded localStorage persistence with in-memory fallback
 * for the Forest Rights Claim Status and Gram Sabha Documentation Navigator (#6954).
 *
 * Only non-sensitive navigation preferences, masked reference codes, checklist ticks,
 * and auto-redacted notes are stored locally. Nothing is transmitted over the network.
 */

import { maskReferenceCode, sanitizeForStorage } from './privacy.js';
import { MAX_STORAGE_BYTES, STORAGE_KEY } from './schema.js';

let memoryFallback = null;

function getBrowserStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Default empty local state shape.
 */
export function createEmptyState() {
  return {
    version: 1,
    jurisdiction: 'national',
    claimType: 'ifr_form_a',
    claimantCategory: 'fdst',
    localBodyType: 'scheduled_pesa_gram_sabha',
    claimStatus: 'submitted_no_receipt',
    language: 'en',
    plainLanguage: true,
    checkedDocs: [],
    maskedRef: '',
    submissionDate: '',
    hearingNoticeDate: '',
    redactedNote: '',
    updatedAt: null,
  };
}

function normalizeState(raw) {
  const base = createEmptyState();
  if (!raw || typeof raw !== 'object') return base;

  const checkedDocs = Array.isArray(raw.checkedDocs)
    ? [...new Set(raw.checkedDocs.filter((id) => typeof id === 'string').slice(0, 60))]
    : [];

  const sanitizedNote = sanitizeForStorage(raw.redactedNote || '').value;

  return {
    version: 1,
    jurisdiction: typeof raw.jurisdiction === 'string' ? raw.jurisdiction : base.jurisdiction,
    claimType: typeof raw.claimType === 'string' ? raw.claimType : base.claimType,
    claimantCategory:
      typeof raw.claimantCategory === 'string' ? raw.claimantCategory : base.claimantCategory,
    localBodyType:
      typeof raw.localBodyType === 'string' ? raw.localBodyType : base.localBodyType,
    claimStatus: typeof raw.claimStatus === 'string' ? raw.claimStatus : base.claimStatus,
    language: typeof raw.language === 'string' ? raw.language : base.language,
    plainLanguage:
      typeof raw.plainLanguage === 'boolean' ? raw.plainLanguage : base.plainLanguage,
    checkedDocs,
    maskedRef: typeof raw.maskedRef === 'string' ? maskReferenceCode(raw.maskedRef) : '',
    submissionDate:
      typeof raw.submissionDate === 'string' ? raw.submissionDate.slice(0, 10) : '',
    hearingNoticeDate:
      typeof raw.hearingNoticeDate === 'string' ? raw.hearingNoticeDate.slice(0, 10) : '',
    redactedNote: sanitizedNote,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
  };
}

/**
 * Loads persisted state safely, returning defaults if unavailable or corrupt.
 *
 * @returns {{ state: object, storageStatus: 'local' | 'memory' | 'corrupt_reset' }}
 */
export function loadNavigatorState() {
  const store = getBrowserStorage();
  if (store) {
    try {
      const raw = store.getItem(STORAGE_KEY);
      if (!raw) {
        return {
          state: memoryFallback ? normalizeState(memoryFallback) : createEmptyState(),
          storageStatus: 'local',
        };
      }
      const parsed = JSON.parse(raw);
      return { state: normalizeState(parsed), storageStatus: 'local' };
    } catch {
      return { state: createEmptyState(), storageStatus: 'corrupt_reset' };
    }
  }
  return {
    state: memoryFallback ? normalizeState(memoryFallback) : createEmptyState(),
    storageStatus: 'memory',
  };
}

/**
 * Saves sanitized state to localStorage or memory fallback.
 * Refuses payloads exceeding MAX_STORAGE_BYTES.
 *
 * @param {object} nextState
 * @returns {{ ok: boolean, mode: 'local' | 'memory' | 'too_large', state: object }}
 */
export function saveNavigatorState(nextState) {
  const normalized = normalizeState({
    ...nextState,
    updatedAt: new Date().toISOString().slice(0, 10),
  });
  const serialized = JSON.stringify(normalized);
  if (serialized.length > MAX_STORAGE_BYTES) {
    return { ok: false, mode: 'too_large', state: normalized };
  }

  const store = getBrowserStorage();
  if (store) {
    try {
      store.setItem(STORAGE_KEY, serialized);
      memoryFallback = normalized;
      return { ok: true, mode: 'local', state: normalized };
    } catch {
      memoryFallback = normalized;
      return { ok: true, mode: 'memory', state: normalized };
    }
  }

  memoryFallback = normalized;
  return { ok: true, mode: 'memory', state: normalized };
}

/**
 * Clears all locally persisted navigator state.
 *
 * @returns {{ ok: boolean }}
 */
export function clearNavigatorState() {
  memoryFallback = null;
  const store = getBrowserStorage();
  if (store) {
    try {
      store.removeItem(STORAGE_KEY);
    } catch {
      return { ok: false };
    }
  }
  return { ok: true };
}
