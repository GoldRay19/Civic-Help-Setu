/**
 * Privacy-first storage layer (#7290).
 *
 * - Session-Only by default: zero localStorage writes unless user explicitly opts in.
 * - Pre-save stripping of disallowed child-identifying keys + PII redaction.
 * - Instant Quick-Clear / Quick-Exit purge across session, localStorage, and memory.
 * - Safe in-memory fallback when browser storage is blocked or unavailable.
 */

import { stripDisallowedAndRedact } from './privacy.js';

export const STORAGE_KEY = 'chs_child_protection_7290_state_v1';
const CONSENT_KEY = 'chs_child_protection_7290_persist_opt_in';

let memoryState = null;

function safeGetStorage(kind) {
  try {
    if (typeof window === 'undefined') return null;
    const store = kind === 'local' ? window.localStorage : window.sessionStorage;
    return store || null;
  } catch {
    return null;
  }
}

export function hasPersistenceOptIn() {
  const local = safeGetStorage('local');
  if (!local) return false;
  try {
    return local.getItem(CONSENT_KEY) === 'yes';
  } catch {
    return false;
  }
}

export function setPersistenceOptIn(optIn) {
  const local = safeGetStorage('local');
  if (!local) return { ok: false, error: 'Browser storage is unavailable in this environment.' };
  try {
    if (optIn) {
      local.setItem(CONSENT_KEY, 'yes');
    } else {
      local.removeItem(CONSENT_KEY);
      local.removeItem(STORAGE_KEY);
    }
    return { ok: true, optIn: Boolean(optIn) };
  } catch {
    return { ok: false, error: 'Unable to update storage preference.' };
  }
}

export function saveWorkspaceState(rawState) {
  const clean = stripDisallowedAndRedact({
    situation: rawState?.situation || 'missing_child_urgent',
    urgency: rawState?.urgency || 'immediate_danger',
    reporterRole: rawState?.reporterRole || 'parent_or_guardian',
    stateId: rawState?.stateId || 'maharashtra',
    checkedIds: Array.isArray(rawState?.checkedIds)
      ? rawState.checkedIds.filter((id) => typeof id === 'string')
      : [],
    language: rawState?.language === 'hi' ? 'hi' : 'en',
    discreetMode: Boolean(rawState?.discreetMode),
  });

  memoryState = clean;
  const serialized = JSON.stringify(clean);

  const session = safeGetStorage('session');
  if (session) {
    try {
      session.setItem(STORAGE_KEY, serialized);
    } catch {
      // Fallback already stored in memoryState.
    }
  }

  if (hasPersistenceOptIn()) {
    const local = safeGetStorage('local');
    if (local) {
      try {
        local.setItem(STORAGE_KEY, serialized);
      } catch {
        // Non-fatal; session/memory remain intact.
      }
    }
  }

  return { ok: true, state: clean };
}

export function loadWorkspaceState() {
  const session = safeGetStorage('session');
  if (session) {
    try {
      const raw = session.getItem(STORAGE_KEY);
      if (raw) {
        return { ok: true, source: 'session', state: stripDisallowedAndRedact(JSON.parse(raw)) };
      }
    } catch {
      // Fall through to local/memory.
    }
  }

  if (hasPersistenceOptIn()) {
    const local = safeGetStorage('local');
    if (local) {
      try {
        const raw = local.getItem(STORAGE_KEY);
        if (raw) {
          return { ok: true, source: 'local', state: stripDisallowedAndRedact(JSON.parse(raw)) };
        }
      } catch {
        // Fall through to memory.
      }
    }
  }

  if (memoryState) {
    return { ok: true, source: 'memory', state: stripDisallowedAndRedact(memoryState) };
  }

  return { ok: true, source: 'empty', state: null };
}

export function clearAllWorkspaceData() {
  memoryState = null;
  const session = safeGetStorage('session');
  if (session) {
    try {
      session.removeItem(STORAGE_KEY);
    } catch {
      // Ignore removal error.
    }
  }
  const local = safeGetStorage('local');
  if (local) {
    try {
      local.removeItem(STORAGE_KEY);
      local.removeItem(CONSENT_KEY);
    } catch {
      // Ignore removal error.
    }
  }
  return { ok: true };
}
