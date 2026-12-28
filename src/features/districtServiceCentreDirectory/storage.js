/**
 * @file storage.js
 * @description Versioned, privacy-safe browser localStorage persistence with
 * corrupt-payload recovery and SSR/private-mode memory fallback for Issue #7335.
 * User notes stay strictly on-device.
 */

import {
  RECORD_PROVENANCE_TYPES,
  SCHEMA_VERSION,
  validateFeedbackEntrySchema,
} from './schema.js';
import { redactSensitiveText, sanitizePlainLine } from './privacy.js';

export const STORAGE_KEY = 'chs.district_service_centre_directory.v1';

let memoryFallback = null;

export function createDefaultState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    entries: [],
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

function sanitizeEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = {
    id: sanitizePlainLine(raw.id, 64),
    maskedReference: sanitizePlainLine(raw.maskedReference, 40).toUpperCase(),
    stateCode: sanitizePlainLine(raw.stateCode, 8).toUpperCase(),
    centreId: sanitizePlainLine(raw.centreId, 80),
    categoryId: sanitizePlainLine(raw.categoryId, 48),
    outcomeTag: sanitizePlainLine(raw.outcomeTag, 48),
    visitDate: sanitizePlainLine(raw.visitDate, 10),
    summary: redactSensitiveText(sanitizePlainLine(raw.summary, 420)).sanitized,
    feeObservedNote: redactSensitiveText(sanitizePlainLine(raw.feeObservedNote, 200)).sanitized,
    accessibilityNote: redactSensitiveText(sanitizePlainLine(raw.accessibilityNote, 200)).sanitized,
    provenance:
      raw.provenance === RECORD_PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE
        ? RECORD_PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE
        : RECORD_PROVENANCE_TYPES.USER_ENTERED,
    isIllustrativeSample: Boolean(raw.isIllustrativeSample),
    officiallyConfirmed: false,
  };
  return validateFeedbackEntrySchema(candidate).valid ? candidate : null;
}

function normalizeState(parsed) {
  if (!parsed || typeof parsed !== 'object') {
    return createDefaultState();
  }
  const entries = Array.isArray(parsed.entries)
    ? parsed.entries.map(sanitizeEntry).filter(Boolean).slice(0, 100)
    : [];
  const checkedDocs = Array.isArray(parsed.checkedDocs)
    ? [...new Set(parsed.checkedDocs.map((item) => sanitizePlainLine(item, 80)).filter(Boolean))]
    : [];
  return {
    schemaVersion: SCHEMA_VERSION,
    entries,
    checkedDocs,
    savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : null,
  };
}

export function loadDirectoryState() {
  const storage = getStorage();
  if (!storage) {
    return memoryFallback ? normalizeState(memoryFallback) : createDefaultState();
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    return normalizeState(parsed);
  } catch {
    return createDefaultState();
  }
}

export function saveDirectoryState(nextState) {
  const normalized = {
    ...normalizeState(nextState),
    savedAt: new Date().toISOString(),
  };
  const storage = getStorage();
  if (!storage) {
    memoryFallback = normalized;
    return { state: normalized, mode: 'memory', persisted: false };
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    return { state: normalized, mode: 'localStorage', persisted: true };
  } catch {
    memoryFallback = normalized;
    return { state: normalized, mode: 'memory', persisted: false };
  }
}

export function clearDirectoryState() {
  memoryFallback = null;
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors in restricted browsing modes.
    }
  }
  return createDefaultState();
}

export function resetMemoryFallbackForTests() {
  memoryFallback = null;
}
