/**
 * Consent-gated, versioned localStorage draft persistence for the
 * Telecom Complaint Escalation & Network Outage Evidence Workbench (#6078).
 *
 * Gracefully degrades when storage is unavailable (private browsing, SSR,
 * quota exceeded) and safely handles corrupted JSON or schema mismatches.
 */

export const STORAGE_KEY = 'chs_telecom_complaint_outage_workbench_v1';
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

export function loadWorkbenchDraft(storageOverride) {
  const storage = getSafeStorage(storageOverride);
  if (!storage) {
    return { ok: false, state: null, savedAt: '', reason: 'unavailable' };
  }

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { ok: true, state: null, savedAt: '', reason: 'empty' };

    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      parsed.schemaVersion !== STORAGE_SCHEMA_VERSION ||
      !parsed.payload ||
      typeof parsed.payload !== 'object'
    ) {
      return { ok: false, state: null, savedAt: '', reason: 'version_mismatch' };
    }

    return {
      ok: true,
      state: parsed.payload,
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : '',
      reason: 'loaded',
    };
  } catch {
    return { ok: false, state: null, savedAt: '', reason: 'corrupted' };
  }
}

export function saveWorkbenchDraft(payload, storageOverride) {
  const storage = getSafeStorage(storageOverride);
  if (!storage) {
    return { ok: false, savedAt: '', reason: 'unavailable' };
  }

  try {
    const savedAt = new Date().toISOString();
    const envelope = {
      schemaVersion: STORAGE_SCHEMA_VERSION,
      savedAt,
      payload,
    };
    storage.setItem(STORAGE_KEY, JSON.stringify(envelope));
    return { ok: true, savedAt, reason: 'saved' };
  } catch {
    return { ok: false, savedAt: '', reason: 'write_failed' };
  }
}

export function clearWorkbenchDraft(storageOverride) {
  const storage = getSafeStorage(storageOverride);
  if (!storage) {
    return { ok: false, reason: 'unavailable' };
  }

  try {
    storage.removeItem(STORAGE_KEY);
    return { ok: true, reason: 'cleared' };
  } catch {
    return { ok: false, reason: 'remove_failed' };
  }
}
