/**
 * @file storage.js
 * @description Offline-first local storage helpers with mandatory PII redaction
 * and safe in-memory fallback when storage is unavailable or restricted.
 */

import { redactPassengerText } from './privacy.js';

export const STORAGE_KEY = 'chs.railwayDisruptionSupport.v1';

const DEFAULT_STATE = Object.freeze({
  savedCardIds: Object.freeze([]),
  localNote: '',
  language: 'en',
  lowBandwidth: false,
});

const memoryStore = {
  savedCardIds: [],
  localNote: '',
  language: 'en',
  lowBandwidth: false,
};

function canUseStorage() {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function loadNavigatorState() {
  if (!canUseStorage()) {
    return { ...memoryStore, savedCardIds: [...memoryStore.savedCardIds] };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_STATE, savedCardIds: [] };
    }
    const parsed = JSON.parse(raw);
    return {
      savedCardIds: Array.isArray(parsed?.savedCardIds)
        ? parsed.savedCardIds.filter((id) => typeof id === 'string').slice(0, 20)
        : [],
      localNote:
        typeof parsed?.localNote === 'string'
          ? redactPassengerText(parsed.localNote, { max: 800 })
          : '',
      language: ['en', 'hi', 'mr'].includes(parsed?.language) ? parsed.language : 'en',
      lowBandwidth: Boolean(parsed?.lowBandwidth),
    };
  } catch {
    return { ...memoryStore, savedCardIds: [...memoryStore.savedCardIds] };
  }
}

export function saveNavigatorState(nextState = {}) {
  const sanitized = {
    savedCardIds: Array.isArray(nextState.savedCardIds)
      ? Array.from(new Set(nextState.savedCardIds.filter((id) => typeof id === 'string'))).slice(0, 20)
      : [],
    localNote: redactPassengerText(nextState.localNote || '', { max: 800 }),
    language: ['en', 'hi', 'mr'].includes(nextState.language) ? nextState.language : 'en',
    lowBandwidth: Boolean(nextState.lowBandwidth),
  };
  memoryStore.savedCardIds = [...sanitized.savedCardIds];
  memoryStore.localNote = sanitized.localNote;
  memoryStore.language = sanitized.language;
  memoryStore.lowBandwidth = sanitized.lowBandwidth;

  if (!canUseStorage()) {
    return { saved: true, backend: 'memory', state: sanitized };
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    return { saved: true, backend: 'localStorage', state: sanitized };
  } catch {
    return { saved: true, backend: 'memory', state: sanitized };
  }
}

export function clearStoredNote() {
  const current = loadNavigatorState();
  return saveNavigatorState({ ...current, localNote: '' });
}
