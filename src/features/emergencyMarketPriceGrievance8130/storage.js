/**
 * @file storage.js
 * @description Consent-gated browser persistence for Issue #8130.
 *
 * PRIVACY CONTRACT:
 * - Memory-only by default (`consentToStoreLocally: false`).
 * - When the user explicitly opts in, ONLY allowlisted non-sensitive preferences
 *   (`schemaVersion`, `consentToStoreLocally`, `selectedState`, `checkedChecklistIds`)
 *   are stored under `chs_emergency_market_price_grievance_8130_v1`.
 * - Resident-reported price observations, free-text notes, locality details, and
 *   grievance drafts are NEVER persisted to localStorage.
 * - Corrupt JSON, schema mismatch, blocked storage, and QuotaExceededError degrade
 *   gracefully to memory-only mode with an explicit status message.
 */

import {
  DEFAULT_LOCAL_PREFERENCES,
  SCHEMA_VERSION,
  STORAGE_KEY,
  normalizeStateCode,
} from './schema.js';
import { EVIDENCE_CHECKLIST_ITEMS } from './sources.js';

const VALID_CHECKLIST_IDS = new Set(EVIDENCE_CHECKLIST_ITEMS.map((item) => item.id));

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

function sanitizePreferences(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (raw.schemaVersion !== SCHEMA_VERSION) return null;
  if (raw.consentToStoreLocally !== true) return null;

  const checked = Array.isArray(raw.checkedChecklistIds)
    ? Array.from(
        new Set(
          raw.checkedChecklistIds.filter(
            (id) => typeof id === 'string' && VALID_CHECKLIST_IDS.has(id)
          )
        )
      )
    : [];

  return {
    schemaVersion: SCHEMA_VERSION,
    consentToStoreLocally: true,
    selectedState: normalizeStateCode(raw.selectedState),
    checkedChecklistIds: checked,
  };
}

export function loadLocalPreferences() {
  const storage = getStorage();
  if (!storage) {
    return {
      preferences: { ...DEFAULT_LOCAL_PREFERENCES, checkedChecklistIds: [] },
      status: 'memory_only',
      notice: '',
    };
  }

  let rawText;
  try {
    rawText = storage.getItem(STORAGE_KEY);
  } catch {
    return {
      preferences: { ...DEFAULT_LOCAL_PREFERENCES, checkedChecklistIds: [] },
      status: 'storage_unavailable',
      notice: 'Browser storage is unavailable. Continuing in memory-only mode.',
    };
  }

  if (!rawText) {
    return {
      preferences: { ...DEFAULT_LOCAL_PREFERENCES, checkedChecklistIds: [] },
      status: 'memory_only',
      notice: '',
    };
  }

  try {
    const parsed = JSON.parse(rawText);
    const clean = sanitizePreferences(parsed);
    if (!clean) {
      storage.removeItem(STORAGE_KEY);
      return {
        preferences: { ...DEFAULT_LOCAL_PREFERENCES, checkedChecklistIds: [] },
        status: 'recovered',
        notice: 'Saved local preferences had an incompatible format and were reset to memory-only mode.',
      };
    }
    return {
      preferences: clean,
      status: 'loaded',
      notice: '',
    };
  } catch {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore cleanup failure in restricted browser contexts.
    }
    return {
      preferences: { ...DEFAULT_LOCAL_PREFERENCES, checkedChecklistIds: [] },
      status: 'recovered',
      notice: 'Saved local preferences were corrupted and cleared. Continuing in memory-only mode.',
    };
  }
}

export function saveLocalPreferences(input) {
  const storage = getStorage();
  const consent = input?.consentToStoreLocally === true;

  if (!consent) {
    clearLocalPreferences();
    return { saved: false, status: 'memory_only', notice: '' };
  }

  if (!storage) {
    return {
      saved: false,
      status: 'storage_unavailable',
      notice: 'Browser storage is unavailable. Changes stay in memory only for this tab.',
    };
  }

  const payload = sanitizePreferences({
    schemaVersion: SCHEMA_VERSION,
    consentToStoreLocally: true,
    selectedState: input.selectedState,
    checkedChecklistIds: input.checkedChecklistIds,
  });

  if (!payload) {
    return { saved: false, status: 'invalid', notice: 'Could not save preferences.' };
  }

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { saved: true, status: 'saved', notice: '' };
  } catch {
    return {
      saved: false,
      status: 'quota_or_blocked',
      notice: 'Browser storage blocked or full. Continuing in memory-only mode.',
    };
  }
}

export function clearLocalPreferences() {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
