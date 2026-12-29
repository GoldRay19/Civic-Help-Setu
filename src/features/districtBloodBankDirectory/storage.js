/**
 * @file storage.js
 * @description SSR-safe browser localStorage overlay for user preferences
 * (low-bandwidth view), bookmarked centre IDs, and locally drafted
 * incorrect-listing reports (#6442). Official directory records are never
 * modified or overwritten in browser storage.
 */

export const STORAGE_KEY = 'civicbridge_district_blood_bank_directory_v1';

const memoryFallback = new Map();

export function createEmptyOverlay() {
  return {
    version: 1,
    lowBandwidthMode: false,
    bookmarkedCentreIds: [],
    localReports: [],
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

export function loadOverlay() {
  const storage = getStorageSafe();
  try {
    const raw = storage ? storage.getItem(STORAGE_KEY) : memoryFallback.get(STORAGE_KEY);
    if (!raw) return createEmptyOverlay();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return createEmptyOverlay();
    return {
      version: 1,
      lowBandwidthMode: Boolean(parsed.lowBandwidthMode),
      bookmarkedCentreIds: Array.isArray(parsed.bookmarkedCentreIds)
        ? parsed.bookmarkedCentreIds.filter((id) => typeof id === 'string')
        : [],
      localReports: Array.isArray(parsed.localReports)
        ? parsed.localReports.filter((item) => item && typeof item === 'object')
        : [],
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
    };
  } catch {
    return createEmptyOverlay();
  }
}

export function saveOverlay(overlay) {
  const payload = {
    ...createEmptyOverlay(),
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

export function clearOverlay() {
  const storage = getStorageSafe();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage access errors in restricted browsing contexts.
    }
  }
  memoryFallback.delete(STORAGE_KEY);
  return { cleared: true };
}
