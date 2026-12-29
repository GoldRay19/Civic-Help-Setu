/**
 * @file storage.js
 * @description Privacy-safe local persistence for Issue #7494.
 * Keeps official-document checklist state, unverified community reports,
 * and source correction drafts in separate keys/buckets with in-memory fallback.
 */

import { PROVENANCE_TYPES, SCHEMA_VERSION } from './schema.js';

export const STORAGE_KEYS = Object.freeze({
  CHECKLIST: 'chs:rpwsa:checklist:v1',
  COMMUNITY_UNVERIFIED: 'chs:rpwsa:community-unverified:v1',
  CORRECTION_DRAFTS: 'chs:rpwsa:correction-drafts:v1',
});

let memoryStore = {
  [STORAGE_KEYS.CHECKLIST]: null,
  [STORAGE_KEYS.COMMUNITY_UNVERIFIED]: null,
  [STORAGE_KEYS.CORRECTION_DRAFTS]: null,
};

function getSafeLocalStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const testKey = '__chs_rpwsa_probe__';
      window.localStorage.setItem(testKey, '1');
      window.localStorage.removeItem(testKey);
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function readJsonBucket(key, fallback) {
  const ls = getSafeLocalStorage();
  const raw = ls ? ls.getItem(key) : memoryStore[key];
  if (!raw) return { data: fallback, mode: ls ? 'localStorage' : 'memory', recovered: false };
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
      return { data: fallback, mode: ls ? 'localStorage' : 'memory', recovered: true };
    }
    return { data: parsed.payload, mode: ls ? 'localStorage' : 'memory', recovered: false };
  } catch {
    return { data: fallback, mode: ls ? 'localStorage' : 'memory', recovered: true };
  }
}

function writeJsonBucket(key, payload) {
  const wrapped = JSON.stringify({ schemaVersion: SCHEMA_VERSION, payload });
  const ls = getSafeLocalStorage();
  if (ls) {
    try {
      ls.setItem(key, wrapped);
      return 'localStorage';
    } catch {
      memoryStore[key] = wrapped;
      return 'memory';
    }
  }
  memoryStore[key] = wrapped;
  return 'memory';
}

export function createDefaultState() {
  return {
    checkedDocTypes: [],
    communityReports: [],
    correctionDrafts: [],
  };
}

function sanitizeCommunityList(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => item && typeof item === 'object' && typeof item.id === 'string')
    .slice(0, 100)
    .map((item) => ({
      ...item,
      // Always re-pin unverified markers on read so tampered storage cannot elevate status
      provenance: PROVENANCE_TYPES.COMMUNITY_UNVERIFIED,
      reviewState: 'unverified_community_report',
      isOfficialFact: false,
    }));
}

export function loadExplorerState() {
  const checklistRes = readJsonBucket(STORAGE_KEYS.CHECKLIST, []);
  const communityRes = readJsonBucket(STORAGE_KEYS.COMMUNITY_UNVERIFIED, []);
  const correctionRes = readJsonBucket(STORAGE_KEYS.CORRECTION_DRAFTS, []);

  return {
    state: {
      checkedDocTypes: Array.isArray(checklistRes.data)
        ? checklistRes.data.filter((id) => typeof id === 'string')
        : [],
      communityReports: sanitizeCommunityList(communityRes.data),
      correctionDrafts: Array.isArray(correctionRes.data)
        ? correctionRes.data.filter((d) => d && typeof d === 'object' && typeof d.id === 'string')
        : [],
    },
    mode: checklistRes.mode,
    recoveredFromCorruption:
      checklistRes.recovered || communityRes.recovered || correctionRes.recovered,
  };
}

export function saveChecklistState(checkedDocTypes) {
  const safe = Array.isArray(checkedDocTypes)
    ? Array.from(new Set(checkedDocTypes.filter((id) => typeof id === 'string')))
    : [];
  const mode = writeJsonBucket(STORAGE_KEYS.CHECKLIST, safe);
  return { checkedDocTypes: safe, mode };
}

export function saveCommunityReports(communityReports) {
  const safe = sanitizeCommunityList(communityReports);
  const mode = writeJsonBucket(STORAGE_KEYS.COMMUNITY_UNVERIFIED, safe);
  return { communityReports: safe, mode };
}

export function saveCorrectionDrafts(correctionDrafts) {
  const safe = Array.isArray(correctionDrafts) ? correctionDrafts.slice(0, 50) : [];
  const mode = writeJsonBucket(STORAGE_KEYS.CORRECTION_DRAFTS, safe);
  return { correctionDrafts: safe, mode };
}

export function clearAllExplorerData() {
  const ls = getSafeLocalStorage();
  for (const key of Object.values(STORAGE_KEYS)) {
    memoryStore[key] = null;
    if (ls) {
      try {
        ls.removeItem(key);
      } catch {
        // ignore storage removal errors
      }
    }
  }
  return { state: createDefaultState(), mode: ls ? 'localStorage' : 'memory' };
}
