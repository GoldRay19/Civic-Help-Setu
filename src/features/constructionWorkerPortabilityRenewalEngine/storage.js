/**
 * @file storage.js
 * @description Consent-gated localStorage persistence with pre-save PII redaction,
 * disallowed credential/upload stripping, bounded version history retention,
 * corruption recovery, and in-memory fallback (#7501).
 */

import { redactSensitiveText, sanitizeCaseRecord, stripDisallowedFields } from './privacy.js';
import { SCHEMA_VERSION, validateVersionEntry } from './schema.js';

export const STORAGE_KEY = 'chs_bocw_portability_renewal_engine_v1';
export const MAX_HISTORY_ENTRIES = 40;
const memoryFallback = new Map();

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

function sanitizeHistoryEntries(entries) {
  if (!Array.isArray(entries)) return [];
  return entries
    .filter((entry) => validateVersionEntry(entry))
    .slice(0, MAX_HISTORY_ENTRIES)
    .map((entry) => ({
      ...entry,
      summary: redactSensitiveText(entry.summary || '', 300).text,
      rationale: redactSensitiveText(entry.rationale || '', 400).text,
    }));
}

function sanitizeAmbiguityRecords(items) {
  if (!Array.isArray(items)) return [];
  return items.slice(0, 30).map((item) => ({
    id: String(item.id || '').slice(0, 80),
    code: String(item.code || '').slice(0, 60),
    status: String(item.status || 'open').slice(0, 40),
    resolutionRationale: redactSensitiveText(item.resolutionRationale || '', 400).text,
    resolvedByRole: String(item.resolvedByRole || '').slice(0, 60),
    uncertaintyOverride: String(item.uncertaintyOverride || '').slice(0, 60),
    updatedAt: String(item.updatedAt || '').slice(0, 20),
  }));
}

export function saveEngineState(state, { consentGiven = false } = {}) {
  if (!consentGiven) {
    return {
      saved: false,
      reason: 'consent_required',
      storageMode: 'none',
      redactedFields: [],
    };
  }

  const { clean: strippedRoot, strippedKeys } = stripDisallowedFields(state);
  const { record: sanitizedCase, redactedFields: caseRedactedFields } = sanitizeCaseRecord(
    strippedRoot.caseInput || {},
  );

  const safePayload = {
    schemaVersion: SCHEMA_VERSION,
    consentGiven: true,
    savedAt: new Date().toISOString().slice(0, 10),
    caseInput: sanitizedCase,
    ambiguities: sanitizeAmbiguityRecords(strippedRoot.ambiguities),
    versionHistory: sanitizeHistoryEntries(strippedRoot.versionHistory),
    overridesByJurisdiction:
      strippedRoot.overridesByJurisdiction && typeof strippedRoot.overridesByJurisdiction === 'object'
        ? strippedRoot.overridesByJurisdiction
        : {},
  };

  const allRedactedFields = Array.from(new Set([...strippedKeys, ...caseRedactedFields]));
  const serialized = JSON.stringify(safePayload);
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, serialized);
      return { saved: true, storageMode: 'localStorage', redactedFields: allRedactedFields };
    } catch {
      memoryFallback.set(STORAGE_KEY, serialized);
      return { saved: true, storageMode: 'memory', redactedFields: allRedactedFields };
    }
  }

  memoryFallback.set(STORAGE_KEY, serialized);
  return { saved: true, storageMode: 'memory', redactedFields: allRedactedFields };
}

export function loadEngineState() {
  const storage = getStorage();
  let raw;
  if (storage) {
    try {
      raw = storage.getItem(STORAGE_KEY);
    } catch {
      raw = memoryFallback.get(STORAGE_KEY) || null;
    }
  } else {
    raw = memoryFallback.get(STORAGE_KEY) || null;
  }

  if (!raw) return { state: null, recoveredFromCorruption: false };

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.consentGiven !== true) {
      return { state: null, recoveredFromCorruption: false };
    }
    const { record: sanitizedCase } = sanitizeCaseRecord(parsed.caseInput || {});
    return {
      state: {
        schemaVersion: parsed.schemaVersion || SCHEMA_VERSION,
        consentGiven: true,
        savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : '',
        caseInput: sanitizedCase,
        ambiguities: sanitizeAmbiguityRecords(parsed.ambiguities),
        versionHistory: sanitizeHistoryEntries(parsed.versionHistory),
        overridesByJurisdiction:
          parsed.overridesByJurisdiction && typeof parsed.overridesByJurisdiction === 'object'
            ? parsed.overridesByJurisdiction
            : {},
      },
      recoveredFromCorruption: false,
    };
  } catch {
    clearEngineState();
    return { state: null, recoveredFromCorruption: true };
  }
}

export function clearEngineState() {
  memoryFallback.delete(STORAGE_KEY);
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors in restricted browser contexts.
    }
  }
  return { cleared: true };
}
