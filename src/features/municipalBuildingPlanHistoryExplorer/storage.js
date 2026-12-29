/**
 * @file storage.js
 * @description SSR-safe local browser overlay for low-bandwidth preference,
 * de-identified public submissions, editorial review overrides, ingested notices,
 * and audit trail (#5611). Official bundled records are never mutated remotely.
 */

export const STORAGE_KEY = 'chs_municipal_building_plan_explorer_v1';

const memoryFallback = new Map();

export function createEmptyExplorerOverlay() {
  return {
    version: 1,
    lowBandwidthMode: false,
    publicSubmissions: [],
    reviewQueueOverlay: [],
    ingestedDocuments: [],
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

export function loadExplorerOverlay() {
  const storage = getStorageSafe();
  try {
    const raw = storage ? storage.getItem(STORAGE_KEY) : memoryFallback.get(STORAGE_KEY);
    if (!raw) return createEmptyExplorerOverlay();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return createEmptyExplorerOverlay();
    return {
      version: 1,
      lowBandwidthMode: Boolean(parsed.lowBandwidthMode),
      publicSubmissions: Array.isArray(parsed.publicSubmissions) ? parsed.publicSubmissions : [],
      reviewQueueOverlay: Array.isArray(parsed.reviewQueueOverlay) ? parsed.reviewQueueOverlay : [],
      ingestedDocuments: Array.isArray(parsed.ingestedDocuments) ? parsed.ingestedDocuments : [],
      auditTrail: Array.isArray(parsed.auditTrail) ? parsed.auditTrail : [],
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
    };
  } catch {
    return createEmptyExplorerOverlay();
  }
}

export function saveExplorerOverlay(overlay) {
  const payload = {
    ...createEmptyExplorerOverlay(),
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

export function clearExplorerOverlay() {
  const storage = getStorageSafe();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // ignore storage availability errors
    }
  }
  memoryFallback.delete(STORAGE_KEY);
  return { cleared: true };
}
