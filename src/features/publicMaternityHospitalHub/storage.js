/**
 * @file storage.js
 * @description Safe localStorage helper storing ONLY non-sensitive checklist
 * IDs and basic UI filter preferences. Never stores free-text notes, names,
 * contact numbers, or health/clinical identifiers.
 */

const STORAGE_KEY = 'civic-help-setu:public-maternity-hub:v1';

function getStorage() {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage || null;
  } catch {
    return null;
  }
}

export function loadHubPreferences(allowedChecklistIds = []) {
  const storage = getStorage();
  if (!storage) {
    return {
      ok: false,
      reason: 'storage_unavailable',
      state: { checkedIds: [] },
    };
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return { ok: true, reason: null, state: { checkedIds: [] } };
    }
    const parsed = JSON.parse(raw);
    const allowSet = new Set(allowedChecklistIds);
    const checkedIds = Array.isArray(parsed?.checkedIds)
      ? parsed.checkedIds.filter((id) => typeof id === 'string' && allowSet.has(id))
      : [];
    return {
      ok: true,
      reason: null,
      state: { checkedIds },
    };
  } catch {
    return {
      ok: false,
      reason: 'corrupted_or_blocked',
      state: { checkedIds: [] },
    };
  }
}

export function saveHubPreferences(checkedIds, allowedChecklistIds = []) {
  const storage = getStorage();
  if (!storage) {
    return { ok: false, reason: 'storage_unavailable' };
  }
  try {
    const allowSet = new Set(allowedChecklistIds);
    const safeIds = Array.from(
      new Set(
        (Array.isArray(checkedIds) ? checkedIds : []).filter(
          (id) => typeof id === 'string' && allowSet.has(id),
        ),
      ),
    );
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: 1, checkedIds: safeIds }),
    );
    return { ok: true, reason: null };
  } catch {
    return { ok: false, reason: 'write_failed' };
  }
}

export function clearHubPreferences() {
  const storage = getStorage();
  if (!storage) {
    return { ok: false, reason: 'storage_unavailable' };
  }
  try {
    storage.removeItem(STORAGE_KEY);
    return { ok: true, reason: null };
  } catch {
    return { ok: false, reason: 'clear_failed' };
  }
}
