/**
 * @file storage.js
 * @description Local-only, privacy-safe persistence and draft recovery for the
 * Public Playground Safety Inspection and Equipment Repair Accountability Tracker (#6089).
 *
 * - Never transmits entries to any remote server.
 * - Privacy-scans state before writing to localStorage.
 * - Falls back cleanly to session memory during SSR, private mode, or storage errors.
 */

import { assertPrivacySafe, redactSensitiveText } from './accountabilityEngine.js';
import {
  AUTHORITATIVE_SOURCES,
  SYNTHETIC_SEED_RECORDS,
  TRACKER_SCHEMA_VERSION,
} from './catalog.js';

export const STORAGE_KEY = 'chs_playground_safety_accountability_v1';
const memoryFallback = new Map();

export function createEmptyDraft(jurisdictionId = 'IN-KA-BLR-BBMP') {
  return {
    jurisdictionId,
    parkId: '',
    parkName: '',
    landmark: '',
    equipmentCategory: 'swings',
    defectSummary: '',
    observedDate: '',
    safetyIsolated: false,
  };
}

export function createInitialTrackerState() {
  return {
    schemaVersion: TRACKER_SCHEMA_VERSION,
    selectedJurisdictionId: 'IN-KA-BLR-BBMP',
    language: 'en',
    plainLanguage: true,
    lowBandwidth: false,
    checkedChecklistIds: [],
    records: SYNTHETIC_SEED_RECORDS.map((r) => structuredClone(r)),
    sources: AUTHORITATIVE_SOURCES.map((s) => structuredClone(s)),
    draft: createEmptyDraft('IN-KA-BLR-BBMP'),
    hasUnsavedDraft: false,
    updatedAt: '',
  };
}

function getStorageDriver() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probe = `${STORAGE_KEY}__probe`;
      window.localStorage.setItem(probe, '1');
      window.localStorage.removeItem(probe);
      return { driver: window.localStorage, mode: 'localStorage' };
    }
  } catch {
    // Blocked or unavailable storage — fall back to memory.
  }
  return { driver: null, mode: 'memory' };
}

function sanitizeChecklist(list) {
  if (!Array.isArray(list)) return [];
  return list.filter((id) => typeof id === 'string' && id.length > 0 && id.length <= 80).slice(0, 100);
}

function sanitizeState(raw) {
  const base = createInitialTrackerState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;

  const selectedJurisdictionId =
    typeof raw.selectedJurisdictionId === 'string' && raw.selectedJurisdictionId
      ? raw.selectedJurisdictionId
      : base.selectedJurisdictionId;

  const draft = raw.draft && typeof raw.draft === 'object'
    ? {
        jurisdictionId: typeof raw.draft.jurisdictionId === 'string' ? raw.draft.jurisdictionId : selectedJurisdictionId,
        parkId: String(raw.draft.parkId || '').slice(0, 64),
        parkName: String(raw.draft.parkName || '').slice(0, 120),
        landmark: String(raw.draft.landmark || '').slice(0, 160),
        equipmentCategory: String(raw.draft.equipmentCategory || 'swings').slice(0, 64),
        defectSummary: String(raw.draft.defectSummary || '').slice(0, 280),
        observedDate: String(raw.draft.observedDate || '').slice(0, 10),
        safetyIsolated: Boolean(raw.draft.safetyIsolated),
      }
    : createEmptyDraft(selectedJurisdictionId);

  const hasUnsavedDraft = Boolean(
    draft.parkName.trim() || draft.defectSummary.trim() || draft.landmark.trim()
  );

  return {
    schemaVersion: TRACKER_SCHEMA_VERSION,
    selectedJurisdictionId,
    language: ['en', 'hi', 'mr'].includes(raw.language) ? raw.language : 'en',
    plainLanguage: raw.plainLanguage !== false,
    lowBandwidth: Boolean(raw.lowBandwidth),
    checkedChecklistIds: sanitizeChecklist(raw.checkedChecklistIds),
    records: Array.isArray(raw.records) && raw.records.length > 0 ? raw.records.slice(0, 120) : base.records,
    sources: Array.isArray(raw.sources) && raw.sources.length > 0 ? raw.sources.slice(0, 60) : base.sources,
    draft,
    hasUnsavedDraft,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
  };
}

