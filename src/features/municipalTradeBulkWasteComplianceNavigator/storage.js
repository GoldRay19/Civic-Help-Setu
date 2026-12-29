/**
 * @file storage.js
 * @description Local-only browser storage wrapper with SSR safety, memory
 * fallback, schema sanitization, and explicit reset controls. No data leaves
 * the user's device.
 */

import { SCHEMA_VERSION, validateLogRecordSchema } from './schema.js';
import { redactNavigatorText, stripDisallowedUploads } from './privacy.js';

export const STORAGE_KEY = 'chs_mtwbwg_navigator_v1';

let memoryFallbackState = createEmptyState();

export function createEmptyState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    checkedEvidenceIds: [],
    records: [],
    updatedAt: null,
  };
}

function getStorageAdapter() {
  if (typeof window === 'undefined') return null;
  try {
    if (!window.localStorage) return null;
    const probeKey = `${STORAGE_KEY}__probe`;
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return window.localStorage;
  } catch {
    return null;
  }
}

function sanitizeStoredRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const cleaned = stripDisallowedUploads(raw);
  const candidate = {
    id: String(cleaned.id || ''),
    maskedFacilityRef: redactNavigatorText(cleaned.maskedFacilityRef || '').slice(0, 40),
    cityId: String(cleaned.cityId || ''),
    categoryId: String(cleaned.categoryId || ''),
    logDate: String(cleaned.logDate || ''),
    streamId: String(cleaned.streamId || ''),
    quantityKg: Number(cleaned.quantityKg),
    collectorRef: redactNavigatorText(cleaned.collectorRef || '').slice(0, 60),
    inspectionStatus: String(cleaned.inspectionStatus || 'self_check_pending'),
    notes: redactNavigatorText(cleaned.notes || '').slice(0, 240),
    provenance:
      cleaned.provenance === 'illustrative_sample' ? 'illustrative_sample' : 'user_entered',
    officiallyConfirmed: false,
  };
  return validateLogRecordSchema(candidate).valid ? candidate : null;
}

export function normalizePersistedState(raw) {
  if (!raw || typeof raw !== 'object') return createEmptyState();
  const checkedEvidenceIds = Array.isArray(raw.checkedEvidenceIds)
    ? Array.from(
        new Set(raw.checkedEvidenceIds.filter((id) => typeof id === 'string' && id.length <= 64)),
      )
    : [];
  const records = Array.isArray(raw.records)
    ? raw.records.map(sanitizeStoredRecord).filter(Boolean).slice(0, 100)
    : [];
  return {
    schemaVersion: SCHEMA_VERSION,
    checkedEvidenceIds,
    records,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
  };
}

export function loadNavigatorState() {
  const storage = getStorageAdapter();
  if (!storage) {
    return { state: normalizePersistedState(memoryFallbackState), mode: 'memory' };
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { state: createEmptyState(), mode: 'localStorage' };
    return { state: normalizePersistedState(JSON.parse(raw)), mode: 'localStorage' };
  } catch {
    return { state: normalizePersistedState(memoryFallbackState), mode: 'memory' };
  }
}

export function saveNavigatorState(nextState) {
  const normalized = normalizePersistedState({
    ...nextState,
    updatedAt: new Date().toISOString(),
  });
  memoryFallbackState = normalized;
  const storage = getStorageAdapter();
  if (!storage) {
    return { state: normalized, mode: 'memory', persisted: false };
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    return { state: normalized, mode: 'localStorage', persisted: true };
  } catch {
    return { state: normalized, mode: 'memory', persisted: false };
  }
}

export function clearNavigatorState() {
  memoryFallbackState = createEmptyState();
  const storage = getStorageAdapter();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors in restricted browser contexts.
    }
  }
  return createEmptyState();
}

export function resetMemoryFallbackForTests() {
  memoryFallbackState = createEmptyState();
}
