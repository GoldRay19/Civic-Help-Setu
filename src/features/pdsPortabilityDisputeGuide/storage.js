/**
 * @file storage.js
 * @description Opt-in consent-gated localStorage persistence for the PDS
 * Portability and Ration Entitlement Dispute Assistant (#6894).
 *
 * Privacy invariants:
 * - Zero writes occur unless the user explicitly enables local device storage
 *   (`consentToLocalSave: true`).
 * - All free-text fields are redacted before serialization.
 * - A final sensitive-data scan refuses to write if unredacted patterns remain.
 * - Corrupt/malformed JSON recovers safely to defaults without crashing.
 * - When browser storage is unavailable, falls back cleanly to in-memory only.
 */

import {
  DEFAULT_REFERENCE_DATE,
  DISPUTE_SCENARIO_IDS,
  LOCAL_BODY_TYPES,
  MAX_LOCAL_RECORDS,
  PORTABILITY_MODES,
  SCHEMA_VERSION,
  isValidIsoDate,
} from './schema.js';
import { detectSensitiveData, redactPdsText, sanitizeFollowUpRecord } from './privacy.js';

export const STORAGE_KEY = 'chs_pds_portability_dispute_guide_v1';

let memoryStore = null;

function getBrowserLocalStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const probe = `${STORAGE_KEY}__probe`;
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return null;
  }
}

export function getDefaultAssistantState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    consentToLocalSave: false,
    homeStateId: 'maharashtra',
    destinationStateId: 'tamil_nadu',
    portabilityMode: 'inter_state',
    localBodyType: 'urban_ulb',
    scenarioId: 'biometric_auth_failure',
    incidentDate: '',
    checkedDocIds: [],
    draftNote: '',
    followUps: [],
    referenceDate: DEFAULT_REFERENCE_DATE,
  };
}

function normalizeState(raw) {
  const defaults = getDefaultAssistantState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return defaults;
  }
  const checkedDocIds = Array.isArray(raw.checkedDocIds)
    ? raw.checkedDocIds
        .filter((id) => typeof id === 'string' && id.length <= 64)
        .slice(0, 30)
    : [];
  const followUps = Array.isArray(raw.followUps)
    ? raw.followUps
        .filter((item) => item && typeof item === 'object')
        .slice(0, MAX_LOCAL_RECORDS)
        .map(sanitizeFollowUpRecord)
    : [];

  return {
    schemaVersion: SCHEMA_VERSION,
    consentToLocalSave: raw.consentToLocalSave === true,
    homeStateId:
      typeof raw.homeStateId === 'string' && raw.homeStateId.trim()
        ? raw.homeStateId.trim().slice(0, 48)
        : defaults.homeStateId,
    destinationStateId:
      typeof raw.destinationStateId === 'string' && raw.destinationStateId.trim()
        ? raw.destinationStateId.trim().slice(0, 48)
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
    checkedDocIds,
    draftNote: redactPdsText(typeof raw.draftNote === 'string' ? raw.draftNote : '', {
      max: 500,
      multiline: true,
    }),
    followUps,
    referenceDate: DEFAULT_REFERENCE_DATE,
  };
}

export function loadAssistantState() {
  const defaults = getDefaultAssistantState();
  const storage = getBrowserLocalStorage();
  try {
    const raw = storage ? storage.getItem(STORAGE_KEY) : memoryStore;
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    const normalized = normalizeState(parsed);
    if (!normalized.consentToLocalSave) {
      return defaults;
    }
    return normalized;
  } catch {
    return defaults;
  }
}

/**
 * Persists only when consentToLocalSave is strictly true. Clears saved data
 * when consent is false. Refuses to write if sensitive patterns survive.
 */
export function saveAssistantState(state) {
  const normalized = normalizeState(state);
  const storage = getBrowserLocalStorage();

  if (!normalized.consentToLocalSave) {
    memoryStore = null;
    if (storage) {
      try {
        storage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore removal errors when storage is restricted.
      }
    }
    return { persisted: false, backend: 'none', blockedFindings: [] };
  }

  const serialized = JSON.stringify(normalized);
  const leakCheck = detectSensitiveData(
    `${normalized.draftNote}\n${normalized.followUps.map((f) => `${f.shortLabel} ${f.note}`).join('\n')}`
  );
  if (leakCheck.length > 0) {
    return { persisted: false, backend: 'blocked', blockedFindings: leakCheck };
  }

  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, serialized);
      return { persisted: true, backend: 'localStorage', blockedFindings: [] };
    } catch {
      memoryStore = serialized;
      return { persisted: false, backend: 'memory', blockedFindings: [] };
    }
  }
  memoryStore = serialized;
  return { persisted: false, backend: 'memory', blockedFindings: [] };
}

export function clearAssistantState() {
  memoryStore = null;
  const storage = getBrowserLocalStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors in restricted environments.
    }
  }
}
