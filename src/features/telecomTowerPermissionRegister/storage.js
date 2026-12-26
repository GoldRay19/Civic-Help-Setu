/**
 * Versioned localStorage draft persistence for the Telecom Tower Permission Register.
 *
 * Gracefully degrades when storage is unavailable (private browsing, SSR, quota exceeded)
 * and never crashes on corrupted JSON.
 */

export const STORAGE_KEY = 'chs_telecom_tower_register_draft_v1';
export const STORAGE_SCHEMA_VERSION = 1;

function getSafeStorage(storageOverride) {
  if (storageOverride !== undefined) return storageOverride;
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadRegisterDraft(storageOverride) {
  const storage = getSafeStorage(storageOverride);
  if (!storage) {
    return { ok: false, state: null, reason: 'unavailable' };
  }

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { ok: true, state: null, reason: 'empty' };

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== STORAGE_SCHEMA_VERSION) {
      return { ok: false, state: null, reason: 'version_mismatch' };
    }

    return {
      ok: true,
      state: parsed.payload && typeof parsed.payload === 'object' ? parsed.payload : null,
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : '',
      reason: 'loaded',
    };
  } catch {
    return { ok: false, state: null, reason: 'corrupted' };
  }
}

export function saveRegisterDraft(payload, storageOverride) {
  const storage = getSafeStorage(storageOverride);
  if (!storage) {
    return { ok: false, reason: 'unavailable' };
  }

  try {
    const envelope = {
      schemaVersion: STORAGE_SCHEMA_VERSION,
      savedAt: new Date().toISOString(),
      payload,
    };
    storage.setItem(STORAGE_KEY, JSON.stringify(envelope));
    return { ok: true, savedAt: envelope.savedAt };
  } catch {
    return { ok: false, reason: 'write_failed' };
  }
}

export function clearRegisterDraft(storageOverride) {
  const storage = getSafeStorage(storageOverride);
  if (!storage) {
    return { ok: false, reason: 'unavailable' };
  }

  try {
    storage.removeItem(STORAGE_KEY);
    return { ok: true };
  } catch {
    return { ok: false, reason: 'remove_failed' };
  }
}
