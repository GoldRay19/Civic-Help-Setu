/**
 * @file storage.js
 * @description Offline-first localStorage persistence with schema-version check,
 * pre-save PII redaction, corrupt-JSON recovery, and in-memory fallback when
 * browser storage is blocked or full (#6897, #6917).
 */

import {
  DOCUMENT_CHECKLIST_ITEMS,
  PROCESS_STAGES,
  STATE_PROFILES,
} from './catalog.js';
import {
  sanitizeAuditDraftForStorage,
} from './privacy.js';
import {
  BARRIER_CATEGORIES,
  JURISDICTION_AREA_TYPES,
  MAX_LOCAL_DRAFTS,
  OPERATOR_TYPES,
  SCHEMA_VERSION,
  STORAGE_KEY,
  TRANSPORT_MODES,
  URGENCY_LEVELS,
  VALID_TAB_IDS,
  createDefaultAnswers,
  createDefaultPortalState,
} from './schema.js';

const VALID_STATE_IDS = new Set(STATE_PROFILES.map((s) => s.id));
const VALID_AREA_TYPES = new Set(JURISDICTION_AREA_TYPES.map((a) => a.id));
const VALID_TRANSPORT_MODES = new Set(TRANSPORT_MODES.map((m) => m.id));
const VALID_BARRIER_CATEGORIES = new Set(BARRIER_CATEGORIES.map((b) => b.id));
const VALID_OPERATOR_TYPES = new Set(OPERATOR_TYPES.map((o) => o.id));
const VALID_URGENCY_LEVELS = new Set(URGENCY_LEVELS.map((u) => u.id));
const VALID_STAGE_IDS = new Set(PROCESS_STAGES.map((s) => s.id));
const VALID_DOCUMENT_IDS = new Set(DOCUMENT_CHECKLIST_ITEMS.map((d) => d.id));
const VALID_TABS = new Set(VALID_TAB_IDS);

let memoryFallback = null;

function getSafeStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const probeKey = `${STORAGE_KEY}__probe`;
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return window.localStorage;
  } catch {
    return null;
  }
}

export function resetMemoryFallbackForTests() {
  memoryFallback = null;
}

function pickAllowed(value, allowedSet, fallback) {
  return typeof value === 'string' && allowedSet.has(value) ? value : fallback;
}

function normalizeAnswers(raw) {
  const defaults = createDefaultAnswers();
  if (!raw || typeof raw !== 'object') return defaults;
  return {
    stateId: pickAllowed(raw.stateId, VALID_STATE_IDS, defaults.stateId),
    areaType: pickAllowed(raw.areaType, VALID_AREA_TYPES, defaults.areaType),
    transportMode: pickAllowed(raw.transportMode, VALID_TRANSPORT_MODES, defaults.transportMode),
    barrierCategory: pickAllowed(raw.barrierCategory, VALID_BARRIER_CATEGORIES, defaults.barrierCategory),
    operatorType: pickAllowed(raw.operatorType, VALID_OPERATOR_TYPES, defaults.operatorType),
    urgency: pickAllowed(raw.urgency, VALID_URGENCY_LEVELS, defaults.urgency),
    hasPreviousRef: Boolean(raw.hasPreviousRef),
    disagreementObserved: Boolean(raw.disagreementObserved),
  };
}

function normalizeCheckedDocumentIds(raw) {
  if (!Array.isArray(raw)) return [];
  const unique = new Set();
  for (const id of raw) {
    if (typeof id === 'string' && VALID_DOCUMENT_IDS.has(id)) {
      unique.add(id);
    }
    if (unique.size >= 40) break;
  }
  return Array.from(unique);
}

export function loadPortalState() {
  const defaults = createDefaultPortalState();
  const storage = getSafeStorage();
  const backend = storage ? 'localStorage' : 'memory';

  try {
    const raw = storage ? storage.getItem(STORAGE_KEY) : memoryFallback;
    if (!raw) {
      return { state: defaults, backend, error: null };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return {
        state: defaults,
        backend,
        error: 'Saved local data was malformed and reset to safe defaults.',
      };
    }

    const drafts = Array.isArray(parsed.drafts)
      ? parsed.drafts.slice(0, MAX_LOCAL_DRAFTS).map(sanitizeAuditDraftForStorage)
      : [];

    const checkedDocumentIds = normalizeCheckedDocumentIds(parsed.checkedDocumentIds);

    return {
      state: {
        schemaVersion: SCHEMA_VERSION,
        answers: normalizeAnswers(parsed.answers),
        checkedDocumentIds,
        drafts,
        activeTab: pickAllowed(parsed.activeTab, VALID_TABS, defaults.activeTab),
        activeStageId: pickAllowed(parsed.activeStageId, VALID_STAGE_IDS, defaults.activeStageId),
        acknowledgedSafetyNotice: Boolean(parsed.acknowledgedSafetyNotice),
      },
      backend,
      error: null,
    };
  } catch {
    return {
      state: defaults,
      backend,
      error: 'Saved local session could not be parsed. Defaults were loaded safely.',
    };
  }
}

export function savePortalState(state) {
  const safePayload = {
    schemaVersion: SCHEMA_VERSION,
    answers: normalizeAnswers(state?.answers),
    checkedDocumentIds: normalizeCheckedDocumentIds(state?.checkedDocumentIds),
    drafts: Array.isArray(state?.drafts)
      ? state.drafts.slice(0, MAX_LOCAL_DRAFTS).map(sanitizeAuditDraftForStorage)
      : [],
    activeTab: pickAllowed(state?.activeTab, VALID_TABS, 'workflow'),
    activeStageId: pickAllowed(state?.activeStageId, VALID_STAGE_IDS, 'stage_observe'),
    acknowledgedSafetyNotice: Boolean(state?.acknowledgedSafetyNotice),
  };

  let serialized;
  try {
    serialized = JSON.stringify(safePayload);
  } catch {
    return {
      persisted: false,
      backend: 'memory',
      error: 'Unable to serialize session state.',
    };
  }

  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, serialized);
      return { persisted: true, backend: 'localStorage', error: null };
    } catch {
      memoryFallback = serialized;
      return {
        persisted: false,
        backend: 'memory',
        error: 'Browser storage is unavailable or full. Changes stay in memory for this tab only.',
      };
    }
  }

  memoryFallback = serialized;
  return {
    persisted: false,
    backend: 'memory',
    error: 'Browser storage is blocked. Changes stay in memory for this tab only.',
  };
}

export function clearPortalState() {
  memoryFallback = null;
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
      return { cleared: true, backend: 'localStorage', error: null };
    } catch {
      return { cleared: false, backend: 'memory', error: 'Could not clear browser storage.' };
    }
  }
  return { cleared: true, backend: 'memory', error: null };
}
