/**
 * Consent-gated localStorage persistence with in-memory fallback and
 * interrupted-session draft recovery (#5797).
 *
 * Writes ZERO bytes to browser localStorage until the user explicitly opts in.
 */

import { SCHEMA_VERSION, STORAGE_KEY } from './schema.js';
import { redactSensitiveText, stripForbiddenKeys } from './privacy.js';

let memoryFallback = null;

function getSafeStorage(storageOverride) {
  if (storageOverride !== undefined) return storageOverride;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function createEmptyDraft() {
  return {
    step: 1,
    stateCode: 'MH',
    districtId: 'mh-pune',
    localBodyId: 'mh-pune-maval-block',
    purpose: 'routine_growth_monitoring',
    urgentRedFlag: false,
    centreId: '',
    centreUnlisted: false,
    checkedChecklistIds: [],
    notes: '',
    boundaryAcknowledged: false,
    updatedAt: '',
  };
}

export function createDefaultState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    storageConsent: false,
    workflowDraft: createEmptyDraft(),
    localAuditEvents: [],
    savedAt: '',
  };
}

export function hasMeaningfulDraft(draft) {
  if (!draft || typeof draft !== 'object') return false;
  return Boolean(
    draft.step > 1 ||
      draft.centreId ||
      draft.centreUnlisted ||
      (Array.isArray(draft.checkedChecklistIds) && draft.checkedChecklistIds.length > 0) ||
      (typeof draft.notes === 'string' && draft.notes.trim().length > 0) ||
      draft.boundaryAcknowledged,
  );
}

export function sanitizeDraft(rawDraft) {
  const base = createEmptyDraft();
  const stripped = stripForbiddenKeys(rawDraft && typeof rawDraft === 'object' ? rawDraft : {});
  const stepNum = Number(stripped.step);
  return {
    ...base,
    step: Number.isFinite(stepNum) ? Math.max(1, Math.min(5, Math.floor(stepNum))) : 1,
    stateCode: String(stripped.stateCode || base.stateCode).slice(0, 12),
    districtId: String(stripped.districtId || base.districtId).slice(0, 48),
    localBodyId: String(stripped.localBodyId || base.localBodyId).slice(0, 64),
    purpose: String(stripped.purpose || base.purpose).slice(0, 48),
    urgentRedFlag: Boolean(stripped.urgentRedFlag),
    centreId: String(stripped.centreId || '').slice(0, 64),
    centreUnlisted: Boolean(stripped.centreUnlisted),
    checkedChecklistIds: Array.isArray(stripped.checkedChecklistIds)
      ? stripped.checkedChecklistIds.map((id) => String(id).slice(0, 48)).slice(0, 20)
      : [],
    notes: redactSensitiveText(String(stripped.notes || ''), { max: 400, multiline: true }).text,
    boundaryAcknowledged: Boolean(stripped.boundaryAcknowledged),
    updatedAt: typeof stripped.updatedAt === 'string' ? stripped.updatedAt.slice(0, 32) : '',
  };
}

export function loadDashboardState(storageOverride) {
  const store = getSafeStorage(storageOverride);
  try {
    const raw = store ? store.getItem(STORAGE_KEY) : memoryFallback;
    if (!raw) {
      return {
        ok: true,
        state: createDefaultState(),
        mode: 'session_only',
        hasRecoverableDraft: false,
      };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.storageConsent) {
      return {
        ok: true,
        state: createDefaultState(),
        mode: 'session_only',
        hasRecoverableDraft: false,
      };
    }
    const workflowDraft = sanitizeDraft(parsed.workflowDraft);
    const localAuditEvents = Array.isArray(parsed.localAuditEvents)
      ? parsed.localAuditEvents
          .slice(0, 50)
          .map((ev) => stripForbiddenKeys(ev))
      : [];

    return {
      ok: true,
      mode: 'local_consent',
      hasRecoverableDraft: hasMeaningfulDraft(workflowDraft),
      state: {
        schemaVersion: SCHEMA_VERSION,
        storageConsent: true,
        workflowDraft,
        localAuditEvents,
        savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt.slice(0, 32) : workflowDraft.updatedAt,
      },
    };
  } catch {
    return {
      ok: false,
      mode: 'session_only',
      hasRecoverableDraft: false,
      error: 'Saved browser draft could not be read and was safely ignored.',
      state: createDefaultState(),
    };
  }
}

export function saveDashboardState(state, storageOverride) {
  const workflowDraft = sanitizeDraft(state?.workflowDraft);
  const savedAt = state?.savedAt || new Date().toISOString();
  const nextState = {
    schemaVersion: SCHEMA_VERSION,
    storageConsent: Boolean(state?.storageConsent),
    workflowDraft: { ...workflowDraft, updatedAt: workflowDraft.updatedAt || savedAt },
    localAuditEvents: Array.isArray(state?.localAuditEvents)
      ? state.localAuditEvents.slice(0, 50).map((ev) => stripForbiddenKeys(ev))
      : [],
    savedAt,
  };

  if (!nextState.storageConsent) {
    return {
      ok: true,
      persisted: false,
      mode: 'session_only',
      state: nextState,
    };
  }

  const serialized = JSON.stringify(stripForbiddenKeys(nextState));
  const store = getSafeStorage(storageOverride);
  try {
    if (store) {
      store.setItem(STORAGE_KEY, serialized);
      return { ok: true, persisted: true, mode: 'local_consent', state: nextState };
    }
    memoryFallback = serialized;
    return { ok: true, persisted: true, mode: 'memory_fallback', state: nextState };
  } catch {
    memoryFallback = serialized;
    return { ok: true, persisted: false, mode: 'memory_fallback', state: nextState };
  }
}

export function purgeDashboardState(storageOverride) {
  memoryFallback = null;
  const store = getSafeStorage(storageOverride);
  try {
    if (store) store.removeItem(STORAGE_KEY);
    return { ok: true, state: createDefaultState(), mode: 'session_only' };
  } catch {
    return { ok: true, state: createDefaultState(), mode: 'session_only' };
  }
}
