/**
 * @file storage.js
 * @description Consent-gated browser localStorage persistence for Issue #7822.
 *
 * Guarantees:
 * - ZERO writes to localStorage before explicit user opt-in (`consentGranted: true`)
 * - Automatic pre-save sanitization and patient-identity redaction
 * - Full purge of localStorage on consent withdrawal or manual clear
 * - Corrupt-payload recovery and SSR/private-mode memory fallback
 */

import {
  RECORD_PROVENANCE_TYPES,
  SCHEMA_VERSION,
  validateIncidentEntrySchema,
} from './schema.js';
import { redactSensitiveText, sanitizePlainLine } from './privacy.js';

export const STORAGE_KEY = 'chs.biomedical_waste_complaint_guide.v1';

let memoryState = null;

function createEmptyState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    consentGranted: false,
    entries: [],
    checkedEvidence: [],
    savedAt: null,
  };
}

function getLocalStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    return window.localStorage;
  } catch {
    return null;
  }
}

function sanitizeStoredEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = {
    id: sanitizePlainLine(raw.id, 64),
    maskedRef: sanitizePlainLine(raw.maskedRef, 40).toUpperCase(),
    stateCode: sanitizePlainLine(raw.stateCode, 8).toUpperCase(),
    incidentTypeId: sanitizePlainLine(raw.incidentTypeId, 60),
    facilityTypeId: sanitizePlainLine(raw.facilityTypeId, 60),
    statusId: sanitizePlainLine(raw.statusId, 40) || 'preparing_notes',
    observedDate: sanitizePlainLine(raw.observedDate, 10),
    followUpDate: sanitizePlainLine(raw.followUpDate, 10),
    districtLabel: redactSensitiveText(sanitizePlainLine(raw.districtLabel, 80)).sanitized,
    shortSummary: redactSensitiveText(sanitizePlainLine(raw.shortSummary, 160)).sanitized,
    redactedNotes: redactSensitiveText(sanitizePlainLine(raw.redactedNotes, 600)).sanitized,
    provenance:
      raw.provenance === RECORD_PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE
        ? RECORD_PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE
        : RECORD_PROVENANCE_TYPES.USER_ENTERED,
    isIllustrativeSample: Boolean(raw.isIllustrativeSample),
    officiallyConfirmed: false,
  };
  return validateIncidentEntrySchema(candidate).valid ? candidate : null;
}

function normalizeState(raw) {
  if (!raw || typeof raw !== 'object') return createEmptyState();
  const entries = Array.isArray(raw.entries)
    ? raw.entries.map(sanitizeStoredEntry).filter(Boolean).slice(0, 100)
    : [];
  const checkedEvidence = Array.isArray(raw.checkedEvidence)
    ? [
        ...new Set(
          raw.checkedEvidence.map((item) => sanitizePlainLine(item, 80)).filter(Boolean),
        ),
      ]
    : [];
  return {
    schemaVersion: SCHEMA_VERSION,
    consentGranted: Boolean(raw.consentGranted),
    entries,
    checkedEvidence,
    savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : null,
  };
}

export function loadGuideState() {
  const storage = getLocalStorage();
  if (!storage) {
    return memoryState ? normalizeState(memoryState) : createEmptyState();
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return memoryState ? normalizeState(memoryState) : createEmptyState();
    return normalizeState(JSON.parse(raw));
  } catch {
    return createEmptyState();
  }
}

export function saveGuideState(nextState) {
  const normalized = normalizeState(nextState);
  const payload = {
    ...normalized,
    savedAt: new Date().toISOString(),
  };

  // Never write to localStorage unless explicit opt-in consent is active.
  if (!payload.consentGranted) {
    memoryState = payload;
    return { persisted: false, mode: 'memory', state: payload };
  }

  const storage = getLocalStorage();
  if (!storage) {
    memoryState = payload;
    return { persisted: false, mode: 'memory', state: payload };
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    memoryState = payload;
    return { persisted: true, mode: 'localStorage', state: payload };
  } catch {
    memoryState = payload;
    return { persisted: false, mode: 'memory', state: payload };
  }
}

export function purgeGuideState() {
  memoryState = null;
  const storage = getLocalStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage access errors in restricted modes.
    }
  }
  return createEmptyState();
}

export function resetGuideMemoryForTests() {
  memoryState = null;
}
