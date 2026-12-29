/**
 * Versioned local persistence (`chs.public_exam_certificate_planner.v1`) with
 * strict schema re-validation, prototype-pollution stripping, corrupt-payload
 * recovery, and SSR/private-mode in-memory fallback.
 */

import {
  SCHEMA_VERSION,
  validateCaseRecord,
  validateCommunityReport,
  validateJurisdictionConfigOverride,
} from './schema.js';
import { stripForbiddenKeys } from './privacy.js';
import {
  INITIAL_CASES,
  INITIAL_COMMUNITY_REPORTS,
  JURISDICTION_PROFILES,
} from './catalog.js';

export const STORAGE_KEY = 'chs.public_exam_certificate_planner.v1';

let memoryFallbackState = null;

function getSafeStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const testKey = `${STORAGE_KEY}.probe`;
    window.localStorage.setItem(testKey, '1');
    window.localStorage.removeItem(testKey);
    return window.localStorage;
  } catch {
    return null;
  }
}

export function createDefaultPlannerState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    cases: INITIAL_CASES.map((item) => ({
      ...item,
      sourceIds: [...item.sourceIds],
      completedChecklistIndices: [...item.completedChecklistIndices],
      ambiguities: item.ambiguities.map((a) => ({ ...a })),
      versionHistory: item.versionHistory.map((v) => ({ ...v })),
    })),
    communityReports: INITIAL_COMMUNITY_REPORTS.map((r) => ({ ...r })),
    configOverrides: {},
  };
}

function validateAndSanitizeState(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const cleaned = stripForbiddenKeys(raw);
  if (cleaned.schemaVersion !== SCHEMA_VERSION) return null;

  const validCases = Array.isArray(cleaned.cases)
    ? cleaned.cases.filter((item) => validateCaseRecord(item).valid)
    : [];
  const validCommunityReports = Array.isArray(cleaned.communityReports)
    ? cleaned.communityReports.filter((item) => validateCommunityReport(item).valid)
    : [];

  const validOverrides = {};
  if (cleaned.configOverrides && typeof cleaned.configOverrides === 'object') {
    const validIds = new Set(JURISDICTION_PROFILES.map((j) => j.id));
    for (const [id, patch] of Object.entries(cleaned.configOverrides)) {
      if (validIds.has(id) && validateJurisdictionConfigOverride(patch).valid) {
        validOverrides[id] = patch;
      }
    }
  }

  if (validCases.length === 0) return null;

  return {
    schemaVersion: SCHEMA_VERSION,
    cases: validCases,
    communityReports:
      validCommunityReports.length > 0
        ? validCommunityReports
        : INITIAL_COMMUNITY_REPORTS.map((r) => ({ ...r })),
    configOverrides: validOverrides,
  };
}

export function loadPlannerState() {
  const storage = getSafeStorage();
  if (!storage) {
    return {
      state: memoryFallbackState || createDefaultPlannerState(),
      storageMode: 'memory',
      recoveredFromCorrupt: false,
    };
  }
  try {
    const rawText = storage.getItem(STORAGE_KEY);
    if (!rawText) {
      return {
        state: createDefaultPlannerState(),
        storageMode: 'localStorage',
        recoveredFromCorrupt: false,
      };
    }
    const parsed = JSON.parse(rawText);
    const sanitized = validateAndSanitizeState(parsed);
    if (!sanitized) {
      storage.removeItem(STORAGE_KEY);
      return {
        state: createDefaultPlannerState(),
        storageMode: 'localStorage',
        recoveredFromCorrupt: true,
      };
    }
    return {
      state: sanitized,
      storageMode: 'localStorage',
      recoveredFromCorrupt: false,
    };
  } catch {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors in restricted contexts.
    }
    return {
      state: createDefaultPlannerState(),
      storageMode: 'localStorage',
      recoveredFromCorrupt: true,
    };
  }
}

export function savePlannerState(state) {
  const storage = getSafeStorage();
  if (!storage) {
    memoryFallbackState = state;
    return { ok: true, storageMode: 'memory' };
  }
  try {
    const serialized = JSON.stringify({
      schemaVersion: SCHEMA_VERSION,
      cases: state.cases,
      communityReports: state.communityReports,
      configOverrides: state.configOverrides || {},
    });
    storage.setItem(STORAGE_KEY, serialized);
    return { ok: true, storageMode: 'localStorage' };
  } catch {
    memoryFallbackState = state;
    return { ok: false, storageMode: 'memory' };
  }
}

export function clearPlannerState() {
  memoryFallbackState = null;
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore restricted context error.
    }
  }
}
