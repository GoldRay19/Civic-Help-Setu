/**
 * @file storage.js
 * @description Versioned, privacy-safe browser localStorage persistence with
 * corrupt-payload recovery and SSR/private-mode memory fallback.
 * Nothing is transmitted off the user's device.
 */

import { RECORD_PROVENANCE_TYPES, SCHEMA_VERSION, validateLocalNoteSchema } from './schema.js';
import { redactSensitiveText, sanitizePlainLine } from './privacy.js';

export const STORAGE_KEY = 'chs.public_land_encroachment_lookup.v1';

let memoryFallback = null;

function createDefaultState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    notes: [],
    checkedDocs: [],
    savedAt: null,
  };
}

function getStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    return window.localStorage;
  } catch {
    return null;
  }
}

function sanitizeNote(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = {
    id: sanitizePlainLine(raw.id, 64),
    maskedRef: sanitizePlainLine(raw.maskedRef, 40),
    stateCode: sanitizePlainLine(raw.stateCode, 8).toUpperCase(),
    districtLabel: sanitizePlainLine(raw.districtLabel, 80),
    landCategoryId: sanitizePlainLine(raw.landCategoryId, 60),
    stageId: sanitizePlainLine(raw.stageId, 60),
    shortTitle: redactSensitiveText(sanitizePlainLine(raw.shortTitle, 120)).sanitized,
    factualNotes: redactSensitiveText(sanitizePlainLine(raw.factualNotes, 600)).sanitized,
    notedDate: sanitizePlainLine(raw.notedDate, 10),
    provenance:
      raw.provenance === RECORD_PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE
        ? RECORD_PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE
        : RECORD_PROVENANCE_TYPES.USER_ENTERED,
    isIllustrativeSample: Boolean(raw.isIllustrativeSample),
    officiallyConfirmed: false,
  };

  return validateLocalNoteSchema(candidate).valid ? candidate : null;
}

export function loadWorkspaceState() {
  const storage = getStorage();
  if (!storage) {
    return {
      state: memoryFallback ? { ...memoryFallback } : createDefaultState(),
      recoveredFromCorruption: false,
      usingMemoryFallback: true,
    };
  }

  let rawText;
  try {
    rawText = storage.getItem(STORAGE_KEY);
  } catch {
    return {
      state: memoryFallback ? { ...memoryFallback } : createDefaultState(),
      recoveredFromCorruption: false,
      usingMemoryFallback: true,
    };
  }

  if (!rawText) {
    return {
      state: createDefaultState(),
      recoveredFromCorruption: false,
      usingMemoryFallback: false,
    };
  }

  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
      storage.removeItem(STORAGE_KEY);
      return {
        state: createDefaultState(),
        recoveredFromCorruption: true,
        usingMemoryFallback: false,
      };
    }

    const notes = Array.isArray(parsed.notes)
      ? parsed.notes.map(sanitizeNote).filter(Boolean).slice(0, 50)
      : [];
    const checkedDocs = Array.isArray(parsed.checkedDocs)
      ? [...new Set(parsed.checkedDocs.filter((id) => typeof id === 'string').slice(0, 50))]
      : [];

    return {
      state: {
        schemaVersion: SCHEMA_VERSION,
        notes,
        checkedDocs,
        savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : null,
      },
      recoveredFromCorruption: false,
      usingMemoryFallback: false,
    };
  } catch {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage cleanup failures in locked-down browsers.
    }
    return {
      state: createDefaultState(),
      recoveredFromCorruption: true,
      usingMemoryFallback: false,
    };
  }
}

export function saveWorkspaceState(nextState) {
  const payload = {
    schemaVersion: SCHEMA_VERSION,
    notes: Array.isArray(nextState?.notes)
      ? nextState.notes.map(sanitizeNote).filter(Boolean).slice(0, 50)
      : [],
    checkedDocs: Array.isArray(nextState?.checkedDocs)
      ? [...new Set(nextState.checkedDocs.filter((id) => typeof id === 'string').slice(0, 50))]
      : [],
    savedAt: new Date().toISOString(),
  };

  memoryFallback = payload;

  const storage = getStorage();
  if (!storage) {
    return { state: payload, usingMemoryFallback: true, persisted: false };
  }

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { state: payload, usingMemoryFallback: false, persisted: true };
  } catch {
    return { state: payload, usingMemoryFallback: true, persisted: false };
  }
}

export function clearWorkspaceState() {
  const fresh = createDefaultState();
  memoryFallback = fresh;
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore remove errors.
    }
  }
  return fresh;
}
