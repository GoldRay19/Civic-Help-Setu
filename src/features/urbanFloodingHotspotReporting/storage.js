/**
 * Scoped client-side persistence with automatic in-memory fallback (#6855).
 * No data is transmitted to any remote server.
 */

const KEY_PREFIX = 'civic.ufhr6855.v2:';
const memoryFallback = new Map();

function buildStorageKey(scope = 'guest') {
  const cleanScope = String(scope || 'guest').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 48) || 'guest';
  return `${KEY_PREFIX}${cleanScope}`;
}

export function loadLocalState(scope = 'guest') {
  const key = buildStorageKey(scope);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(key);
      if (!raw) return { data: null, storageMode: 'localStorage' };
      const parsed = JSON.parse(raw);
      return {
        data: parsed && typeof parsed === 'object' ? parsed : null,
        storageMode: 'localStorage',
      };
    }
  } catch {
    // Fall back to in-memory store when storage is blocked or quota-exceeded.
  }
  const mem = memoryFallback.get(key) || null;
  return { data: mem, storageMode: 'memory' };
}

export function saveLocalState(state, scope = 'guest') {
  const key = buildStorageKey(scope);
  const payload = JSON.stringify(state);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, payload);
      return { ok: true, storageMode: 'localStorage' };
    }
  } catch {
    // Fall through to in-memory fallback
  }
  memoryFallback.set(key, JSON.parse(payload));
  return { ok: true, storageMode: 'memory' };
}

export function clearLocalState(scope = 'guest') {
  const key = buildStorageKey(scope);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage removal errors
  }
  memoryFallback.delete(key);
  return { ok: true };
}
