import {
  SCHEMA_VERSION,
  STORAGE_KEY,
  createDefaultProfile,
  validateDeficiencyItem,
  validateProfile,
} from './schema.js';
import {
  maskReferenceLast4,
  sanitizeAndRedactText,
  stripUploadKeys,
} from './privacy.js';

let memoryFallback = null;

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

export function createEmptyTrackerState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    profile: createDefaultProfile(),
    checkedDocs: [],
    conditionStatuses: {},
    deficiencies: [],
    grievanceNotes: '',
    updatedAt: '',
  };
}

/**
 * Sanitizes and strips upload-like keys and PII before persisting or hydrating state.
 */
export function sanitizeStateForPersistence(rawState = {}, validStateIds = []) {
  const cleaned = stripUploadKeys(rawState);
  const { profile } = validateProfile(cleaned.profile || {}, validStateIds);

  const sanitizedProfile = {
    ...profile,
    districtLabel: sanitizeAndRedactText(profile.districtLabel, { max: 80, multiline: false }),
    maskedReferenceHint: maskReferenceLast4(profile.maskedReferenceHint),
    localNote: sanitizeAndRedactText(profile.localNote, { max: 1200, multiline: true }),
  };

  const checkedDocs = Array.isArray(cleaned.checkedDocs)
    ? [...new Set(cleaned.checkedDocs.filter((id) => typeof id === 'string').map((id) => id.slice(0, 64)))]
    : [];

  const conditionStatuses = {};
  if (cleaned.conditionStatuses && typeof cleaned.conditionStatuses === 'object') {
    const allowed = new Set(['pending', 'in_progress', 'evidence_ready', 'authority_cleared']);
    for (const [key, value] of Object.entries(cleaned.conditionStatuses)) {
      if (typeof key === 'string' && allowed.has(value)) {
        conditionStatuses[key.slice(0, 64)] = value;
      }
    }
  }

  const deficiencies = Array.isArray(cleaned.deficiencies)
    ? cleaned.deficiencies
        .slice(0, 30)
        .map((entry, index) => {
          const { valid, item } = validateDeficiencyItem(entry);
          if (!valid) return null;
          return {
            ...item,
            id: item.id || `def-${index + 1}`,
            code: sanitizeAndRedactText(item.code, { max: 40, multiline: false }),
            summary: sanitizeAndRedactText(item.summary, { max: 300, multiline: false }),
            note: sanitizeAndRedactText(item.note, { max: 400, multiline: true }),
          };
        })
        .filter(Boolean)
    : [];

  const grievanceNotes = sanitizeAndRedactText(cleaned.grievanceNotes || '', {
    max: 1200,
    multiline: true,
  });

  return {
    schemaVersion: SCHEMA_VERSION,
    profile: sanitizedProfile,
    checkedDocs,
    conditionStatuses,
    deficiencies,
    grievanceNotes,
    updatedAt: typeof cleaned.updatedAt === 'string' ? cleaned.updatedAt.slice(0, 32) : '',
  };
}

/**
 * Loads saved state with structured corrupted-JSON recovery reporting.
 */
export function loadTrackerState(validStateIds = []) {
  const store = getStorage();
  if (!store) {
    return {
      state: memoryFallback ? sanitizeStateForPersistence(memoryFallback, validStateIds) : createEmptyTrackerState(),
      storageMode: 'memory',
      error: '',
      recovered: false,
    };
  }

  let raw;
  try {
    raw = store.getItem(STORAGE_KEY);
  } catch {
    return {
      state: createEmptyTrackerState(),
      storageMode: 'memory',
      error: 'Browser local storage is unavailable. Continuing in session-only mode.',
      recovered: false,
    };
  }

  if (!raw) {
    return {
      state: createEmptyTrackerState(),
      storageMode: 'localStorage',
      error: '',
      recovered: false,
    };
  }

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Saved tracker data is not a JSON object.');
    }
    return {
      state: sanitizeStateForPersistence(parsed, validStateIds),
      storageMode: 'localStorage',
      error: '',
      recovered: false,
    };
  } catch {
    try {
      store.removeItem(STORAGE_KEY);
    } catch {
      // Ignore secondary cleanup failure
    }
    return {
      state: createEmptyTrackerState(),
      storageMode: 'localStorage',
      error: 'Saved browser notes were corrupted and safely cleared. You can continue with a fresh workspace.',
      recovered: true,
    };
  }
}

/**
 * Persists tracker state after redaction and upload-key stripping.
 * Skips localStorage completely when `sessionOnlyMode` is enabled.
 */
export function saveTrackerState(state, validStateIds = []) {
  const sanitized = sanitizeStateForPersistence(
    {
      ...state,
      updatedAt: new Date().toISOString().slice(0, 19) + 'Z',
    },
    validStateIds,
  );

  if (sanitized.profile.sessionOnlyMode) {
    memoryFallback = sanitized;
    const store = getStorage();
    if (store) {
      try {
        store.removeItem(STORAGE_KEY);
      } catch {
        // Ignore cleanup failure
      }
    }
    return { saved: true, storageMode: 'session', state: sanitized, error: '' };
  }

  const store = getStorage();
  if (!store) {
    memoryFallback = sanitized;
    return { saved: true, storageMode: 'memory', state: sanitized, error: '' };
  }

  try {
    store.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    memoryFallback = sanitized;
    return { saved: true, storageMode: 'localStorage', state: sanitized, error: '' };
  } catch {
    memoryFallback = sanitized;
    return {
      saved: false,
      storageMode: 'memory',
      state: sanitized,
      error: 'Unable to save to browser storage (quota or privacy restriction). Keeping changes in this session only.',
    };
  }
}

export function clearTrackerState() {
  memoryFallback = null;
  const store = getStorage();
  if (store) {
    try {
      store.removeItem(STORAGE_KEY);
    } catch {
      // Ignore cleanup failure
    }
  }
  return createEmptyTrackerState();
}
