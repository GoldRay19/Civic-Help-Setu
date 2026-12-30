/**
 * @file storage.js
 * @description Consent-gated, memory-only-by-default persistence for Issue #8122.
 * Zero writes occur to localStorage until the user explicitly opts in.
 * Recovers cleanly from corrupted JSON, schema mismatches, blocked storage,
 * and QuotaExceededError.
 */

import { TRACKER_META } from './sources.js';
import { getSafeOfficialHref, maskReferenceHint, redactTrackerText, stripDisallowedKeys } from './privacy.js';
import { isValidIsoDate, normalizeAssetRef } from './schema.js';

export const STORAGE_KEY = 'chs_emergency_lighting_tracker_8122_v1';
const MAX_SAVED_REPORTS = 40;
let memoryFallback = null;

function getSafeStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function createDefaultPersistedState() {
  return {
    schemaVersion: TRACKER_META.schemaVersion,
    consentToStoreLocally: false,
    userReports: [],
  };
}

function sanitizeStoredReport(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const { cleaned } = stripDisallowedKeys(raw);
  const id = typeof cleaned.id === 'string' ? cleaned.id.slice(0, 80) : '';
  if (!id) return null;
  return {
    id,
    dataKind: 'user_local_draft',
    jurisdictionId: typeof cleaned.jurisdictionId === 'string' ? cleaned.jurisdictionId.slice(0, 60) : 'national_baseline',
    facilityCategoryId: typeof cleaned.facilityCategoryId === 'string' ? cleaned.facilityCategoryId.slice(0, 60) : 'evacuation_corridor',
    faultTypeId: typeof cleaned.faultTypeId === 'string' ? cleaned.faultTypeId.slice(0, 60) : 'multi_pole_dark_stretch',
    ownershipId: typeof cleaned.ownershipId === 'string' ? cleaned.ownershipId.slice(0, 60) : 'municipal_ulb',
    coarseZone: redactTrackerText(cleaned.coarseZone || '', { max: 60, multiline: false }),
    landmark: redactTrackerText(cleaned.landmark || '', { max: 160, multiline: false }),
    assetRef: normalizeAssetRef(cleaned.assetRef || ''),
    observedDate: isValidIsoDate(cleaned.observedDate) ? cleaned.observedDate : '',
    officialStatusId: typeof cleaned.officialStatusId === 'string' ? cleaned.officialStatusId.slice(0, 60) : 'local_draft_only',
    lastStatusUpdateDate: isValidIsoDate(cleaned.lastStatusUpdateDate) ? cleaned.lastStatusUpdateDate : '',
    maskedRefHint: maskReferenceHint(cleaned.maskedRefHint || ''),
    statusNote: redactTrackerText(cleaned.statusNote || '', { max: 400, multiline: true }),
    officialUpdateUrl: getSafeOfficialHref(typeof cleaned.officialUpdateUrl === 'string' ? cleaned.officialUpdateUrl : ''),
  };
}

export function loadPersistedState() {
  const storage = getSafeStorage();
  let rawText = null;
  if (storage) {
    try {
      rawText = storage.getItem(STORAGE_KEY);
    } catch {
      return {
        state: createDefaultPersistedState(),
        storageMode: 'memory',
        notice: 'Browser storage is unavailable; running in memory-only mode.',
      };
    }
  } else if (memoryFallback) {
    rawText = memoryFallback;
  }

  if (!rawText) {
    return {
      state: createDefaultPersistedState(),
      storageMode: 'none',
      notice: '',
    };
  }

  try {
    const parsed = JSON.parse(rawText);
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      parsed.schemaVersion !== TRACKER_META.schemaVersion ||
      parsed.consentToStoreLocally !== true
    ) {
      clearPersistedState();
      return {
        state: createDefaultPersistedState(),
        storageMode: 'none',
        notice: 'Previous local data used an incompatible format and was cleared for safety.',
      };
    }

    const sanitizedReports = Array.isArray(parsed.userReports)
      ? parsed.userReports.slice(0, MAX_SAVED_REPORTS).map(sanitizeStoredReport).filter(Boolean)
      : [];

    return {
      state: {
        schemaVersion: TRACKER_META.schemaVersion,
        consentToStoreLocally: true,
        userReports: sanitizedReports,
      },
      storageMode: storage ? 'localStorage' : 'memory',
      notice: '',
    };
  } catch {
    clearPersistedState();
    return {
      state: createDefaultPersistedState(),
      storageMode: 'none',
      notice: 'Saved local data was corrupted and reset cleanly to memory-only mode.',
    };
  }
}

export function savePersistedState(state) {
  if (!state || state.consentToStoreLocally !== true) {
    clearPersistedState();
    return {
      saved: false,
      storageMode: 'none',
      notice: '',
    };
  }

  const sanitizedReports = Array.isArray(state.userReports)
    ? state.userReports.slice(0, MAX_SAVED_REPORTS).map(sanitizeStoredReport).filter(Boolean)
    : [];

  const payload = JSON.stringify({
    schemaVersion: TRACKER_META.schemaVersion,
    consentToStoreLocally: true,
    userReports: sanitizedReports,
  });

  const storage = getSafeStorage();
  if (!storage) {
    memoryFallback = payload;
    return {
      saved: true,
      storageMode: 'memory',
      notice: 'Browser storage is unavailable; saved for this tab session only.',
    };
  }

  try {
    storage.setItem(STORAGE_KEY, payload);
    memoryFallback = null;
    return {
      saved: true,
      storageMode: 'localStorage',
      notice: '',
    };
  } catch {
    memoryFallback = payload;
    return {
      saved: true,
      storageMode: 'memory',
      notice: 'Storage quota or privacy restriction prevented saving; kept in memory for this session only.',
    };
  }
}

export function clearPersistedState() {
  memoryFallback = null;
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore removal errors when storage is blocked.
    }
  }
}
