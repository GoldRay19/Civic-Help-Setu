/**
 * Browser storage helper for queued correction requests, editorial review state,
 * audit trail, and saved public disclosure references (#5643).
 *
 * Uses localStorage with automatic in-memory fallback (safe for SSR and private
 * browsing). Strictly stores ZERO personal reading history or patron identifiers.
 */

const STORAGE_KEYS = Object.freeze({
  submissions: 'chs.libraryAcquisitionExplorer.submissions.v1',
  auditLog: 'chs.libraryAcquisitionExplorer.auditLog.v1',
  savedRefs: 'chs.libraryAcquisitionExplorer.savedRefs.v1',
});

const memoryFallback = new Map();

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probeKey = '__chs_lae_probe__';
      window.localStorage.setItem(probeKey, '1');
      window.localStorage.removeItem(probeKey);
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function readJson(key, fallback) {
  const store = getStorage();
  try {
    const raw = store ? store.getItem(key) : memoryFallback.get(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  const store = getStorage();
  const serialized = JSON.stringify(value);
  try {
    if (store) {
      store.setItem(key, serialized);
    } else {
      memoryFallback.set(key, serialized);
    }
    return true;
  } catch {
    memoryFallback.set(key, serialized);
    return false;
  }
}

export function loadSubmissions(defaultSubmissions = []) {
  const loaded = readJson(STORAGE_KEYS.submissions, null);
  return Array.isArray(loaded) ? loaded : [...defaultSubmissions];
}

export function saveSubmissions(submissions) {
  return writeJson(STORAGE_KEYS.submissions, Array.isArray(submissions) ? submissions : []);
}

export function loadAuditLog(defaultLog = []) {
  const loaded = readJson(STORAGE_KEYS.auditLog, null);
  return Array.isArray(loaded) ? loaded : [...defaultLog];
}

export function saveAuditLog(entries) {
  return writeJson(STORAGE_KEYS.auditLog, Array.isArray(entries) ? entries : []);
}

export function loadSavedReferenceIds() {
  const loaded = readJson(STORAGE_KEYS.savedRefs, []);
  return Array.isArray(loaded) ? loaded : [];
}

export function saveSavedReferenceIds(ids) {
  return writeJson(STORAGE_KEYS.savedRefs, Array.isArray(ids) ? [...new Set(ids)] : []);
}

export function clearExplorerStorage() {
  const store = getStorage();
  Object.values(STORAGE_KEYS).forEach((key) => {
    memoryFallback.delete(key);
    try {
      store?.removeItem(key);
    } catch {
      // ignore storage cleanup errors
    }
  });
}
