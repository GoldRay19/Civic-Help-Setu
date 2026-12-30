/**
 * Consent-gated local draft persistence for interrupted-session recovery (#5799).
 *
 * Privacy-by-design defaults:
 *   - Session-only by default: zero bytes written to localStorage unless the user
 *     explicitly opts in (consentGiven === true && privacyMode === 'local_opt_in').
 *   - Forbidden sensitive keys and PII-like patterns are stripped/redacted.
 *   - Corrupt storage payloads recover safely without crashing the UI.
 */

import { TRACKER_META } from './catalog.js';
import { sanitizeExportPayload, stripForbiddenKeys } from './privacy.js';

export const STORAGE_KEY = 'chs_pub_univ_disability_tracker_draft_v1';

let memoryFallback = null;

function resolveStorage(override) {
  if (override !== undefined) return override;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function createInitialDraft() {
  return {
    schemaVersion: TRACKER_META.schemaVersion,
    consentGiven: false,
    privacyMode: 'session_only',
    step: 0,
    stateFilter: 'all',
    districtFilter: 'all',
    municipalityFilter: 'all',
    authorityId: 'all',
    selectedRecordId: '',
    neededAccommodations: [],
    examCycleNote: '',
    checkedChecklistIds: {},
    escalationNeeded: false,
    updatedAt: null,
  };
}

export function loadSavedDraft(storageOverride) {
  const store = resolveStorage(storageOverride);
  try {
    const raw = store ? store.getItem(STORAGE_KEY) : memoryFallback;
    if (!raw) {
      return { ok: true, recovered: false, draft: createInitialDraft() };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== TRACKER_META.schemaVersion || !parsed.consentGiven) {
      return { ok: true, recovered: false, draft: createInitialDraft() };
    }
    const clean = sanitizeExportPayload(stripForbiddenKeys(parsed));
    const draft = {
      ...createInitialDraft(),
      ...clean,
      schemaVersion: TRACKER_META.schemaVersion,
      consentGiven: true,
      privacyMode: 'local_opt_in',
      step: Number.isInteger(clean.step) ? Math.min(4, Math.max(0, clean.step)) : 0,
      neededAccommodations: Array.isArray(clean.neededAccommodations)
        ? clean.neededAccommodations.slice(0, 12)
        : [],
      checkedChecklistIds:
        clean.checkedChecklistIds && typeof clean.checkedChecklistIds === 'object'
          ? clean.checkedChecklistIds
          : {},
    };
    return { ok: true, recovered: true, draft };
  } catch {
    return {
      ok: false,
      recovered: false,
      error: 'A previous local draft could not be read and was safely ignored.',
      draft: createInitialDraft(),
    };
  }
}

export function saveDraftWithConsent(draft, storageOverride) {
  if (!draft?.consentGiven || draft?.privacyMode !== 'local_opt_in') {
    return {
      ok: false,
      saved: false,
      reason: 'consent_required',
      message: 'Session-only mode is active. Opt in to local browser storage before saving your draft.',
    };
  }

  const sanitized = sanitizeExportPayload(
    stripForbiddenKeys({
      schemaVersion: TRACKER_META.schemaVersion,
      consentGiven: true,
      privacyMode: 'local_opt_in',
      step: Number.isInteger(draft.step) ? Math.min(4, Math.max(0, draft.step)) : 0,
      stateFilter: String(draft.stateFilter || 'all'),
      districtFilter: String(draft.districtFilter || 'all'),
      municipalityFilter: String(draft.municipalityFilter || 'all'),
      authorityId: String(draft.authorityId || 'all'),
      selectedRecordId: String(draft.selectedRecordId || ''),
      neededAccommodations: Array.isArray(draft.neededAccommodations)
        ? draft.neededAccommodations.slice(0, 12)
        : [],
      examCycleNote: String(draft.examCycleNote || '').slice(0, 400),
      checkedChecklistIds:
        draft.checkedChecklistIds && typeof draft.checkedChecklistIds === 'object'
          ? draft.checkedChecklistIds
          : {},
      escalationNeeded: Boolean(draft.escalationNeeded),
      updatedAt: new Date().toISOString(),
    }),
  );

  const payload = JSON.stringify(sanitized);
  const store = resolveStorage(storageOverride);
  try {
    if (store) {
      store.setItem(STORAGE_KEY, payload);
      return {
        ok: true,
        saved: true,
        storageType: 'localStorage',
        updatedAt: sanitized.updatedAt,
        message: 'Non-sensitive draft saved locally in this browser only. Nothing is sent to any server.',
      };
    }
  } catch {
    // Fall back to in-memory copy when storage quota or privacy blocks localStorage
  }

  memoryFallback = payload;
  return {
    ok: true,
    saved: true,
    storageType: 'memory_fallback',
    updatedAt: sanitized.updatedAt,
    message: 'Browser storage is unavailable; your draft stays in memory for this session only.',
  };
}

export function purgeSavedDraft(storageOverride) {
  memoryFallback = null;
  const store = resolveStorage(storageOverride);
  try {
    if (store) store.removeItem(STORAGE_KEY);
    return { ok: true, message: 'All local draft data has been cleared from this device.' };
  } catch {
    return { ok: true, message: 'In-memory draft cleared (browser storage unavailable).' };
  }
}
