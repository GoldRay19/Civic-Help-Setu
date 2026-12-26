/**
 * @file pdsWeighingScaleStorage.js
 * @description Consent-gated, versioned, leak-guarded browser storage adapter
 * for the Public Distribution Shop Weighing Scale Verification and Complaint Tracker (#6122).
 */

import {
  DEFAULT_REFERENCE_DATE,
  SCHEMA_VERSION,
  STORAGE_KEY,
} from '../data/pdsWeighingScaleData.js';
import {
  inspectStorageWrite,
  safeStorageWrite,
} from './sensitiveStorageGuardService.js';
import {
  detectSensitiveData,
  redactSensitiveInput,
} from './pdsWeighingScaleService.js';

export const MAX_STORAGE_BYTES = 120000;

export function createEmptyDraftState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    savedAt: null,
    form: {
      state: 'Delhi',
      district: '',
      shopArea: '',
      visitDate: '',
      commodity: '',
      receiptKg: '',
      scaleKg: '',
      tareZeroed: 'unsure',
      verificationMark: 'unsure',
      complaintStage: 'observing',
    },
    checkedEvidence: {},
    chronology: [],
    previousVersionSnapshot: null,
  };
}

export function migrateDraftState(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createEmptyDraftState();
  }
  if (raw.schemaVersion === SCHEMA_VERSION) {
    return {
      ...createEmptyDraftState(),
      ...raw,
      form: { ...createEmptyDraftState().form, ...(raw.form || {}) },
      checkedEvidence: raw.checkedEvidence && typeof raw.checkedEvidence === 'object' ? raw.checkedEvidence : {},
      chronology: Array.isArray(raw.chronology) ? raw.chronology : [],
    };
  }
  // Safe v0 -> v1 migration preserving rollback snapshot
  return {
    schemaVersion: SCHEMA_VERSION,
    savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : DEFAULT_REFERENCE_DATE,
    form: { ...createEmptyDraftState().form, ...(raw.form || {}) },
    checkedEvidence: raw.checkedEvidence && typeof raw.checkedEvidence === 'object' ? raw.checkedEvidence : {},
    chronology: Array.isArray(raw.chronology) ? raw.chronology : [],
    previousVersionSnapshot: raw,
  };
}

export function loadDraftState(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return { ok: true, state: createEmptyDraftState(), recovered: false, error: null };
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { ok: true, state: createEmptyDraftState(), recovered: false, error: null };
    const parsed = JSON.parse(raw);
    const migrated = migrateDraftState(parsed);
    return { ok: true, state: migrated, recovered: true, error: null };
  } catch {
    return {
      ok: false,
      state: createEmptyDraftState(),
      recovered: false,
      error: 'Saved draft could not be parsed and was safely ignored. You can start fresh or reset local storage.',
    };
  }
}

export function saveDraftState(
  draft,
  { consentGranted = false, storage = typeof localStorage !== 'undefined' ? localStorage : null } = {}
) {
  if (!consentGranted) {
    return { ok: false, reason: 'consent_required', error: 'Enable local draft saving consent before storing notes on this device.' };
  }
  if (!storage) {
    return { ok: false, reason: 'storage_unavailable', error: 'Browser storage is unavailable right now.' };
  }

  const piiHits = detectSensitiveData({
    form: draft?.form,
    chronology: draft?.chronology,
  });
  if (piiHits.length > 0) {
    return {
      ok: false,
      reason: 'pii_blocked',
      error: `Draft not saved because sensitive data was detected: ${piiHits.join(', ')}.`,
    };
  }

  const payload = {
    ...migrateDraftState(draft),
    schemaVersion: SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
  };

  // Extra defense-in-depth redaction on free-text notes
  payload.form = {
    ...payload.form,
    district: redactSensitiveInput(payload.form.district || ''),
    shopArea: redactSensitiveInput(payload.form.shopArea || ''),
    commodity: redactSensitiveInput(payload.form.commodity || ''),
  };
  payload.chronology = payload.chronology.map((entry) => ({
    ...entry,
    title: redactSensitiveInput(entry.title || ''),
    detail: redactSensitiveInput(entry.detail || ''),
  }));

  const serialized = JSON.stringify(payload);
  if (serialized.length > MAX_STORAGE_BYTES) {
    return { ok: false, reason: 'quota_guard', error: 'Draft exceeds the safe local storage size limit.' };
  }

  const guard = inspectStorageWrite(STORAGE_KEY, serialized, 'localStorage');
  if (!guard.allowed) {
    return { ok: false, reason: 'leak_guard', error: guard.reason || 'Blocked by local storage safety guard.' };
  }

  const written = safeStorageWrite(STORAGE_KEY, payload, storage);
  if (!written) {
    return { ok: false, reason: 'write_failed', error: 'Could not save draft locally. Retry or download a summary instead.' };
  }

  return { ok: true, state: payload, reason: null, error: null };
}

export function rollbackDraftState(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  const loaded = loadDraftState(storage);
  if (!loaded.state.previousVersionSnapshot) {
    return { ok: false, state: loaded.state, error: 'No previous schema snapshot is available for rollback.' };
  }
  const restored = migrateDraftState(loaded.state.previousVersionSnapshot);
  restored.previousVersionSnapshot = null;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(restored));
  } catch {
    return { ok: false, state: loaded.state, error: 'Could not write rollback snapshot.' };
  }
  return { ok: true, state: restored, error: null };
}

export function clearDraftState(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return { ok: true };
  try {
    storage.removeItem(STORAGE_KEY);
    return { ok: true };
  } catch {
    return { ok: false, error: 'Unable to clear local draft storage.' };
  }
}
