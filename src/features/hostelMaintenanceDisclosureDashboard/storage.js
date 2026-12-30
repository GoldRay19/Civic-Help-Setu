/**
 * @file storage.js
 * @description SSR-safe local browser overlay persistence for Issue #5618.
 * Stores strictly isolated user-submitted observations (already redacted),
 * editorial review queue state, immutable audit trail entries, and optional
 * local sandbox ingestion records without modifying official seed files.
 */

export const STORAGE_KEY = 'civicbridge_hostel_maintenance_disclosure_v1';

export function createEmptyOverlay(initialReviewQueue = []) {
  return {
    version: '1.0.0',
    userObservations: [],
    reviewQueue: [...initialReviewQueue],
    auditTrail: [],
    ingestedDocuments: [],
    ingestedStatuses: [],
    lastSavedAt: null,
  };
}

export function loadDashboardOverlay(initialReviewQueue = []) {
  const fallback = createEmptyOverlay(initialReviewQueue);
  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return fallback;
    return {
      version: '1.0.0',
      userObservations: Array.isArray(parsed.userObservations) ? parsed.userObservations : [],
      reviewQueue:
        Array.isArray(parsed.reviewQueue) && parsed.reviewQueue.length > 0
          ? parsed.reviewQueue
          : [...initialReviewQueue],
      auditTrail: Array.isArray(parsed.auditTrail) ? parsed.auditTrail : [],
      ingestedDocuments: Array.isArray(parsed.ingestedDocuments) ? parsed.ingestedDocuments : [],
      ingestedStatuses: Array.isArray(parsed.ingestedStatuses) ? parsed.ingestedStatuses : [],
      lastSavedAt: parsed.lastSavedAt || null,
    };
  } catch {
    return fallback;
  }
}

export function saveDashboardOverlay(overlay) {
  if (typeof window === 'undefined' || !window.localStorage) {
    return false;
  }
  try {
    const payload = {
      ...overlay,
      version: '1.0.0',
      lastSavedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function clearDashboardOverlay() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return false;
  }
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
