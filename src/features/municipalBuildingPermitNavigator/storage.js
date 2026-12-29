/**
 * @file storage.js
 * @description Opt-in, consent-gated localStorage persistence for strictly local preparation notes
 * and checklist progress (#7278). Falls back safely to in-memory storage when unavailable.
 */

import { redactPermitText, stripUploadKeys } from './privacy.js';

export const STORAGE_KEY = 'chs_municipal_building_permit_navigator_v1';
const MAX_NOTES = 50;

let memoryFallback = null;

export function createEmptyLocalState() {
  return {
    version: 1,
    consentGranted: false,
    completedStageIds: [],
    completedInspectionIds: [],
    notes: [],
  };
}

function getStorageAdapter(customStorage) {
  if (customStorage && typeof customStorage.getItem === 'function') return customStorage;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function sanitizeNoteRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const clean = stripUploadKeys(raw);
  const title = redactPermitText(clean?.title || '', { max: 100, multiline: false });
  const summary = redactPermitText(clean?.summary || '', { max: 800, multiline: true });
  if (!title || !summary) return null;
  return {
    id: String(clean.id || `note-${Date.now()}`).slice(0, 64),
    title,
    jurisdictionId: redactPermitText(clean.jurisdictionId || '', { max: 60, multiline: false }),
    stageId: redactPermitText(clean.stageId || '', { max: 60, multiline: false }),
    maskedReference: redactPermitText(clean.maskedReference || '', { max: 40, multiline: false }),
    targetDate: /^\d{4}-\d{2}-\d{2}$/.test(String(clean.targetDate || '')) ? String(clean.targetDate) : '',
    summary,
    savedAt: String(clean.savedAt || '').slice(0, 32),
    redactionApplied: Boolean(clean.redactionApplied),
    // Hard safety invariants — never persisted as true
    applicationSubmitted: false,
    officiallyApproved: false,
    approvalGuaranteed: false,
  };
}

function normalizeState(raw) {
  const empty = createEmptyLocalState();
  if (!raw || typeof raw !== 'object') return empty;
  const clean = stripUploadKeys(raw);
  const completedStageIds = Array.isArray(clean.completedStageIds)
    ? Array.from(new Set(clean.completedStageIds.map((v) => String(v).slice(0, 60))))
    : [];
  const completedInspectionIds = Array.isArray(clean.completedInspectionIds)
    ? Array.from(new Set(clean.completedInspectionIds.map((v) => String(v).slice(0, 60))))
    : [];
  const notes = Array.isArray(clean.notes)
    ? clean.notes.map(sanitizeNoteRecord).filter(Boolean).slice(0, MAX_NOTES)
    : [];
  return {
    version: 1,
    consentGranted: Boolean(clean.consentGranted),
    completedStageIds,
    completedInspectionIds,
    notes,
  };
}

/**
 * Loads locally stored state; recovers cleanly from corrupted JSON.
 * @param {Storage | null} [customStorage]
 * @returns {{ state: object, warning: string, usedMemoryFallback: boolean }}
 */
export function loadLocalState(customStorage = null) {
  const adapter = getStorageAdapter(customStorage);
  if (!adapter) {
    return {
      state: normalizeState(memoryFallback),
      warning: '',
      usedMemoryFallback: true,
    };
  }
  try {
    const raw = adapter.getItem(STORAGE_KEY);
    if (!raw) return { state: createEmptyLocalState(), warning: '', usedMemoryFallback: false };
    const parsed = JSON.parse(raw);
    return { state: normalizeState(parsed), warning: '', usedMemoryFallback: false };
  } catch {
    return {
      state: createEmptyLocalState(),
      warning: 'Stored local browser data could not be read and was reset in memory. No personal data was sent anywhere.',
      usedMemoryFallback: false,
    };
  }
}

/**
 * Persists state only when consentGranted === true; otherwise clears storage.
 * @param {object} nextState
 * @param {Storage | null} [customStorage]
 * @returns {{ saved: boolean, state: object, warning: string, usedMemoryFallback: boolean }}
 */
export function saveLocalState(nextState, customStorage = null) {
  const normalized = normalizeState(nextState);
  if (!normalized.consentGranted) {
    clearLocalState(customStorage);
    return {
      saved: false,
      state: normalized,
      warning: '',
      usedMemoryFallback: !getStorageAdapter(customStorage),
    };
  }
  const adapter = getStorageAdapter(customStorage);
  const serialized = JSON.stringify(normalized);
  if (!adapter) {
    memoryFallback = normalized;
    return {
      saved: true,
      state: normalized,
      warning: 'Browser localStorage is unavailable; notes are kept only in memory for this session.',
      usedMemoryFallback: true,
    };
  }
  try {
    adapter.setItem(STORAGE_KEY, serialized);
    return { saved: true, state: normalized, warning: '', usedMemoryFallback: false };
  } catch {
    memoryFallback = normalized;
    return {
      saved: false,
      state: normalized,
      warning: 'Unable to write to browser localStorage (storage may be full or blocked). Kept in memory only.',
      usedMemoryFallback: true,
    };
  }
}

/**
 * One-click purge of all locally stored data for this navigator.
 * @param {Storage | null} [customStorage]
 */
export function clearLocalState(customStorage = null) {
  memoryFallback = null;
  const adapter = getStorageAdapter(customStorage);
  if (!adapter) return { cleared: true };
  try {
    adapter.removeItem(STORAGE_KEY);
    return { cleared: true };
  } catch {
    return { cleared: false };
  }
}
