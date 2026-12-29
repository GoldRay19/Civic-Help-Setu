/**
 * Versioned local browser storage with strict schema validation,
 * prototype-pollution stripping, corrupt-payload recovery, and memory fallback.
 */

import {
  INITIAL_COMMUNITY_REPORTS,
  INITIAL_DEMO_CASES,
} from './catalog.js';
import { safeJsonParse } from './privacy.js';
import {
  SCHEMA_VERSION,
  STORAGE_KEY,
  validateCaseRecord,
  validateCommunityReport,
  validateJurisdictionOverride,
} from './schema.js';

let memoryFallback = null;

export function createInitialState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    cases: INITIAL_DEMO_CASES.map((c) => ({
      ...c,
      checkedDocs: [...c.checkedDocs],
      ambiguityHold: c.ambiguityHold ? { ...c.ambiguityHold } : null,
      versionHistory: c.versionHistory.map((v) => ({
        ...v,
        snapshot: {
          ...v.snapshot,
          checkedDocs: [...(v.snapshot.checkedDocs || [])],
          ambiguityHold: v.snapshot.ambiguityHold ? { ...v.snapshot.ambiguityHold } : null,
        },
      })),
    })),
    communityReports: INITIAL_COMMUNITY_REPORTS.map((r) => ({ ...r })),
    overrides: {},
  };
}

function getLocalStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function sanitizeLoadedPayload(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createInitialState();
  }
  const cases = Array.isArray(raw.cases)
    ? raw.cases.filter((c) => validateCaseRecord(c).valid)
    : [];
  const communityReports = Array.isArray(raw.communityReports)
    ? raw.communityReports.filter((r) => validateCommunityReport(r).valid)
    : [];
  const overrides = {};
  if (raw.overrides && typeof raw.overrides === 'object' && !Array.isArray(raw.overrides)) {
    for (const [key, value] of Object.entries(raw.overrides)) {
      if (validateJurisdictionOverride({ ...value, jurisdictionId: key }).valid) {
        overrides[key] = { ...value, jurisdictionId: key };
      }
    }
  }

  if (cases.length === 0) {
    return {
      ...createInitialState(),
      communityReports: communityReports.length > 0 ? communityReports : createInitialState().communityReports,
      overrides,
    };
  }

  return {
    schemaVersion: SCHEMA_VERSION,
    cases,
    communityReports,
    overrides,
  };
}

export function loadPathwayState() {
  const ls = getLocalStorage();
  if (!ls) {
    return {
      state: memoryFallback || createInitialState(),
      mode: 'memory',
      recoveredFromCorrupt: false,
    };
  }
  try {
    const raw = ls.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialState();
      return { state: initial, mode: 'localStorage', recoveredFromCorrupt: false };
    }
    const parsed = safeJsonParse(raw);
    if (!parsed.ok) {
      const initial = createInitialState();
      return { state: initial, mode: 'localStorage', recoveredFromCorrupt: true };
    }
    const sanitized = sanitizeLoadedPayload(parsed.value);
    return { state: sanitized, mode: 'localStorage', recoveredFromCorrupt: false };
  } catch {
    return {
      state: memoryFallback || createInitialState(),
      mode: 'memory',
      recoveredFromCorrupt: true,
    };
  }
}

export function savePathwayState(nextState) {
  const payload = {
    schemaVersion: SCHEMA_VERSION,
    cases: nextState.cases || [],
    communityReports: nextState.communityReports || [],
    overrides: nextState.overrides || {},
  };
  const ls = getLocalStorage();
  if (!ls) {
    memoryFallback = payload;
    return { state: payload, mode: 'memory' };
  }
  try {
    ls.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { state: payload, mode: 'localStorage' };
  } catch {
    memoryFallback = payload;
    return { state: payload, mode: 'memory' };
  }
}

export function resetPathwayState() {
  const initial = createInitialState();
  const ls = getLocalStorage();
  if (ls) {
    try {
      ls.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors in restricted environments
    }
  }
  memoryFallback = initial;
  return { state: initial, mode: ls ? 'localStorage' : 'memory' };
}
