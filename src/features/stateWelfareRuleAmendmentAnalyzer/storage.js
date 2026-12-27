/**
 * @file storage.js
 * @description SSR-safe browser localStorage persistence for user workspace preferences,
 * sanitized community submissions, editorial review updates, and applicant checklist progress (#5600).
 * Official scheme and rule version records are never mutated in local storage.
 */

export const STORAGE_KEY = 'civicbridge_welfare_amendment_analyzer_v1';

export function createEmptyWorkspaceOverlay() {
  return {
    version: 1,
    lowBandwidthMode: false,
    communitySubmissions: [],
    reviewOverrides: {},
    checklistProgress: {},
    customAuditEntries: [],
    updatedAt: null,
  };
}

function getLocalStorageSafe() {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage || null;
  } catch {
    return null;
  }
}

export function loadWorkspaceOverlay() {
  const storage = getLocalStorageSafe();
  if (!storage) return createEmptyWorkspaceOverlay();
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyWorkspaceOverlay();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return createEmptyWorkspaceOverlay();
    return {
      version: 1,
      lowBandwidthMode: Boolean(parsed.lowBandwidthMode),
      communitySubmissions: Array.isArray(parsed.communitySubmissions) ? parsed.communitySubmissions : [],
      reviewOverrides:
        parsed.reviewOverrides && typeof parsed.reviewOverrides === 'object' ? parsed.reviewOverrides : {},
      checklistProgress:
        parsed.checklistProgress && typeof parsed.checklistProgress === 'object' ? parsed.checklistProgress : {},
      customAuditEntries: Array.isArray(parsed.customAuditEntries) ? parsed.customAuditEntries : [],
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
    };
  } catch {
    return createEmptyWorkspaceOverlay();
  }
}

export function saveWorkspaceOverlay(overlay) {
  const storage = getLocalStorageSafe();
  const payload = {
    ...createEmptyWorkspaceOverlay(),
    ...overlay,
    version: 1,
    updatedAt: new Date().toISOString(),
  };
  if (!storage) return { saved: false, state: payload };
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { saved: true, state: payload };
  } catch {
    return { saved: false, state: payload };
  }
}

export function clearWorkspaceOverlay() {
  const storage = getLocalStorageSafe();
  if (!storage) return { cleared: false };
  try {
    storage.removeItem(STORAGE_KEY);
    return { cleared: true };
  } catch {
    return { cleared: false };
  }
}
