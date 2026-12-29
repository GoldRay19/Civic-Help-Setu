/**
 * @file storage.js
 * @description Consent-gated, redacted browser-only persistence for the
 * Inter-State Migrant Worker Welfare and Registration Guide (#7272).
 *
 * Guarantees:
 * - Writes nothing unless explicit consent is granted.
 * - Redacts free-text notes and strips disallowed upload/ID keys before save.
 * - Falls back to in-memory storage if localStorage is unavailable or throws.
 * - Never sends data over the network.
 */

import { redactSensitiveText, stripDisallowedKeys } from './privacy.js';

export const STORAGE_KEY = 'chs_inter_state_migrant_welfare_guide_v1';
export const STORAGE_SCHEMA_VERSION = '1.0.0';

let memoryStore = null;

function getSafeLocalStorage() {
  if (typeof window === 'undefined') return null;
  try {
    const ls = window.localStorage;
    if (!ls || typeof ls.getItem !== 'function' || typeof ls.setItem !== 'function') {
      return null;
    }
    return ls;
  } catch {
    return null;
  }
}

export function sanitizeSnapshot(raw = {}) {
  const stripped = stripDisallowedKeys(raw);
  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    originStateId: typeof stripped?.originStateId === 'string' ? stripped.originStateId : 'bihar',
    destinationStateId:
      typeof stripped?.destinationStateId === 'string' ? stripped.destinationStateId : 'maharashtra',
    sectorId: typeof stripped?.sectorId === 'string' ? stripped.sectorId : 'construction',
    hiringMode: typeof stripped?.hiringMode === 'string' ? stripped.hiringMode : 'contractor',
    rationCardType:
      typeof stripped?.rationCardType === 'string' ? stripped.rationCardType : 'nfsa-phh-aay',
    daysAtDestination:
      stripped?.daysAtDestination === '' || stripped?.daysAtDestination === undefined || stripped?.daysAtDestination === null
        ? ''
        : String(stripped.daysAtDestination).slice(0, 6),
    moveDate: typeof stripped?.moveDate === 'string' ? stripped.moveDate.slice(0, 10) : '',
    hasEshramUan: Boolean(stripped?.hasEshramUan),
    hasOriginBocw: Boolean(stripped?.hasOriginBocw),
    immediateDanger: Boolean(stripped?.immediateDanger),
    medicalEmergency: Boolean(stripped?.medicalEmergency),
    documentsWithheld: Boolean(stripped?.documentsWithheld),
    unpaidWages: Boolean(stripped?.unpaidWages),
    agentFeeDemanded: Boolean(stripped?.agentFeeDemanded),
    checkedDocIds: Array.isArray(stripped?.checkedDocIds)
      ? stripped.checkedDocIds.filter((id) => typeof id === 'string').slice(0, 25)
      : [],
    notes: redactSensitiveText(stripped?.notes || '', { max: 1000 }),
  };
}

export function saveGuideState(state, { consent = false } = {}) {
  if (!consent) {
    return { saved: false, backend: 'none', reason: 'consent_required' };
  }
  const snapshot = sanitizeSnapshot(state);
  const serialized = JSON.stringify(snapshot);
  const ls = getSafeLocalStorage();
  if (ls) {
    try {
      ls.setItem(STORAGE_KEY, serialized);
      memoryStore = snapshot;
      return { saved: true, backend: 'localStorage', reason: null };
    } catch {
      memoryStore = snapshot;
      return { saved: true, backend: 'memory', reason: 'storage_unavailable' };
    }
  }
  memoryStore = snapshot;
  return { saved: true, backend: 'memory', reason: 'storage_unavailable' };
}

export function loadGuideState() {
  const ls = getSafeLocalStorage();
  if (ls) {
    try {
      const raw = ls.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.schemaVersion === STORAGE_SCHEMA_VERSION) {
          return sanitizeSnapshot(parsed);
        }
      }
    } catch {
      return memoryStore ? sanitizeSnapshot(memoryStore) : null;
    }
  }
  return memoryStore ? sanitizeSnapshot(memoryStore) : null;
}

export function clearGuideState() {
  memoryStore = null;
  const ls = getSafeLocalStorage();
  if (ls) {
    try {
      ls.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage clear errors safely.
    }
  }
  return { cleared: true };
}
