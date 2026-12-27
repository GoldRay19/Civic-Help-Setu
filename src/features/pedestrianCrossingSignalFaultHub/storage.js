/**
 * Privacy-safe local storage helpers for draft recovery, saved resident drafts,
 * reviewer notes, and audit history (#6110).
 *
 * Automatically redacts sensitive text before writing and falls back gracefully
 * during SSR, private browsing, or storage quota errors.
 */

import { redactSensitiveText } from './privacy.js';

const DRAFT_KEY = 'chs_pcsf_draft_v1';
const SAVED_DRAFTS_KEY = 'chs_pcsf_saved_drafts_v1';
const REVIEW_NOTES_KEY = 'chs_pcsf_review_notes_v1';
const AUDIT_LOG_KEY = 'chs_pcsf_audit_log_v1';

function resolveStorage(customStorage) {
  if (customStorage && typeof customStorage.getItem === 'function') return customStorage;
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch {
    return null;
  }
  return null;
}

function safeReadJson(key, fallback, customStorage) {
  const store = resolveStorage(customStorage);
  if (!store) return fallback;
  try {
    const raw = store.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function safeWriteJson(key, value, customStorage) {
  const store = resolveStorage(customStorage);
  if (!store) return false;
  try {
    store.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function sanitizeDraftForStorage(draft) {
  if (!draft || typeof draft !== 'object') return null;
  return {
    id: typeof draft.id === 'string' ? draft.id : 'DRAFT-LOCAL',
    crossingName: redactSensitiveText(String(draft.crossingName || ''), 200).text,
    landmark: redactSensitiveText(String(draft.landmark || ''), 200).text,
    jurisdictionLevel: String(draft.jurisdictionLevel || 'municipal'),
    faultType: String(draft.faultType || 'signal_dark'),
    observedDate: String(draft.observedDate || ''),
    direction: redactSensitiveText(String(draft.direction || ''), 120).text,
    poleId: redactSensitiveText(String(draft.poleId || ''), 80).text,
    accessibilityImpact: redactSensitiveText(String(draft.accessibilityImpact || ''), 300).text,
    notes: redactSensitiveText(String(draft.notes || ''), 600).text,
    checkedEvidenceIds: Array.isArray(draft.checkedEvidenceIds)
      ? draft.checkedEvidenceIds.filter((id) => typeof id === 'string')
      : [],
    currentStep: Number.isInteger(draft.currentStep) ? draft.currentStep : 0,
    updatedAt: draft.updatedAt || new Date().toISOString(),
    recordType: 'user_entered',
  };
}

export function loadDraft(customStorage) {
  return safeReadJson(DRAFT_KEY, null, customStorage);
}

export function saveDraft(draft, customStorage) {
  const clean = sanitizeDraftForStorage(draft);
  if (!clean) return false;
  return safeWriteJson(DRAFT_KEY, clean, customStorage);
}

export function clearDraft(customStorage) {
  const store = resolveStorage(customStorage);
  if (!store) return false;
  try {
    if (typeof store.removeItem === 'function') {
      store.removeItem(DRAFT_KEY);
    } else {
      store.setItem(DRAFT_KEY, '');
    }
    return true;
  } catch {
    return false;
  }
}

export function loadSavedDrafts(customStorage) {
  const data = safeReadJson(SAVED_DRAFTS_KEY, [], customStorage);
  return Array.isArray(data) ? data : [];
}

export function saveSavedDrafts(drafts, customStorage) {
  const clean = (Array.isArray(drafts) ? drafts : [])
    .map(sanitizeDraftForStorage)
    .filter(Boolean)
    .slice(0, 25);
  return safeWriteJson(SAVED_DRAFTS_KEY, clean, customStorage);
}

export function loadReviewerNotes(customStorage) {
  const data = safeReadJson(REVIEW_NOTES_KEY, [], customStorage);
  return Array.isArray(data) ? data : [];
}

export function saveReviewerNotes(notes, customStorage) {
  const safeNotes = (Array.isArray(notes) ? notes : []).map((n) => ({
    ...n,
    text: redactSensitiveText(String(n?.text || ''), 500).text,
    sourceClassification: 'user_entered',
  }));
  return safeWriteJson(REVIEW_NOTES_KEY, safeNotes, customStorage);
}

export function loadAuditLog(fallback, customStorage) {
  const data = safeReadJson(AUDIT_LOG_KEY, null, customStorage);
  return Array.isArray(data) ? data : fallback;
}

export function saveAuditLog(entries, customStorage) {
  return safeWriteJson(AUDIT_LOG_KEY, Array.isArray(entries) ? entries.slice(0, 100) : [], customStorage);
}
