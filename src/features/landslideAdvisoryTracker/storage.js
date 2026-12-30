/**
 * @file storage.js
 * @description Memory-only by default browser storage helper for Issue #8032.
 * Explicit opt-in persists only allowlisted non-sensitive filters, low-bandwidth
 * preference, redacted resident flags, and local demo authority notices.
 * Gracefully recovers from corrupt JSON, schema mismatch, blocked storage, and
 * QuotaExceededError.
 */

import { CATALOG_VERSION, STORAGE_KEY } from './schema.js';
import { redactSensitiveText } from './privacy.js';

const DEFAULT_FILTERS = Object.freeze({
  query: '',
  state: 'all',
  district: 'all',
  recordType: 'all',
  status: 'all',
  freshness: 'all',
});

let memoryState = null;

function safeLocalStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probe = `${STORAGE_KEY}__probe`;
      window.localStorage.setItem(probe, '1');
      window.localStorage.removeItem(probe);
      return window.localStorage;
    }
  } catch {
    // Private browsing or disabled storage.
  }
  return null;
}

function sanitizeFilters(raw) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_FILTERS };
  return {
    query: redactSensitiveText(raw.query || '', { maxLength: 100 }).text,
    state: typeof raw.state === 'string' ? raw.state : 'all',
    district: typeof raw.district === 'string' ? raw.district : 'all',
    recordType: typeof raw.recordType === 'string' ? raw.recordType : 'all',
    status: typeof raw.status === 'string' ? raw.status : 'all',
    freshness: typeof raw.freshness === 'string' ? raw.freshness : 'all',
  };
}

function sanitizeResidentFlag(item) {
  if (!item || typeof item !== 'object') return null;
  if (item.dataKind !== 'resident_flag') return null;
  return {
    id: String(item.id || '').slice(0, 80),
    flagCategory: String(item.flagCategory || 'other_info_gap'),
    state: String(item.state || '').slice(0, 60),
    district: String(item.district || '').slice(0, 60),
    corridorOrTopic: redactSensitiveText(item.corridorOrTopic || '', { maxLength: 140 }).text,
    conflictingNoticeRef: redactSensitiveText(item.conflictingNoticeRef || '', { maxLength: 80 })
      .text,
    description: redactSensitiveText(item.description || '', { maxLength: 600 }).text,
    sourceReferenceUrl: typeof item.sourceReferenceUrl === 'string' ? item.sourceReferenceUrl : null,
    createdAt: typeof item.createdAt === 'string' ? item.createdAt : '',
    dataKind: 'resident_flag',
    verificationStatus: 'unverified_resident_flag',
    modifiesOfficialStatus: false,
    hadSensitiveDataRedacted: Boolean(item.hadSensitiveDataRedacted),
    redactedKinds: Array.isArray(item.redactedKinds) ? item.redactedKinds.slice(0, 10) : [],
  };
}

export function createEmptyStoredState() {
  return {
    consentToStoreLocally: false,
    lowBandwidthMode: false,
    filters: { ...DEFAULT_FILTERS },
    localFlags: [],
    localAuthorityNotices: [],
  };
}

export function loadTrackerState() {
  const storage = safeLocalStorage();
  if (!storage) {
    return {
      state: memoryState || createEmptyStoredState(),
      storageMode: 'memory',
      storageNotice: '',
    };
  }

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        state: createEmptyStoredState(),
        storageMode: 'localStorage',
        storageNotice: '',
      };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== CATALOG_VERSION) {
      return {
        state: createEmptyStoredState(),
        storageMode: 'localStorage',
        storageNotice: 'Saved browser snapshot belonged to an older schema and was reset safely.',
      };
    }
    return {
      state: {
        consentToStoreLocally: Boolean(parsed.consentToStoreLocally),
        lowBandwidthMode: Boolean(parsed.lowBandwidthMode),
        filters: sanitizeFilters(parsed.filters),
        localFlags: Array.isArray(parsed.localFlags)
          ? parsed.localFlags.map(sanitizeResidentFlag).filter(Boolean)
          : [],
        localAuthorityNotices: Array.isArray(parsed.localAuthorityNotices)
          ? parsed.localAuthorityNotices.filter((n) => n && n.dataKind === 'authority_local_draft')
          : [],
      },
      storageMode: 'localStorage',
      storageNotice: '',
    };
  } catch {
    return {
      state: createEmptyStoredState(),
      storageMode: 'localStorage',
      storageNotice: 'Corrupt browser data was ignored safely; started with a clean state.',
    };
  }
}

export function saveTrackerState(payload = {}) {
  const nextState = {
    version: CATALOG_VERSION,
    consentToStoreLocally: Boolean(payload.consentToStoreLocally),
    lowBandwidthMode: Boolean(payload.lowBandwidthMode),
    filters: sanitizeFilters(payload.filters),
    localFlags: Array.isArray(payload.localFlags)
      ? payload.localFlags.map(sanitizeResidentFlag).filter(Boolean)
      : [],
    localAuthorityNotices: Array.isArray(payload.localAuthorityNotices)
      ? payload.localAuthorityNotices.filter((n) => n && n.dataKind === 'authority_local_draft')
      : [],
  };

  memoryState = nextState;
  const storage = safeLocalStorage();

  if (!nextState.consentToStoreLocally) {
    if (storage) {
      try {
        storage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore removal errors.
      }
    }
    return {
      ok: true,
      storageMode: 'memory',
      storageNotice: '',
    };
  }

  if (!storage) {
    return {
      ok: true,
      storageMode: 'memory',
      storageNotice:
        'Browser storage is unavailable in this session. Data is kept in memory only.',
    };
  }

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    return {
      ok: true,
      storageMode: 'localStorage',
      storageNotice: 'Opt-in browser persistence active for non-sensitive filters and redacted notes.',
    };
  } catch {
    return {
      ok: false,
      storageMode: 'memory',
      storageNotice:
        'Browser storage quota was reached. Changes remain available in memory for this tab only.',
    };
  }
}

export function clearTrackerState() {
  memoryState = null;
  const storage = safeLocalStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore cleanup errors.
    }
  }
}
