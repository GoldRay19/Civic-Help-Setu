/**
 * @file storage.js
 * @description Local-only, privacy-safe persistence for the Coastal Fisher
 * Registration and Welfare Scheme Navigator (#7321).
 *
 * Guarantees:
 * - Zero network requests or server uploads.
 * - Raw personal IDs, fisher/NFDP IDs, vessel numbers, bank info, and raw
 *   reference codes are never persisted.
 * - Corrupt JSON or unavailable/full localStorage falls back gracefully in memory.
 */

import { maskReferenceCode, redactSensitiveText } from './privacy.js';
import { sanitizePlainText } from '../../utils/safeContent.js';

export const STORAGE_KEY = 'chs_coastal_fisher_registration_welfare_v1';
export const MAX_SAVED_ITEMS = 25;

let memoryState = createEmptyState();

function createEmptyState() {
  return {
    checkedDocIds: [],
    caseLogs: [],
    correctionDrafts: [],
  };
}

function getSafeStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probe = '__chs_cfn_probe__';
      window.localStorage.setItem(probe, '1');
      window.localStorage.removeItem(probe);
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function sanitizeCaseLog(entry) {
  if (!entry || typeof entry !== 'object') return null;
  const id = sanitizePlainText(entry.id || '', { max: 80, multiline: false });
  const stateId = sanitizePlainText(entry.stateId || '', { max: 60, multiline: false });
  const trackId = sanitizePlainText(entry.trackId || '', { max: 60, multiline: false });
  const vesselClass = sanitizePlainText(entry.vesselClass || '', { max: 60, multiline: false });
  const checkedDate = sanitizePlainText(entry.checkedDate || '', { max: 20, multiline: false });
  if (!id || !stateId || !trackId || !checkedDate) return null;

  const { text: redactedNote } = redactSensitiveText(entry.redactedNote || '', { max: 600 });
  const maskedReference = sanitizePlainText(entry.maskedReference || '', {
    max: 32,
    multiline: false,
  });

  return {
    id,
    stateId,
    district: sanitizePlainText(entry.district || '', { max: 80, multiline: false }),
    trackId,
    vesselClass,
    checkedDate,
    maskedReference,
    redactedNote,
    savedAt: sanitizePlainText(entry.savedAt || '', { max: 40, multiline: false }),
  };
}

function sanitizeCorrectionDraft(entry) {
  if (!entry || typeof entry !== 'object') return null;
  const id = sanitizePlainText(entry.id || '', { max: 80, multiline: false });
  const sourceId = sanitizePlainText(entry.sourceId || '', { max: 80, multiline: false });
  const issueType = sanitizePlainText(entry.issueType || '', { max: 60, multiline: false });
  if (!id || !sourceId || !issueType) return null;

  const { text: description } = redactSensitiveText(entry.description || '', { max: 600 });
  return {
    id,
    sourceId,
    issueType,
    description,
    evidenceUrl: sanitizePlainText(entry.evidenceUrl || '', { max: 300, multiline: false }),
    createdAt: sanitizePlainText(entry.createdAt || '', { max: 40, multiline: false }),
  };
}

function writeState(nextState) {
  memoryState = nextState;
  const store = getSafeStorage();
  if (store) {
    try {
      store.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch {
      // Keep in-memory state when quota/privacy blocks writes
    }
  }
  return nextState;
}

export function loadNavigatorState() {
  const store = getSafeStorage();
  if (!store) return { ...memoryState };
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return createEmptyState();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return createEmptyState();
    const state = {
      checkedDocIds: Array.isArray(parsed.checkedDocIds)
        ? parsed.checkedDocIds
            .map((id) => sanitizePlainText(id, { max: 80, multiline: false }))
            .filter(Boolean)
            .slice(0, 60)
        : [],
      caseLogs: Array.isArray(parsed.caseLogs)
        ? parsed.caseLogs.map(sanitizeCaseLog).filter(Boolean).slice(0, MAX_SAVED_ITEMS)
        : [],
      correctionDrafts: Array.isArray(parsed.correctionDrafts)
        ? parsed.correctionDrafts
            .map(sanitizeCorrectionDraft)
            .filter(Boolean)
            .slice(0, MAX_SAVED_ITEMS)
        : [],
    };
    memoryState = state;
    return state;
  } catch {
    return createEmptyState();
  }
}

export function saveCheckedDocIds(checkedDocIds) {
  const current = loadNavigatorState();
  const cleanIds = [...new Set(checkedDocIds)]
    .map((id) => sanitizePlainText(id, { max: 80, multiline: false }))
    .filter(Boolean)
    .slice(0, 60);
  return writeState({ ...current, checkedDocIds: cleanIds });
}

export function saveCaseLog(draft) {
  const { text: redactedNote, findings, wasRedacted } = redactSensitiveText(draft.note || '', {
    max: 600,
    multiline: true,
  });
  const mask = maskReferenceCode(draft.referenceCode || '');

  const record = sanitizeCaseLog({
    id: `cfn-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    stateId: draft.stateId,
    district: draft.district || '',
    trackId: draft.trackId,
    vesselClass: draft.vesselClass,
    checkedDate: draft.checkedDate,
    maskedReference: mask.masked,
    redactedNote,
    savedAt: new Date().toISOString(),
  });

  const current = loadNavigatorState();
  const next = writeState({
    ...current,
    caseLogs: [record, ...current.caseLogs].slice(0, MAX_SAVED_ITEMS),
  });

  return {
    record,
    caseLogs: next.caseLogs,
    findings,
    wasRedacted,
    maskedReference: mask.masked,
  };
}

export function removeCaseLog(id) {
  const current = loadNavigatorState();
  return writeState({
    ...current,
    caseLogs: current.caseLogs.filter((item) => item.id !== id),
  });
}

export function saveCorrectionDraft(draft) {
  const { text: description, findings, wasRedacted } = redactSensitiveText(
    draft.description || '',
    { max: 600, multiline: true }
  );
  const record = sanitizeCorrectionDraft({
    id: `cfnc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    sourceId: draft.sourceId,
    issueType: draft.issueType,
    description,
    evidenceUrl: draft.evidenceUrl || '',
    createdAt: new Date().toISOString(),
  });

  const current = loadNavigatorState();
  const next = writeState({
    ...current,
    correctionDrafts: [record, ...current.correctionDrafts].slice(0, MAX_SAVED_ITEMS),
  });

  return {
    record,
    correctionDrafts: next.correctionDrafts,
    findings,
    wasRedacted,
  };
}

export function clearAllNavigatorData() {
  const empty = createEmptyState();
  memoryState = empty;
  const store = getSafeStorage();
  if (store) {
    try {
      store.removeItem(STORAGE_KEY);
    } catch {
      // Ignore cleanup errors
    }
  }
  return empty;
}
