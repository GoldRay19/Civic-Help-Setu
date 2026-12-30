/**
 * Offline-first local storage for education-authority review drafts and
 * boolean-only printable checklist progress (#8053).
 *
 * Strictly zero child names, school IDs, or guardian phone numbers are stored.
 */

import { maskReferenceCode, redactUserText, safeOfficialUrl } from './privacy.js';

export const REVIEW_STORAGE_KEY = 'chs_school_reunification_reviews_v1';
export const CHECKLIST_STORAGE_KEY = 'chs_school_reunification_checklists_v1';
const MAX_REVIEWS = 20;

let memoryReviews = [];
let memoryChecklists = {};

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

function sanitizeStoredReview(review = {}) {
  return {
    id: String(review.id || `rev-${Date.now()}`).slice(0, 60),
    createdAt: String(review.createdAt || new Date().toISOString()).slice(0, 40),
    procedureId: redactUserText(review.procedureId || '', { max: 80, multiline: false }),
    procedureTitle: redactUserText(review.procedureTitle || '', { max: 180, multiline: false }),
    jurisdiction: redactUserText(review.jurisdiction || '', { max: 160, multiline: false }),
    reviewerRole: redactUserText(review.reviewerRole || '', { max: 60, multiline: false }),
    finding: redactUserText(review.finding || '', { max: 60, multiline: false }),
    observedDate: String(review.observedDate || '').slice(0, 10),
    referenceCodeMasked: review.referenceCodeMasked || maskReferenceCode(review.referenceCode || ''),
    summary: redactUserText(review.summary || '', { max: 1200, multiline: true }),
    proposedAction: redactUserText(review.proposedAction || '', { max: 1200, multiline: true }),
    evidenceUrl: safeOfficialUrl(review.evidenceUrl || ''),
    checksum: String(review.checksum || '').slice(0, 16),
    reviewState: 'LOCAL_DRAFT_NOT_SUBMITTED',
    submittedToAuthority: false,
  };
}

export function loadReviewDrafts() {
  const store = getStorage();
  if (!store) return [...memoryReviews];
  try {
    const raw = store.getItem(REVIEW_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(sanitizeStoredReview).slice(0, MAX_REVIEWS);
  } catch {
    return [];
  }
}

export function saveReviewDraft(packet) {
  const sanitized = sanitizeStoredReview(packet);
  const existing = loadReviewDrafts().filter((item) => item.id !== sanitized.id);
  const next = [sanitized, ...existing].slice(0, MAX_REVIEWS);

  const store = getStorage();
  if (!store) {
    memoryReviews = next;
    return { saved: true, persistedToDisk: false, drafts: next };
  }
  try {
    store.setItem(REVIEW_STORAGE_KEY, JSON.stringify(next));
    return { saved: true, persistedToDisk: true, drafts: next };
  } catch {
    memoryReviews = next;
    return { saved: true, persistedToDisk: false, drafts: next };
  }
}

export function deleteReviewDraft(id) {
  const next = loadReviewDrafts().filter((item) => item.id !== id);
  const store = getStorage();
  if (!store) {
    memoryReviews = next;
    return next;
  }
  try {
    store.setItem(REVIEW_STORAGE_KEY, JSON.stringify(next));
  } catch {
    memoryReviews = next;
  }
  return next;
}

export function clearReviewDrafts() {
  memoryReviews = [];
  const store = getStorage();
  if (!store) return;
  try {
    store.removeItem(REVIEW_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in locked-down browsers
  }
}

export function loadChecklistState() {
  const store = getStorage();
  if (!store) return { ...memoryChecklists };
  try {
    const raw = store.getItem(CHECKLIST_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const clean = {};
    for (const [key, val] of Object.entries(parsed)) {
      if (typeof val === 'boolean' && /^[a-z0-9-]+$/i.test(key)) {
        clean[key] = val;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveChecklistState(state = {}) {
  const clean = {};
  for (const [key, val] of Object.entries(state)) {
    if (typeof val === 'boolean' && /^[a-z0-9-]+$/i.test(key)) {
      clean[key] = val;
    }
  }
  const store = getStorage();
  if (!store) {
    memoryChecklists = clean;
    return clean;
  }
  try {
    store.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    memoryChecklists = clean;
  }
  return clean;
}

export function clearChecklistState() {
  memoryChecklists = {};
  const store = getStorage();
  if (!store) return;
  try {
    store.removeItem(CHECKLIST_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}
