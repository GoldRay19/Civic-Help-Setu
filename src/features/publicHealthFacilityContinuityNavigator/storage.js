/**
 * Browser-local persistence with safe in-memory fallback (#8350).
 * Records are explicitly local previews — not a shared live hospital feed.
 */

import { INITIAL_GAP_RECORDS } from './catalog.js';

export const CONTINUITY_STORAGE_KEY = 'chs_health_facility_continuity_v1';
const MAX_RECORDS = 300;
const MAX_AUDIT = 600;

export function createEmptyContinuityState() {
  return {
    publications: [],
    drafts: [],
    referrals: [],
    gaps: [...INITIAL_GAP_RECORDS],
    auditEvents: [],
  };
}

let memoryState = createEmptyContinuityState();

function getStorage() {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function normalise(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  if (
    !Array.isArray(value.publications) ||
    !Array.isArray(value.drafts) ||
    !Array.isArray(value.referrals) ||
    !Array.isArray(value.gaps) ||
    !Array.isArray(value.auditEvents)
  ) {
    return null;
  }
  return {
    publications: value.publications.slice(-MAX_RECORDS),
    drafts: value.drafts.slice(-MAX_RECORDS),
    referrals: value.referrals.slice(-MAX_RECORDS),
    gaps: value.gaps.slice(-MAX_RECORDS),
    auditEvents: value.auditEvents.slice(-MAX_AUDIT),
  };
}

export function loadContinuityState() {
  const storage = getStorage();
  if (!storage) {
    return {
      state: normalise(memoryState) || createEmptyContinuityState(),
      storageMode: 'memory',
      error: '',
    };
  }
  try {
    const raw = storage.getItem(CONTINUITY_STORAGE_KEY);
    if (!raw) {
      return {
        state: createEmptyContinuityState(),
        storageMode: 'browser_local',
        error: '',
      };
    }
    const parsed = normalise(JSON.parse(raw));
    if (!parsed) {
      return {
        state: createEmptyContinuityState(),
        storageMode: 'browser_local',
        error: 'Saved local preview data could not be read. Showing fresh reference state.',
      };
    }
    return { state: parsed, storageMode: 'browser_local', error: '' };
  } catch {
    return {
      state: normalise(memoryState) || createEmptyContinuityState(),
      storageMode: 'memory',
      error: 'Browser storage is unavailable. Changes stay in memory for this session only.',
    };
  }
}

export function saveContinuityState(nextState) {
  const normalised = normalise(nextState);
  if (!normalised) {
    return { saved: false, storageMode: 'unavailable', error: 'Invalid continuity state.' };
  }
  memoryState = normalised;
  const storage = getStorage();
  if (!storage) return { saved: true, storageMode: 'memory', error: '' };
  try {
    storage.setItem(CONTINUITY_STORAGE_KEY, JSON.stringify(normalised));
    return { saved: true, storageMode: 'browser_local', error: '' };
  } catch {
    return {
      saved: true,
      storageMode: 'memory',
      error: 'Browser storage is unavailable. Updates are kept in memory only.',
    };
  }
}
