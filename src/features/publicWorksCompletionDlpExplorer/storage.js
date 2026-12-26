export const STORAGE_KEY = 'chs_pw_completion_dlp_explorer_v1';

const memoryStore = new Map();

function getBrowserStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probe = `${STORAGE_KEY}__probe`;
      window.localStorage.setItem(probe, '1');
      window.localStorage.removeItem(probe);
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadExplorerState(fallbackState) {
  const storage = getBrowserStorage();
  try {
    const raw = storage ? storage.getItem(STORAGE_KEY) : memoryStore.get(STORAGE_KEY);
    if (!raw) return fallbackState;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return fallbackState;
    return {
      records: Array.isArray(parsed.records) ? parsed.records : fallbackState.records,
      reviewQueue: Array.isArray(parsed.reviewQueue)
        ? parsed.reviewQueue
        : fallbackState.reviewQueue,
      communitySubmissions: Array.isArray(parsed.communitySubmissions)
        ? parsed.communitySubmissions
        : fallbackState.communitySubmissions,
      auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : fallbackState.auditLog,
      lowBandwidth:
        typeof parsed.lowBandwidth === 'boolean'
          ? parsed.lowBandwidth
          : Boolean(fallbackState.lowBandwidth),
    };
  } catch {
    return fallbackState;
  }
}

export function saveExplorerState(state) {
  const payload = JSON.stringify({
    savedAt: new Date().toISOString(),
    records: state.records,
    reviewQueue: state.reviewQueue,
    communitySubmissions: state.communitySubmissions,
    auditLog: state.auditLog,
    lowBandwidth: Boolean(state.lowBandwidth),
  });
  const storage = getBrowserStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, payload);
      return true;
    } catch {
      memoryStore.set(STORAGE_KEY, payload);
      return false;
    }
  }
  memoryStore.set(STORAGE_KEY, payload);
  return true;
}

export function clearExplorerState() {
  const storage = getBrowserStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // ignore unavailable storage errors
    }
  }
  memoryStore.delete(STORAGE_KEY);
}
