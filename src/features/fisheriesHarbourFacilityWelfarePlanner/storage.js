/**
 * @file storage.js
 * @description Local-only persistence with three strictly segregated keys,
 * SSR in-memory fallback, corruption recovery, and forced non-official pinning
 * for unverified community reports on both write and read (#7493).
 */

import { PROVENANCE_TYPES, REVIEW_STATES } from './schema.js';

export const STORAGE_KEYS = Object.freeze({
  planState: 'chs:fhfwp:plan-state:v1',
  communityReports: 'chs:fhfwp:community-unverified:v1',
  correctionDrafts: 'chs:fhfwp:correction-drafts:v1',
});

const memoryStore = new Map();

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

function readRaw(key) {
  const store = getStorage();
  if (store) {
    try {
      return store.getItem(key);
    } catch {
      return memoryStore.get(key) ?? null;
    }
  }
  return memoryStore.get(key) ?? null;
}

function writeRaw(key, value) {
  const serialized = JSON.stringify(value);
  const store = getStorage();
  if (store) {
    try {
      store.setItem(key, serialized);
      return;
    } catch {
      // Fall back to in-memory if storage quota exceeded or blocked.
    }
  }
  memoryStore.set(key, serialized);
}

function removeRaw(key) {
  const store = getStorage();
  if (store) {
    try {
      store.removeItem(key);
    } catch {
      // ignore storage errors
    }
  }
  memoryStore.delete(key);
}

function safeParse(raw, fallback) {
  if (!raw || typeof raw !== 'string') return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function enforceUnverifiedReport(record) {
  if (!record || typeof record !== 'object') return null;
  return {
    ...record,
    provenance: PROVENANCE_TYPES.COMMUNITY_UNVERIFIED,
    reviewState: REVIEW_STATES.UNVERIFIED_COMMUNITY_REPORT,
    isOfficialFact: false,
  };
}

export function loadPlanState() {
  const parsed = safeParse(readRaw(STORAGE_KEYS.planState), {});
  return {
    jurisdictionId: typeof parsed.jurisdictionId === 'string' ? parsed.jurisdictionId : 'maharashtra',
    harbourId: typeof parsed.harbourId === 'string' ? parsed.harbourId : '',
    roleId: typeof parsed.roleId === 'string' ? parsed.roleId : 'boat_owner_operator',
    selectedServiceIds: Array.isArray(parsed.selectedServiceIds)
      ? parsed.selectedServiceIds.filter((x) => typeof x === 'string')
      : [],
    checkedDocIds: Array.isArray(parsed.checkedDocIds)
      ? parsed.checkedDocIds.filter((x) => typeof x === 'string')
      : [],
    planNotes: Array.isArray(parsed.planNotes) ? parsed.planNotes.slice(0, 50) : [],
  };
}

export function savePlanState(nextState) {
  writeRaw(STORAGE_KEYS.planState, {
    jurisdictionId: nextState.jurisdictionId || 'maharashtra',
    harbourId: nextState.harbourId || '',
    roleId: nextState.roleId || 'boat_owner_operator',
    selectedServiceIds: Array.isArray(nextState.selectedServiceIds) ? nextState.selectedServiceIds : [],
    checkedDocIds: Array.isArray(nextState.checkedDocIds) ? nextState.checkedDocIds : [],
    planNotes: Array.isArray(nextState.planNotes) ? nextState.planNotes.slice(0, 50) : [],
  });
}

export function loadCommunityReports() {
  const parsed = safeParse(readRaw(STORAGE_KEYS.communityReports), []);
  if (!Array.isArray(parsed)) return [];
  return parsed.map(enforceUnverifiedReport).filter(Boolean).slice(0, 100);
}

export function saveCommunityReports(reports) {
  const safeList = (Array.isArray(reports) ? reports : [])
    .map(enforceUnverifiedReport)
    .filter(Boolean)
    .slice(0, 100);
  writeRaw(STORAGE_KEYS.communityReports, safeList);
  return safeList;
}

export function loadCorrectionDrafts() {
  const parsed = safeParse(readRaw(STORAGE_KEYS.correctionDrafts), []);
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter((entry) => entry && typeof entry === 'object')
    .map((entry) => ({ ...entry, isOfficialFact: false }))
    .slice(0, 50);
}

export function saveCorrectionDrafts(drafts) {
  const safeList = (Array.isArray(drafts) ? drafts : [])
    .filter((entry) => entry && typeof entry === 'object')
    .map((entry) => ({ ...entry, isOfficialFact: false }))
    .slice(0, 50);
  writeRaw(STORAGE_KEYS.correctionDrafts, safeList);
  return safeList;
}

export function clearAllPlannerData() {
  removeRaw(STORAGE_KEYS.planState);
  removeRaw(STORAGE_KEYS.communityReports);
  removeRaw(STORAGE_KEYS.correctionDrafts);
}

export function resetMemoryStoreForTests() {
  memoryStore.clear();
}
