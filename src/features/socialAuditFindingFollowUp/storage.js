/**
 * @file storage.js
 * @description Versioned, privacy-safe browser localStorage persistence with
 * corrupt-payload recovery and SSR/private-mode memory fallback.
 * Nothing entered by the resident is transmitted off-device.
 */

import {
  RECORD_PROVENANCE_TYPES,
  SCHEMA_VERSION,
  validateRegisterEntrySchema,
} from './schema.js';
import { redactSensitiveText, sanitizePlainLine } from './privacy.js';

export const STORAGE_KEY = 'chs.social_audit_follow_up_register.v1';

let memoryFallback = null;

function createDefaultState() {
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
    maskedFindingRef: sanitizePlainLine(raw.maskedFindingRef, 40).toUpperCase(),
    stateCode: sanitizePlainLine(raw.stateCode, 8).toUpperCase(),
    localBodyType: sanitizePlainLine(raw.localBodyType, 40) || 'gram_panchayat',
    districtLabel: redactSensitiveText(sanitizePlainLine(raw.districtLabel, 80)).sanitized,
    schemeId: sanitizePlainLine(raw.schemeId, 60),
    categoryId: sanitizePlainLine(raw.categoryId, 60),
    severity: ['high', 'medium', 'low'].includes(raw.severity) ? raw.severity : 'medium',
    statusId: sanitizePlainLine(raw.statusId, 40),
    stageId: sanitizePlainLine(raw.stageId, 24),
    responsibleTier: sanitizePlainLine(raw.responsibleTier, 24) || 'local_body',
    observedDate: sanitizePlainLine(raw.observedDate, 10),
    targetDueDate: sanitizePlainLine(raw.targetDueDate, 10) || '',
    shortTitle: redactSensitiveText(sanitizePlainLine(raw.shortTitle, 140)).sanitized,
    correctiveActionNotes: redactSensitiveText(
      sanitizePlainLine(raw.correctiveActionNotes, 600),
    ).sanitized,
    provenance:
      raw.provenance === RECORD_PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE
        ? RECORD_PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE
        : RECORD_PROVENANCE_TYPES.USER_ENTERED,
    isIllustrativeSample: Boolean(raw.isIllustrativeSample),
    officiallyConfirmed: false,
  };

  return validateRegisterEntrySchema(candidate).valid ? candidate : null;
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

export function loadRegisterState() {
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

export function saveRegisterState(nextState) {
  const payload = {
    ...normalizeState(nextState),
    savedAt: new Date().toISOString(),
  };
  const storage = getStorage();
  if (!storage) {
    memoryFallback = payload;
    return { persisted: false, mode: 'memory', state: payload };
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { persisted: true, mode: 'localStorage', state: payload };
  } catch {
    memoryFallback = payload;
    return { persisted: false, mode: 'memory', state: payload };
  }
}

export function clearRegisterState() {
  memoryFallback = null;
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors in restricted browser modes.
    }
  }
  return createDefaultState();
}

export function resetMemoryFallbackForTests() {
  memoryFallback = null;
}
