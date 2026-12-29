/**
 * @file storage.js
 * @description Local-only browser storage with SSR in-memory fallback, corruption
 * recovery, and strict key separation between user preferences, unverified
 * community reports, and correction drafts (#7492).
 */

import { DEFAULT_REFERENCE_DATE } from './schema.js';

export const STORAGE_KEYS = Object.freeze({
  workspaceState: 'chs:icsvh:workspace-state:v1',
  communityUnverified: 'chs:icsvh:community-unverified:v1',
  correctionDrafts: 'chs:icsvh:correction-drafts:v1',
});

const memoryFallback = new Map();

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Private browsing or blocked storage — fall back to memory.
  }
  return null;
}

function readRaw(key) {
  const store = getStorage();
  if (!store) return memoryFallback.get(key) ?? null;
  try {
    return store.getItem(key);
  } catch {
    return memoryFallback.get(key) ?? null;
  }
}

function writeRaw(key, value) {
  const store = getStorage();
  if (!store) {
    memoryFallback.set(key, value);
    return true;
  }
  try {
    store.setItem(key, value);
    return true;
  } catch {
    memoryFallback.set(key, value);
    return false;
  }
}

function removeRaw(key) {
  const store = getStorage();
  if (store) {
    try {
      store.removeItem(key);
    } catch {
      // ignore
    }
  }
  memoryFallback.delete(key);
}

export function createDefaultWorkspaceState() {
  return {
    schemaVersion: '1.0.0',
    stateCode: 'MH',
    canalSystemId: 'mh-mula-left',
    roleId: 'farmer',
    seasonFilter: 'all',
    noticeTypeFilter: 'all',
    reachFilter: 'all',
    referenceDate: DEFAULT_REFERENCE_DATE,
    language: 'en',
    compactPrint: false,
    checkedChecklistIds: [],
    verificationNotes: [],
  };
}

export function loadWorkspaceState() {
  const raw = readRaw(STORAGE_KEYS.workspaceState);
  if (!raw) return createDefaultWorkspaceState();
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return createDefaultWorkspaceState();
    }
    const defaults = createDefaultWorkspaceState();
    return {
      ...defaults,
      stateCode: typeof parsed.stateCode === 'string' ? parsed.stateCode : defaults.stateCode,
      canalSystemId:
        typeof parsed.canalSystemId === 'string'
          ? parsed.canalSystemId
          : defaults.canalSystemId,
      roleId: typeof parsed.roleId === 'string' ? parsed.roleId : defaults.roleId,
      seasonFilter:
        typeof parsed.seasonFilter === 'string' ? parsed.seasonFilter : defaults.seasonFilter,
      noticeTypeFilter:
        typeof parsed.noticeTypeFilter === 'string'
          ? parsed.noticeTypeFilter
          : defaults.noticeTypeFilter,
      reachFilter:
        typeof parsed.reachFilter === 'string' ? parsed.reachFilter : defaults.reachFilter,
      language: parsed.language === 'hi' ? 'hi' : 'en',
      compactPrint: Boolean(parsed.compactPrint),
      checkedChecklistIds: Array.isArray(parsed.checkedChecklistIds)
        ? parsed.checkedChecklistIds.filter((id) => typeof id === 'string')
        : [],
      verificationNotes: Array.isArray(parsed.verificationNotes)
        ? parsed.verificationNotes.filter((n) => n && typeof n === 'object' && typeof n.text === 'string')
        : [],
    };
  } catch {
    return createDefaultWorkspaceState();
  }
}

export function saveWorkspaceState(state) {
  return writeRaw(STORAGE_KEYS.workspaceState, JSON.stringify(state));
}

function pinUnverifiedReport(item) {
  return {
    ...item,
    provenanceType: 'community_unverified',
    reviewState: 'unverified_community_report',
    isOfficialFact: false,
    verifiedOfficial: false,
  };
}

export function loadCommunityReports() {
  const raw = readRaw(STORAGE_KEYS.communityUnverified);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item === 'object' && typeof item.id === 'string')
      .map(pinUnverifiedReport);
  } catch {
    return [];
  }
}

export function saveCommunityReports(reports) {
  const safeList = Array.isArray(reports) ? reports.map(pinUnverifiedReport) : [];
  return writeRaw(STORAGE_KEYS.communityUnverified, JSON.stringify(safeList));
}

export function loadCorrectionDrafts() {
  const raw = readRaw(STORAGE_KEYS.correctionDrafts);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) => item && typeof item === 'object' && typeof item.id === 'string',
    );
  } catch {
    return [];
  }
}

export function saveCorrectionDrafts(drafts) {
  const safeList = Array.isArray(drafts)
    ? drafts.map((d) => ({
        ...d,
        status: 'local_draft_pending_review',
        isOfficialFact: false,
      }))
    : [];
  return writeRaw(STORAGE_KEYS.correctionDrafts, JSON.stringify(safeList));
}

export function clearAllHubStorage() {
  removeRaw(STORAGE_KEYS.workspaceState);
  removeRaw(STORAGE_KEYS.communityUnverified);
  removeRaw(STORAGE_KEYS.correctionDrafts);
}
