/**
 * @file storage.js
 * @description Versioned, privacy-safe browser localStorage persistence for Issue #7491
 * with corrupt-payload recovery, re-validation, re-redaction, and SSR/private-mode
 * memory fallback. Nothing entered by the user leaves the device.
 */

import {
  RECORD_PROVENANCE_TYPES,
  SCHEMA_VERSION,
  validateCommunityReportSchema,
  validateTimelineEntrySchema,
} from './schema.js';
import { redactSensitiveText, sanitizePlainLine } from './privacy.js';

export const STORAGE_KEY = 'chs.crop_insurance_claim_event_assessment_navigator.v1';

let memoryFallback = null;

function createDefaultState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    entries: [],
    communityReports: [],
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

function sanitizeStoredTimelineEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = {
    id: sanitizePlainLine(raw.id, 64),
    maskedRef: sanitizePlainLine(raw.maskedRef, 32).toUpperCase(),
    stateCode: sanitizePlainLine(raw.stateCode, 8).toUpperCase(),
    eventTypeId: sanitizePlainLine(raw.eventTypeId, 48),
    stageId: sanitizePlainLine(raw.stageId, 40),
    eventDate: sanitizePlainLine(raw.eventDate, 10),
    intimationDate: sanitizePlainLine(raw.intimationDate, 10),
    followUpDueDate: sanitizePlainLine(raw.followUpDueDate, 10),
    approxAreaHa:
      raw.approxAreaHa === '' || raw.approxAreaHa === undefined || raw.approxAreaHa === null
        ? ''
        : sanitizePlainLine(String(raw.approxAreaHa), 16),
    insuranceUnitLabel: redactSensitiveText(
      sanitizePlainLine(raw.insuranceUnitLabel, 80),
    ).sanitized,
    acknowledgementRef: redactSensitiveText(
      sanitizePlainLine(raw.acknowledgementRef, 40),
    ).sanitized,
    notes: redactSensitiveText(sanitizePlainLine(raw.notes, 600)).sanitized,
    provenance:
      raw.provenance === RECORD_PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE
        ? RECORD_PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE
        : RECORD_PROVENANCE_TYPES.USER_ENTERED,
    isCommunityReport: false,
    officiallyConfirmed: false,
  };
  return validateTimelineEntrySchema(candidate).valid ? candidate : null;
}

function sanitizeStoredCommunityReport(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = {
    id: sanitizePlainLine(raw.id, 64),
    stateCode: sanitizePlainLine(raw.stateCode, 8).toUpperCase(),
    eventTypeId: sanitizePlainLine(raw.eventTypeId, 48),
    observedDate: sanitizePlainLine(raw.observedDate, 10),
    unitAreaHint: redactSensitiveText(sanitizePlainLine(raw.unitAreaHint, 80)).sanitized,
    summary: redactSensitiveText(sanitizePlainLine(raw.summary, 500)).sanitized,
    isCommunityReport: true,
    isIllustrativeSample: Boolean(raw.isIllustrativeSample),
    provenance: RECORD_PROVENANCE_TYPES.COMMUNITY_UNVERIFIED,
    officiallyConfirmed: false,
  };
  return validateCommunityReportSchema(candidate).valid ? candidate : null;
}

function normalizeState(parsed) {
  if (!parsed || typeof parsed !== 'object') return createDefaultState();
  const entries = Array.isArray(parsed.entries)
    ? parsed.entries.map(sanitizeStoredTimelineEntry).filter(Boolean).slice(0, 100)
    : [];
  const communityReports = Array.isArray(parsed.communityReports)
    ? parsed.communityReports.map(sanitizeStoredCommunityReport).filter(Boolean).slice(0, 100)
    : [];
  const checkedEvidence = Array.isArray(parsed.checkedEvidence)
    ? [...new Set(parsed.checkedEvidence.map((id) => sanitizePlainLine(id, 64)).filter(Boolean))]
    : [];
  return {
    schemaVersion: SCHEMA_VERSION,
    entries,
    communityReports,
    checkedEvidence,
    savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : null,
  };
}

export function loadNavigatorState() {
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

export function saveNavigatorState(nextState) {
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

export function clearNavigatorState() {
  memoryFallback = null;
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage access errors in restricted modes
    }
  }
  return createDefaultState();
}
