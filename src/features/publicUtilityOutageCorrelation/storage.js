/**
 * @file storage.js
 * @description Consent-gated, validated localStorage persistence for the
 * Public Utility Outage Correlation & Multi-Department Incident Dashboard (#6963).
 *
 * Defaults to OFF (no persistence until the resident opts in). Only stores
 * non-sensitive workflow preferences, checklist booleans, and redacted drafts.
 */

import { cleanText, detectSensitiveData, redactSensitiveText } from './privacy.js';

export const STORAGE_KEY = 'chs_utility_outage_correlation_v1';
export const STORAGE_SCHEMA_VERSION = 1;

function getSafeStorage(explicitStorage) {
  if (explicitStorage !== undefined) return explicitStorage;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage || null;
  } catch {
    return null;
  }
}

export function createDefaultPersistedState() {
  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    consentToSave: false,
    stateId: 'IN-DL',
    selectedUtilities: ['electricity', 'water'],
    isEmergency: false,
    checkedDocs: {},
    draft: {
      corridor: '',
      observedSince: '',
      notes: '',
    },
    localCorrections: [],
    savedAt: null,
  };
}

function sanitizeChecklistMap(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out = {};
  for (const [key, flag] of Object.entries(value)) {
    const safeKey = cleanText(key, { max: 60, multiline: false });
    if (safeKey && typeof flag === 'boolean') {
      out[safeKey] = flag;
    }
  }
  return out;
}

function sanitizeDraft(rawDraft) {
  if (!rawDraft || typeof rawDraft !== 'object') {
    return { corridor: '', observedSince: '', notes: '' };
  }
  return {
    corridor: redactSensitiveText(rawDraft.corridor || '').slice(0, 140),
    observedSince: cleanText(rawDraft.observedSince || '', { max: 40, multiline: false }),
    notes: redactSensitiveText(rawDraft.notes || '').slice(0, 500),
  };
}

function sanitizeCorrections(rawList) {
  if (!Array.isArray(rawList)) return [];
  return rawList
    .slice(0, 20)
    .filter((item) => item && typeof item === 'object')
    .map((item) => ({
      id: cleanText(item.id || '', { max: 64, multiline: false }),
      sourceId: cleanText(item.sourceId || '', { max: 80, multiline: false }),
      issueType: cleanText(item.issueType || '', { max: 40, multiline: false }),
      suggestedUrl: cleanText(item.suggestedUrl || '', { max: 300, multiline: false }),
      details: redactSensitiveText(item.details || '').slice(0, 600),
      createdAt: cleanText(item.createdAt || '', { max: 40, multiline: false }),
      status: 'local_draft_only',
    }))
    .filter((item) => item.id && item.sourceId && !detectSensitiveData(item.details).hasPII);
}

/**
 * Reads persisted state safely. Corrupt JSON, mismatched schema versions, or
 * disabled storage return defaults cleanly without throwing.
 */
export function loadWorkspaceState(explicitStorage) {
  const storage = getSafeStorage(explicitStorage);
  const defaults = createDefaultPersistedState();
  if (!storage) return defaults;

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== STORAGE_SCHEMA_VERSION) {
      return defaults;
    }
    if (parsed.consentToSave !== true) {
      return defaults;
    }

    return {
      schemaVersion: STORAGE_SCHEMA_VERSION,
      consentToSave: true,
      stateId: cleanText(parsed.stateId || 'IN-DL', { max: 32, multiline: false }),
      selectedUtilities: Array.isArray(parsed.selectedUtilities)
        ? parsed.selectedUtilities.map((u) => cleanText(u, { max: 40, multiline: false })).filter(Boolean).slice(0, 6)
        : ['electricity', 'water'],
      isEmergency: Boolean(parsed.isEmergency),
      checkedDocs: sanitizeChecklistMap(parsed.checkedDocs),
      draft: sanitizeDraft(parsed.draft),
      localCorrections: sanitizeCorrections(parsed.localCorrections),
      savedAt: cleanText(parsed.savedAt || '', { max: 40, multiline: false }) || null,
    };
  } catch {
    return defaults;
  }
}

/**
 * Persists state ONLY when consentToSave === true. If false, removes any
 * previously stored copy so revoking consent wipes local data immediately.
 */
export function saveWorkspaceState(state, explicitStorage) {
  const storage = getSafeStorage(explicitStorage);
  if (!storage) return { saved: false, reason: 'storage_unavailable' };

  if (!state || state.consentToSave !== true) {
    clearWorkspaceState(storage);
    return { saved: false, reason: 'consent_not_granted' };
  }

  try {
    const payload = {
      schemaVersion: STORAGE_SCHEMA_VERSION,
      consentToSave: true,
      stateId: cleanText(state.stateId || 'IN-DL', { max: 32, multiline: false }),
      selectedUtilities: Array.isArray(state.selectedUtilities)
        ? state.selectedUtilities.map((u) => cleanText(u, { max: 40, multiline: false })).filter(Boolean).slice(0, 6)
        : [],
      isEmergency: Boolean(state.isEmergency),
      checkedDocs: sanitizeChecklistMap(state.checkedDocs),
      draft: sanitizeDraft(state.draft),
      localCorrections: sanitizeCorrections(state.localCorrections),
      savedAt: new Date().toISOString(),
    };
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { saved: true, savedAt: payload.savedAt };
  } catch {
    return { saved: false, reason: 'storage_write_failed' };
  }
}

/**
 * Immediately wipes all locally stored data for this workflow.
 */
export function clearWorkspaceState(explicitStorage) {
  const storage = getSafeStorage(explicitStorage);
  if (!storage) return false;
  try {
    storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
