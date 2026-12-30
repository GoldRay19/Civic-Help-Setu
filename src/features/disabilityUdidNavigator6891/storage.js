/**
 * @file storage.js
 * @description Memory-only-by-default session persistence with explicit user opt-in,
 * schema checks, automatic sanitization, and resilient error/corruption recovery.
 */

import {
  SCHEMA_VERSION,
  STORAGE_KEY,
  VALID_CARD_STATUS_IDS,
  VALID_GEOGRAPHY_IDS,
  VALID_PERCENTAGE_IDS,
  VALID_SERVICE_TRACK_IDS,
  isValidIsoDate,
} from './schema.js';
import { maskReferenceId, redactSensitiveText } from './privacy.js';

export const DEFAULT_SESSION_STATE = Object.freeze({
  schemaVersion: SCHEMA_VERSION,
  consentToStoreLocally: false,
  form: Object.freeze({
    track: 'initial_certification',
    stateCode: 'MH',
    moveToDifferentState: false,
    destinationStateCode: 'KA',
    geography: 'urban',
    cardStatus: 'none',
    percentageBand: 'unknown',
    isMinor: false,
    rejectionDate: '',
    maskedReference: '',
    privateNotes: '',
  }),
  checkedItems: Object.freeze({}),
});

export function cloneDefaultState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    consentToStoreLocally: false,
    form: { ...DEFAULT_SESSION_STATE.form },
    checkedItems: {},
  };
}

function getDefaultStorage() {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage || null;
  } catch {
    return null;
  }
}

export function sanitizeStateForSave(rawState) {
  const base = cloneDefaultState();
  if (!rawState || typeof rawState !== 'object') return base;

  const rawForm = rawState.form && typeof rawState.form === 'object' ? rawState.form : {};
  const rawChecked =
    rawState.checkedItems && typeof rawState.checkedItems === 'object' ? rawState.checkedItems : {};

  const checkedItems = {};
  for (const [key, value] of Object.entries(rawChecked)) {
    if (typeof key === 'string' && key.length <= 100 && Boolean(value)) {
      checkedItems[key] = true;
    }
  }

  return {
    schemaVersion: SCHEMA_VERSION,
    consentToStoreLocally: Boolean(rawState.consentToStoreLocally),
    form: {
      track: VALID_SERVICE_TRACK_IDS.has(rawForm.track) ? rawForm.track : base.form.track,
      stateCode:
        typeof rawForm.stateCode === 'string' && /^[A-Z_]{2,10}$/.test(rawForm.stateCode)
          ? rawForm.stateCode
          : base.form.stateCode,
      moveToDifferentState: Boolean(rawForm.moveToDifferentState),
      destinationStateCode:
        typeof rawForm.destinationStateCode === 'string' &&
        /^[A-Z_]{2,10}$/.test(rawForm.destinationStateCode)
          ? rawForm.destinationStateCode
          : base.form.destinationStateCode,
      geography: VALID_GEOGRAPHY_IDS.has(rawForm.geography)
        ? rawForm.geography
        : base.form.geography,
      cardStatus: VALID_CARD_STATUS_IDS.has(rawForm.cardStatus)
        ? rawForm.cardStatus
        : base.form.cardStatus,
      percentageBand: VALID_PERCENTAGE_IDS.has(rawForm.percentageBand)
        ? rawForm.percentageBand
        : base.form.percentageBand,
      isMinor: Boolean(rawForm.isMinor),
      rejectionDate: isValidIsoDate(rawForm.rejectionDate) ? rawForm.rejectionDate : '',
      maskedReference: maskReferenceId(rawForm.maskedReference || ''),
      privateNotes: redactSensitiveText(rawForm.privateNotes || '', 600),
    },
    checkedItems,
  };
}

export function loadStoredState(storageAdapter) {
  const storage = storageAdapter === undefined ? getDefaultStorage() : storageAdapter;
  if (!storage) {
    return {
      state: cloneDefaultState(),
      storageAvailable: false,
      warning: '',
    };
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        state: cloneDefaultState(),
        storageAvailable: true,
        warning: '',
      };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
      try {
        storage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore cleanup failures.
      }
      return {
        state: cloneDefaultState(),
        storageAvailable: true,
        warning:
          'Previous saved preferences used an incompatible format and were cleared. Running in memory-only mode.',
      };
    }
    const sanitized = sanitizeStateForSave(parsed);
    if (!sanitized.consentToStoreLocally) {
      try {
        storage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore cleanup failures.
      }
      return {
        state: cloneDefaultState(),
        storageAvailable: true,
        warning: '',
      };
    }
    return {
      state: sanitized,
      storageAvailable: true,
      warning: '',
    };
  } catch {
    return {
      state: cloneDefaultState(),
      storageAvailable: true,
      warning:
        'Saved browser data could not be read (corrupted JSON or restricted storage). Running in memory-only mode.',
    };
  }
}

export function saveStoredState(nextState, storageAdapter) {
  const sanitized = sanitizeStateForSave(nextState);
  const storage = storageAdapter === undefined ? getDefaultStorage() : storageAdapter;

  if (!sanitized.consentToStoreLocally) {
    if (storage) {
      try {
        storage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore cleanup failures.
      }
    }
    return { saved: false, mode: 'memory-only', warning: '' };
  }

  if (!storage) {
    return {
      saved: false,
      mode: 'memory-only',
      warning: 'Browser local storage is unavailable. Changes stay in memory for this tab only.',
    };
  }

  try {
    // Strip privateNotes when writing to localStorage so sensitive narrative text never persists unnecessarily.
    const minimizedPayload = {
      ...sanitized,
      form: {
        ...sanitized.form,
        privateNotes: '',
      },
    };
    storage.setItem(STORAGE_KEY, JSON.stringify(minimizedPayload));
    return {
      saved: true,
      mode: 'local-opt-in',
      warning: sanitized.form.privateNotes
        ? 'Selections saved locally; free-text notes stay in memory only and were excluded from browser storage.'
        : '',
    };
  } catch {
    return {
      saved: false,
      mode: 'memory-only',
      warning: 'Browser storage quota exceeded or blocked. Changes remain in memory for this session only.',
    };
  }
}

export function clearStoredState(storageAdapter) {
  const storage = storageAdapter === undefined ? getDefaultStorage() : storageAdapter;
  if (!storage) return { cleared: true };
  try {
    storage.removeItem(STORAGE_KEY);
    return { cleared: true };
  } catch {
    return { cleared: false };
  }
}