export function loadTrackerState() {
  const { driver, mode } = getStorageDriver();
  try {
    const raw = driver ? driver.getItem(STORAGE_KEY) : memoryFallback.get(STORAGE_KEY) || null;
    if (!raw) {
      return {
        state: createInitialTrackerState(),
        storageMode: mode,
        corrupted: false,
        recoveredDraft: false,
      };
    }
    const parsed = JSON.parse(raw);
    const state = sanitizeState(parsed);
    return {
      state,
      storageMode: mode,
      corrupted: false,
      recoveredDraft: state.hasUnsavedDraft,
    };
  } catch {
    return {
      state: createInitialTrackerState(),
      storageMode: mode,
      corrupted: true,
      recoveredDraft: false,
    };
  }
}

export function saveTrackerState(nextState) {
  try {
    assertPrivacySafe(nextState.draft, 'draft');
  } catch (err) {
    return {
      ok: false,
      error: err.message,
      code: err.code,
      storageMode: getStorageDriver().mode,
    };
  }

  const sanitized = {
    ...sanitizeState(nextState),
    updatedAt: new Date().toISOString(),
  };
  const { driver, mode } = getStorageDriver();
  const serialized = JSON.stringify(sanitized);

  try {
    if (driver) {
      driver.setItem(STORAGE_KEY, serialized);
    } else {
      memoryFallback.set(STORAGE_KEY, serialized);
    }
    return { ok: true, state: sanitized, storageMode: mode, error: null };
  } catch {
    memoryFallback.set(STORAGE_KEY, serialized);
    return { ok: true, state: sanitized, storageMode: 'memory', error: null };
  }
}

export function clearTrackerState() {
  memoryFallback.delete(STORAGE_KEY);
  const { driver } = getStorageDriver();
  if (driver) {
    try {
      driver.removeItem(STORAGE_KEY);
    } catch {
      // Ignore cleanup error.
    }
  }
  return createInitialTrackerState();
}

export function exportRedactedJson(state) {
  const safe = sanitizeState(state);
  const redactedRecords = safe.records.map((rec) => ({
    recordId: rec.recordId,
    jurisdictionId: rec.jurisdictionId,
    parkName: redactSensitiveText(rec.parkName),
    landmark: redactSensitiveText(rec.landmark),
    equipmentCategory: rec.equipmentCategory,
    defectSummary: redactSensitiveText(rec.defectSummary),
    observedDate: rec.observedDate,
    stage: rec.stage,
    origin: rec.origin,
    isSyntheticExample: Boolean(rec.isSyntheticExample),
    safetyIsolated: Boolean(rec.safetyIsolated),
    inspectionRecord: rec.inspectionRecord
      ? {
          ...rec.inspectionRecord,
          findings: redactSensitiveText(rec.inspectionRecord.findings),
        }
      : null,
    workOrder: rec.workOrder
      ? {
          ...rec.workOrder,
          scope: redactSensitiveText(rec.workOrder.scope),
        }
      : null,
    closureEvidence: rec.closureEvidence
      ? {
          ...rec.closureEvidence,
          notes: redactSensitiveText(rec.closureEvidence.notes),
        }
      : null,
    reviewerNotes: (rec.reviewerNotes || []).map((rn) => ({
      ...rn,
      note: redactSensitiveText(rn.note),
    })),
    auditTrail: (rec.auditTrail || []).map((entry) => ({
      ...entry,
      note: redactSensitiveText(entry.note),
    })),
  }));

  return JSON.stringify(
    {
      schemaVersion: TRACKER_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      disclaimer:
        'Local-only redacted export from Civic Help Setu. Not an official government filing or live status confirmation.',
      selectedJurisdictionId: safe.selectedJurisdictionId,
      checkedChecklistIds: safe.checkedChecklistIds,
      records: redactedRecords,
    },
    null,
    2
  );
}
