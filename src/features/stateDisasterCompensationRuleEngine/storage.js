/**
 * @file storage.js
 * @description SSR-safe browser localStorage overlay for low-bandwidth preference,
 * de-identified user-submitted observations, editorial review queue actions, and
 * audit log entries (#5625). Authority-published records are never mutated here.
 */

export const STORAGE_KEY = 'civicbridge_state_disaster_compensation_rule_engine_v1';

const memoryFallback = new Map();

export function createEmptyOverlay() {
  return {
    version: 1,
    lowBandwidthMode: false,
    userObservations: [],
    reviewQueueOverlay: [],
    auditTrailOverlay: [],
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
      userObservations: Array.isArray(parsed.userObservations) ? parsed.userObservations : [],
      reviewQueueOverlay: Array.isArray(parsed.reviewQueueOverlay) ? parsed.reviewQueueOverlay : [],
      auditTrailOverlay: Array.isArray(parsed.auditTrailOverlay) ? parsed.auditTrailOverlay : [],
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
      // Ignore restricted storage cleanup errors.
    }
  }
  memoryFallback.delete(STORAGE_KEY);
  return { cleared: true };
}
