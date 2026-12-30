/**
 * @file storage.js
 * @description Memory-only by default persistence helper for Issue #8025.
 * Writes to browser localStorage ONLY when the user explicitly opts in, and
 * falls back cleanly to in-memory state in SSR, private mode, or restricted storage.
 */

import {
  DEFAULT_FILTERS,
  DEFAULT_PERSISTED_STATE,
  MAX_LOCAL_REPORTS,
  STORAGE_KEY,
  normalizeReferenceDate,
} from './schema.js';
import { buildNormalizedReportDraft } from './hubEngine.js';

function getSafeLocalStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function sanitizeFilters(raw) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_FILTERS };
  return {
    category: typeof raw.category === 'string' ? raw.category : 'all',
    stateCode: typeof raw.stateCode === 'string' ? raw.stateCode : 'ALL',
    freshness: typeof raw.freshness === 'string' ? raw.freshness : 'all',
    query: typeof raw.query === 'string' ? raw.query.slice(0, 120) : '',
  };
}

function sanitizeReports(rawReports, referenceDate) {
  if (!Array.isArray(rawReports)) return [];
  return rawReports
    .slice(0, MAX_LOCAL_REPORTS)
    .filter((item) => item && typeof item === 'object')
    .map((item) =>
      buildNormalizedReportDraft(
        {
          buildingCategory: item.buildingCategory,
          ownershipType: item.ownershipType,
          hasOverlappingJurisdiction: item.hasOverlappingJurisdiction,
          stateCode: item.stateCode,
          precisionLevel: item.precisionLevel,
          districtOrCity: item.districtOrCity,
          coarseLocation:
            typeof item.localityInput === 'string'
              ? item.localityInput
              : item.coarseLocation,
          latitude: item.coarseCoords?.lat ?? '',
          longitude: item.coarseCoords?.lng ?? '',
          observedDate: item.observedDate,
          selectedChecklistIds: item.selectedChecklistIds,
          noVisibleDamageConfirmed: item.noVisibleDamageConfirmed,
          immediateHazardPresent: item.immediateHazardPresent,
          safeExteriorConfirmed: item.safeExteriorConfirmed,
          description: item.description,
          publicNoticeRef: item.publicNoticeRefMasked,
          distinctIncidentConfirmed: item.distinctIncidentConfirmed,
        },
        { referenceDate, id: typeof item.id === 'string' ? item.id : undefined }
      )
    );
}

export function loadHubState({ referenceDate } = {}) {
  const refDate = normalizeReferenceDate(referenceDate);
  const storage = getSafeLocalStorage();
  if (!storage) {
    return {
      state: { ...DEFAULT_PERSISTED_STATE, filters: { ...DEFAULT_FILTERS }, reports: [] },
      storageNotice: 'Session memory only (browser storage unavailable).',
    };
  }

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        state: { ...DEFAULT_PERSISTED_STATE, filters: { ...DEFAULT_FILTERS }, reports: [] },
        storageNotice: 'Session memory only — opt in under Sources & Privacy to keep drafts on this device.',
      };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.consentToStoreLocally !== true) {
      return {
        state: { ...DEFAULT_PERSISTED_STATE, filters: { ...DEFAULT_FILTERS }, reports: [] },
        storageNotice: 'Session memory only — local persistence is turned off.',
      };
    }
    return {
      state: {
        consentToStoreLocally: true,
        filters: sanitizeFilters(parsed.filters),
        reports: sanitizeReports(parsed.reports, refDate),
      },
      storageNotice: 'Saving sanitized drafts locally on this browser only (never transmitted).',
    };
  } catch {
    return {
      state: { ...DEFAULT_PERSISTED_STATE, filters: { ...DEFAULT_FILTERS }, reports: [] },
      storageNotice: 'Saved data could not be read; reset to session memory only.',
    };
  }
}

export function saveHubState({ consentToStoreLocally = false, filters = DEFAULT_FILTERS, reports = [] } = {}) {
  const storage = getSafeLocalStorage();
  if (!consentToStoreLocally) {
    if (storage) {
      try {
        storage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore restricted storage removal failures.
      }
    }
    return {
      saved: false,
      storageNotice: 'Session memory only — nothing is stored in browser storage.',
    };
  }

  if (!storage) {
    return {
      saved: false,
      storageNotice: 'Browser storage is unavailable; drafts stay in session memory only.',
    };
  }

  try {
    const payload = {
      consentToStoreLocally: true,
      filters: sanitizeFilters(filters),
      reports: reports.slice(0, MAX_LOCAL_REPORTS),
    };
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return {
      saved: true,
      storageNotice: 'Saved locally on this browser only (not transmitted to any server).',
    };
  } catch {
    return {
      saved: false,
      storageNotice: 'Browser storage quota exceeded or blocked; drafts remain in session memory only.',
    };
  }
}

export function clearHubState() {
  const storage = getSafeLocalStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors.
    }
  }
  return {
    state: { ...DEFAULT_PERSISTED_STATE, filters: { ...DEFAULT_FILTERS }, reports: [] },
    storageNotice: 'All local drafts and saved preferences cleared from this browser.',
  };
}
