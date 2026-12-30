/**
 * @file storage.js
 * @description Opt-in, consent-gated localStorage persistence for #6914 with
 * automatic pre-save redaction, sensitive-data screening, corrupt-JSON recovery,
 * and SSR-safe in-memory fallback.
 */

import {
  DEFAULT_REFERENCE_DATE,
  DISPUTE_SCENARIO_IDS,
  FOLLOW_UP_STAGES,
  LOCAL_BODY_TYPES,
  PORTABILITY_MODES,
  SCHEMA_VERSION,
  isValidIsoDate,
} from './schema.js';
import { detectSensitiveData, redactPdsText } from './privacy.js';

export const STORAGE_KEY = 'chs_pds_portability_dispute_assistant_6914_v1';

const memoryStore = new Map();

function getStorageAdapter() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return {
        getItem: (k) => window.localStorage.getItem(k),
        setItem: (k, v) => window.localStorage.setItem(k, v),
        removeItem: (k) => window.localStorage.removeItem(k),
      };
    }
  } catch {
    // Blocked localStorage falls back cleanly to in-memory store.
  }
  return {
    getItem: (k) => (memoryStore.has(k) ? memoryStore.get(k) : null),
    setItem: (k, v) => memoryStore.set(k, v),
    removeItem: (k) => memoryStore.delete(k),
  };
}

export function getDefaultAssistantState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    consentToLocalSave: false,
    homeStateId: 'maharashtra',
    destinationStateId: 'uttar-pradesh',
    portabilityMode: 'inter_state',
    localBodyType: 'urban_ulb',
    scenarioId: 'inter_state_denial',
    incidentDate: '',
    referenceDate: DEFAULT_REFERENCE_DATE,
    checkedDocIds: [],
    draftNote: '',
    followUps: [],
  };
}

function sanitizeFollowUps(items) {
  if (!Array.isArray(items)) return [];
  return items
    .slice(0, 50)
    .filter((entry) => entry && typeof entry === 'object')
    .map((entry, idx) => ({
      id: typeof entry.id === 'string' ? entry.id.slice(0, 64) : `fu-${idx}`,
      date: isValidIsoDate(entry.date) ? entry.date : DEFAULT_REFERENCE_DATE,
      stage: FOLLOW_UP_STAGES.includes(entry.stage) ? entry.stage : 'preparing',
      summary: redactPdsText(entry.summary || '', { max: 300, multiline: false }),
    }))
    .filter((entry) => entry.summary.length >= 1);
}

function normalizeState(raw) {
  const defaults = getDefaultAssistantState();
  if (!raw || typeof raw !== 'object') return defaults;

  const redactedNote = redactPdsText(raw.draftNote || '', { max: 800, multiline: true });
  return {
    schemaVersion: SCHEMA_VERSION,
    consentToLocalSave: raw.consentToLocalSave === true,
    homeStateId: typeof raw.homeStateId === 'string' ? raw.homeStateId : defaults.homeStateId,
    destinationStateId:
      typeof raw.destinationStateId === 'string'
        ? raw.destinationStateId
        : defaults.destinationStateId,
    portabilityMode: PORTABILITY_MODES.includes(raw.portabilityMode)
      ? raw.portabilityMode
      : defaults.portabilityMode,
    localBodyType: LOCAL_BODY_TYPES.includes(raw.localBodyType)
      ? raw.localBodyType
      : defaults.localBodyType,
    scenarioId: DISPUTE_SCENARIO_IDS.includes(raw.scenarioId)
      ? raw.scenarioId
      : defaults.scenarioId,
    incidentDate: isValidIsoDate(raw.incidentDate) ? raw.incidentDate : '',
    referenceDate: isValidIsoDate(raw.referenceDate)
      ? raw.referenceDate
      : DEFAULT_REFERENCE_DATE,
    checkedDocIds: Array.isArray(raw.checkedDocIds)
      ? raw.checkedDocIds.filter((id) => typeof id === 'string').slice(0, 30)
      : [],
    draftNote: redactedNote,
    followUps: sanitizeFollowUps(raw.followUps),
  };
}

export function loadAssistantState() {
  const adapter = getStorageAdapter();
  try {
    const raw = adapter.getItem(STORAGE_KEY);
    if (!raw) return getDefaultAssistantState();
    const parsed = JSON.parse(raw);
    return normalizeState(parsed);
  } catch {
    // Corrupt JSON recovers safely by clearing broken payload.
    try {
      adapter.removeItem(STORAGE_KEY);
    } catch {
      // Ignore cleanup errors.
    }
    return getDefaultAssistantState();
  }
}

export function saveAssistantState(state) {
  const adapter = getStorageAdapter();
  const normalized = normalizeState(state);

  // Never persist unless user has explicitly opted in.
  if (!normalized.consentToLocalSave) {
    try {
      adapter.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage error.
    }
    return { saved: false, reason: 'consent_disabled', sensitiveBlocked: [] };
  }

  // Final defense-in-depth scan against unredacted sensitive patterns.
  const combined = [
    normalized.draftNote,
    ...normalized.followUps.map((f) => f.summary),
  ].join(' ');
  const residual = detectSensitiveData(combined);
  if (residual.length > 0) {
    return { saved: false, reason: 'sensitive_data_detected', sensitiveBlocked: residual };
  }

  try {
    adapter.setItem(STORAGE_KEY, JSON.stringify(normalized));
    return { saved: true, reason: 'ok', sensitiveBlocked: [] };
  } catch {
    return { saved: false, reason: 'storage_unavailable', sensitiveBlocked: [] };
  }
}

export function clearAssistantState() {
  const adapter = getStorageAdapter();
  try {
    adapter.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
