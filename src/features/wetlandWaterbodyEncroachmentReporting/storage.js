/**
 * @file storage.js
 * @description Versioned, privacy-safe browser localStorage persistence with
 * corrupt-payload recovery and SSR/private-mode memory fallback.
 * Nothing entered by the user is transmitted off-device.
 */

import {
  RECORD_PROVENANCE_TYPES,
  SCHEMA_VERSION,
  validateReportEntrySchema,
} from './schema.js';
import { redactSensitiveText, sanitizePlainLine } from './privacy.js';

export const STORAGE_KEY = 'chs.wetland_waterbody_encroachment_reporting.v1';

let memoryFallback = null;

function createDefaultState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    entries: [],
    checkedEvidence: [],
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

function sanitizeStoredEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = {
    id: sanitizePlainLine(raw.id, 64),
    maskedRef: sanitizePlainLine(raw.maskedRef, 40).toUpperCase(),
    stateCode: sanitizePlainLine(raw.stateCode, 8).toUpperCase(),
    districtLabel: redactSensitiveText(sanitizePlainLine(raw.districtLabel, 80)).sanitized,
    waterbodyTypeId: sanitizePlainLine(raw.waterbodyTypeId, 48),
    encroachmentTypeId: sanitizePlainLine(raw.encroachmentTypeId, 48),
    notificationStatus: sanitizePlainLine(raw.notificationStatus, 40),
    mapCertainty: sanitizePlainLine(raw.mapCertainty, 40),
    stageId: sanitizePlainLine(raw.stageId, 32) || 'map_check',
    observedDate: sanitizePlainLine(raw.observedDate, 10),
    followUpDueDate: sanitizePlainLine(raw.followUpDueDate, 10),
    waterbodyLabel: redactSensitiveText(sanitizePlainLine(raw.waterbodyLabel, 120)).sanitized,
    approxCoords: sanitizePlainLine(raw.approxCoords, 32),
    observationNotes: redactSensitiveText(sanitizePlainLine(raw.observationNotes, 800)).sanitized,
    acknowledgementRef: redactSensitiveText(sanitizePlainLine(raw.acknowledgementRef, 40)).sanitized,
    provenance:
      raw.provenance === RECORD_PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE
        ? RECORD_PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE
        : RECORD_PROVENANCE_TYPES.USER_ENTERED,
    isIllustrativeSample: Boolean(raw.isIllustrativeSample),
    officiallyConfirmed: false,
  };
  return validateReportEntrySchema(candidate).valid ? candidate : null;
}

function normalizeState(parsed) {
  if (!parsed || typeof parsed !== 'object') return createDefaultState();
  const entries = Array.isArray(parsed.entries)
    ? parsed.entries.map(sanitizeStoredEntry).filter(Boolean).slice(0, 100)
    : [];
  const checkedEvidence = Array.isArray(parsed.checkedEvidence)
    ? [...new Set(parsed.checkedEvidence.map((id) => sanitizePlainLine(id, 64)).filter(Boolean))]
    : [];
  return {
    schemaVersion: SCHEMA_VERSION,
    entries,
    checkedEvidence,
    savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : null,
  };
}

export function loadWorkflowState() {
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

export function saveWorkflowState(nextState) {
  const normalized = normalizeState({
    ...nextState,
    savedAt: new Date().toISOString(),
  });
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

export function clearWorkflowState() {
  memoryFallback = null;
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors in restricted browsers.
    }
  }
  return createDefaultState();
}
