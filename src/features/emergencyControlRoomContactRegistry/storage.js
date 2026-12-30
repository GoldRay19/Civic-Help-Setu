/**
 * Offline-first local storage for emergency control-room reviewer workflow
 * entries (#8049).
 *
 * Applies strict privacy redaction before saving and falls back to an
 * in-memory store when `localStorage` is unavailable (SSR, private mode, quota).
 */

import {
  maskReferenceCode,
  redactReviewerText,
  safeOfficialUrl,
} from './privacy.js';
import { ALLOWED_REVIEW_STATES } from './schema.js';

export const REVIEW_STORAGE_KEY = 'chs_emergency_control_room_reviews_v1';
const MAX_REVIEWS = 40;

let memoryQueue = [];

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

function sanitizeReviewEntry(entry = {}) {
  const reviewState = ALLOWED_REVIEW_STATES.includes(entry.reviewState)
    ? entry.reviewState
    : 'pending';
  return {
    id: String(entry.id || `rev-${Date.now()}`).slice(0, 64),
    createdAt: String(entry.createdAt || new Date().toISOString()).slice(0, 40),
    contactId: redactReviewerText(entry.contactId || '', {
      max: 100,
      multiline: false,
    }),
    contactName: redactReviewerText(entry.contactName || '', {
      max: 160,
      multiline: false,
    }),
    action: redactReviewerText(entry.action || 'confirm_unchanged', {
      max: 40,
      multiline: false,
    }),
    reviewerRole: redactReviewerText(entry.reviewerRole || '', {
      max: 80,
      multiline: false,
    }),
    observedDate: String(entry.observedDate || '').slice(0, 10),
    fieldName: redactReviewerText(entry.fieldName || 'phone', {
      max: 40,
      multiline: false,
    }),
    proposedValue: redactReviewerText(entry.proposedValue || '', {
      max: 240,
      multiline: false,
    }),
    replacementContactId: redactReviewerText(entry.replacementContactId || '', {
      max: 100,
      multiline: false,
    }),
    referenceCodeMasked:
      entry.referenceCodeMasked || maskReferenceCode(entry.referenceCode || ''),
    sourceUrl: safeOfficialUrl(entry.sourceUrl || ''),
    summary: redactReviewerText(entry.summary || '', {
      max: 1000,
      multiline: true,
    }),
    noTestCallConfirmed: Boolean(entry.noTestCallConfirmed),
    privacyConfirmed: Boolean(entry.privacyConfirmed),
    reviewState,
    submissionState: 'LOCAL_REVIEW_ONLY_NOT_PUBLISHED',
  };
}

function writeQueue(next) {
  const trimmed = next.slice(0, MAX_REVIEWS);
  const store = getStorage();
  if (!store) {
    memoryQueue = trimmed;
    return { saved: true, persistedToDisk: false, reviews: trimmed };
  }
  try {
    store.setItem(REVIEW_STORAGE_KEY, JSON.stringify(trimmed));
    return { saved: true, persistedToDisk: true, reviews: trimmed };
  } catch {
    memoryQueue = trimmed;
    return { saved: true, persistedToDisk: false, reviews: trimmed };
  }
}

export function loadReviewQueue() {
  const store = getStorage();
  if (!store) return [...memoryQueue];
  try {
    const raw = store.getItem(REVIEW_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(sanitizeReviewEntry).slice(0, MAX_REVIEWS);
  } catch {
    return [];
  }
}

export function saveReviewEntry(entry) {
  const sanitized = sanitizeReviewEntry(entry);
  const existing = loadReviewQueue().filter((item) => item.id !== sanitized.id);
  return writeQueue([sanitized, ...existing]);
}

export function updateReviewStatus(id, reviewState) {
  const safeState = ALLOWED_REVIEW_STATES.includes(reviewState)
    ? reviewState
    : 'pending';
  const next = loadReviewQueue().map((item) =>
    item.id === id ? { ...item, reviewState: safeState } : item,
  );
  return writeQueue(next);
}

export function deleteReviewEntry(id) {
  const next = loadReviewQueue().filter((item) => item.id !== id);
  return writeQueue(next).reviews;
}

export function clearReviewQueue() {
  memoryQueue = [];
  const store = getStorage();
  if (!store) return;
  try {
    store.removeItem(REVIEW_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in restricted browsers.
  }
}
