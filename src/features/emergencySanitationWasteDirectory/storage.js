/**
 * Offline-first local storage for emergency sanitation review-queue drafts (#8058).
 *
 * Applies mandatory privacy redaction before saving and falls back cleanly to
 * in-memory state when `localStorage` is unavailable (SSR, private mode, quota).
 */

import { maskReferenceId, redactUserText, safeOfficialUrl } from './privacy.js';
import { ALLOWED_REVIEW_STATUSES } from './schema.js';

export const STORAGE_KEY = 'chs_emergency_sanitation_review_queue_v1';
const MAX_ITEMS = 40;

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

function sanitizeIdentifier(value = '', fallback = '') {
  const clean = String(value || '')
    .replace(/[^A-Za-z0-9_-]/g, '')
    .slice(0, 80);
  return clean || fallback;
}

function sanitizeStoredItem(item = {}) {
  const safeStatus = ALLOWED_REVIEW_STATUSES.includes(item.status)
    ? item.status
    : 'pending_review';
  return {
    id: sanitizeIdentifier(item.id, `rev-local-${Date.now()}`),
    recordId: sanitizeIdentifier(item.recordId, ''),
    reason: redactUserText(item.reason || '', { max: 60, multiline: false }),
    status: safeStatus,
    reporterRole: redactUserText(item.reporterRole || '', { max: 60, multiline: false }),
    flaggedAt: String(item.flaggedAt || '').slice(0, 10),
    observedDate: String(item.observedDate || '').slice(0, 10),
    duplicateTargetId: sanitizeIdentifier(item.duplicateTargetId, ''),
    previousWindow: redactUserText(item.previousWindow || '', { max: 160, multiline: false }),
    proposedWindow: redactUserText(item.proposedWindow || '', { max: 160, multiline: false }),
    summary: redactUserText(item.summary || '', { max: 1200, multiline: true }),
    evidenceUrl: safeOfficialUrl(item.evidenceUrl || ''),
    referenceIdMasked: item.referenceIdMasked || maskReferenceId(item.referenceId || ''),
    checksum: String(item.checksum || '').slice(0, 16),
    dataKind: 'illustrative_demo',
    submissionState: 'NOT_SUBMITTED_LOCAL_ONLY',
  };
}

export function loadLocalReviewItems() {
  const store = getStorage();
  if (!store) return [...memoryStore];
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(sanitizeStoredItem).slice(0, MAX_ITEMS);
  } catch {
    return [];
  }
}

export function saveLocalReviewItem(item) {
  const sanitized = sanitizeStoredItem(item);
  const existing = loadLocalReviewItems().filter((entry) => entry.id !== sanitized.id);
  const next = [sanitized, ...existing].slice(0, MAX_ITEMS);

  const store = getStorage();
  if (!store) {
    memoryStore = next;
    return { saved: true, persistedToDisk: false, items: next };
  }
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(next));
    return { saved: true, persistedToDisk: true, items: next };
  } catch {
    memoryStore = next;
    return { saved: true, persistedToDisk: false, items: next };
  }
}

export function persistLocalReviewItems(items = []) {
  const next = items.map(sanitizeStoredItem).slice(0, MAX_ITEMS);
  const store = getStorage();
  if (!store) {
    memoryStore = next;
    return { saved: true, persistedToDisk: false, items: next };
  }
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(next));
    return { saved: true, persistedToDisk: true, items: next };
  } catch {
    memoryStore = next;
    return { saved: true, persistedToDisk: false, items: next };
  }
}

export function deleteLocalReviewItem(id) {
  const next = loadLocalReviewItems().filter((entry) => entry.id !== id);
  persistLocalReviewItems(next);
  return next;
}

export function clearLocalReviewItems() {
  memoryStore = [];
  const store = getStorage();
  if (!store) return;
  try {
    store.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in restricted environments
  }
}
