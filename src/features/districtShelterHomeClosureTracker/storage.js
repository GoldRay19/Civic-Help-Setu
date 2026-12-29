/**
 * @file storage.js
 * @description SSR-safe browser localStorage overlay for user preferences (low-bandwidth mode),
 * de-identified local public submissions, and editorial moderation queue state (#5614).
 * Official district shelter home inspection and closure records are never overwritten locally.
 */

export const STORAGE_KEY = 'civicbridge_district_shelter_home_closure_tracker_v1';

const memoryFallback = new Map();

export function createEmptyWorkspaceOverlay() {
  return {
    version: 1,
    lowBandwidthMode: false,
    publicSubmissions: [],
    reviewItems: [],
    auditTrail: [],
    updatedAt: null,
  };
}

function getStorageSafe() {
  if (typeof window === 'undefined') return null;
  try {
    if (!window.localStorage) return null;
    const probe = `${STORAGE_KEY}__probe`;
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadWorkspaceOverlay() {
  const storage = getStorageSafe();
  try {
    const raw = storage ? storage.getItem(STORAGE_KEY) : memoryFallback.get(STORAGE_KEY);
    if (!raw) return createEmptyWorkspaceOverlay();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return createEmptyWorkspaceOverlay();
    return {
      version: 1,
      lowBandwidthMode: Boolean(parsed.lowBandwidthMode),
      publicSubmissions: Array.isArray(parsed.publicSubmissions)
        ? parsed.publicSubmissions
        : [],
      reviewItems: Array.isArray(parsed.reviewItems) ? parsed.reviewItems : [],
      auditTrail: Array.isArray(parsed.auditTrail) ? parsed.auditTrail : [],
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
    };
  } catch {
    return createEmptyWorkspaceOverlay();
  }
}

export function saveWorkspaceOverlay(overlay) {
  const payload = {
    ...createEmptyWorkspaceOverlay(),
    ...overlay,
    version: 1,
    updatedAt: new Date().toISOString(),
  };
  const serialized = JSON.stringify(payload);
  const storage = getStorageSafe();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, serialized);
      return { saved: true, state: payload };
    } catch {
      memoryFallback.set(STORAGE_KEY, serialized);
      return { saved: false, state: payload };
    }
  }
  memoryFallback.set(STORAGE_KEY, serialized);
  return { saved: false, state: payload };
}

export function clearWorkspaceOverlay() {
  const storage = getStorageSafe();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // ignore restricted storage errors
    }
  }
  memoryFallback.delete(STORAGE_KEY);
  return { cleared: true };
}
