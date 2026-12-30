/**
 * Offline-first local storage for help desk correction drafts (#8045).
 *
 * Applies mandatory privacy redaction before saving and falls back to
 * in-memory storage when `localStorage` is unavailable.
 */

import { maskReferenceId, redactUserText, safeOfficialUrl } from './privacy.js';

export const STORAGE_KEY = 'chs_emergency_interpretation_correction_drafts_v1';
const MAX_DRAFTS = 20;

let memoryStore = [];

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

function sanitizeStoredDraft(draft = {}) {
  return {
    id: String(draft.id || `draft-${Date.now()}`).slice(0, 60),
    createdAt: String(draft.createdAt || new Date().toISOString()).slice(0, 40),
    deskId: redactUserText(draft.deskId || '', { max: 80, multiline: false }),
    deskName: redactUserText(draft.deskName || '', { max: 160, multiline: false }),
    submitterRole: redactUserText(draft.submitterRole || '', { max: 60, multiline: false }),
    section: redactUserText(draft.section || '', { max: 60, multiline: false }),
    languageCode: redactUserText(draft.languageCode || '', { max: 30, multiline: false }),
    observedDate: String(draft.observedDate || '').slice(0, 10),
    referenceIdMasked: draft.referenceIdMasked || maskReferenceId(draft.referenceId || ''),
    currentIssue: redactUserText(draft.currentIssue || '', { max: 1200, multiline: true }),
    proposedCorrection: redactUserText(draft.proposedCorrection || '', { max: 1200, multiline: true }),
    evidenceUrl: safeOfficialUrl(draft.evidenceUrl || ''),
    checksum: String(draft.checksum || '').slice(0, 16),
    submissionState: 'NOT_SUBMITTED_LOCAL_ONLY',
  };
}

export function loadCorrectionDrafts() {
  const store = getStorage();
  if (!store) return [...memoryStore];
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(sanitizeStoredDraft).slice(0, MAX_DRAFTS);
  } catch {
    return [];
  }
}

export function saveCorrectionDraft(packet) {
  const sanitized = sanitizeStoredDraft(packet);
  const existing = loadCorrectionDrafts().filter((d) => d.id !== sanitized.id);
  const next = [sanitized, ...existing].slice(0, MAX_DRAFTS);

  const store = getStorage();
  if (!store) {
    memoryStore = next;
    return { saved: true, persistedToDisk: false, drafts: next };
  }
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(next));
    return { saved: true, persistedToDisk: true, drafts: next };
  } catch {
    memoryStore = next;
    return { saved: true, persistedToDisk: false, drafts: next };
  }
}

export function deleteCorrectionDraft(id) {
  const next = loadCorrectionDrafts().filter((d) => d.id !== id);
  const store = getStorage();
  if (!store) {
    memoryStore = next;
    return next;
  }
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    memoryStore = next;
  }
  return next;
}

export function clearCorrectionDrafts() {
  memoryStore = [];
  const store = getStorage();
  if (!store) return;
  try {
    store.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in restricted browser contexts.
  }
}
