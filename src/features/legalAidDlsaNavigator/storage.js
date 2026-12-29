/**
 * @file storage.js
 * @description Consent-gated browser-only localStorage persistence with
 * automatic redaction and safe in-memory fallback (#7309).
 * Nothing is written to localStorage unless storageConsent === true.
 */

import { MAX_ADMIN_DRAFTS, MAX_LOCAL_NOTES, SCHEMA_VERSION } from './schema.js';
import { sanitizeAdminDraft, sanitizeProgressNoteForStorage } from './privacy.js';

export const STORAGE_KEY = 'chs_legal_aid_dlsa_navigator_v1';

let memoryState = null;

function getSafeStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const probe = `${STORAGE_KEY}__probe`;
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return null;
  }
}

export function getDefaultNavigatorState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    language: 'en',
    storageConsent: false,
    stateId: 'maharashtra',
    matterType: 'civil_family',
    eligibilityRuleId: 'sec_12_c_woman_child',
    checkedDocIds: [],
    progressNotes: [],
    adminDrafts: [],
  };
}

function normalizeState(parsed) {
  const defaults = getDefaultNavigatorState();
  if (!parsed || typeof parsed !== 'object') return defaults;
  return {
    schemaVersion: SCHEMA_VERSION,
    language: parsed.language === 'hi' ? 'hi' : 'en',
    storageConsent: Boolean(parsed.storageConsent),
    stateId: typeof parsed.stateId === 'string' ? parsed.stateId : defaults.stateId,
    matterType: typeof parsed.matterType === 'string' ? parsed.matterType : defaults.matterType,
    eligibilityRuleId:
      typeof parsed.eligibilityRuleId === 'string'
        ? parsed.eligibilityRuleId
        : defaults.eligibilityRuleId,
    checkedDocIds: Array.isArray(parsed.checkedDocIds)
      ? parsed.checkedDocIds.filter((id) => typeof id === 'string').slice(0, 40)
      : [],
    progressNotes: Array.isArray(parsed.progressNotes)
      ? parsed.progressNotes.slice(0, MAX_LOCAL_NOTES).map(sanitizeProgressNoteForStorage)
      : [],
    adminDrafts: Array.isArray(parsed.adminDrafts)
      ? parsed.adminDrafts.slice(0, MAX_ADMIN_DRAFTS).map(sanitizeAdminDraft)
      : [],
  };
}

export function loadNavigatorState() {
  const storage = getSafeStorage();
  try {
    const raw = storage ? storage.getItem(STORAGE_KEY) : memoryState;
    if (!raw) return getDefaultNavigatorState();
    return normalizeState(JSON.parse(raw));
  } catch {
    return getDefaultNavigatorState();
  }
}

export function saveNavigatorState(state) {
  const normalized = normalizeState(state);
  const storage = getSafeStorage();

  // Strictly consent-gated: zero writes to localStorage without explicit consent.
  if (!normalized.storageConsent) {
    if (storage) {
      try {
        storage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore removal errors
      }
    }
    memoryState = null;
    return { persisted: false, mode: 'session-only' };
  }

  const serialized = JSON.stringify(normalized);
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, serialized);
      return { persisted: true, mode: 'localStorage' };
    } catch {
      memoryState = serialized;
      return { persisted: true, mode: 'memory-fallback' };
    }
  }
  memoryState = serialized;
  return { persisted: true, mode: 'memory-fallback' };
}

export function clearNavigatorState() {
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore removal errors
    }
  }
  memoryState = null;
  return getDefaultNavigatorState();
}
