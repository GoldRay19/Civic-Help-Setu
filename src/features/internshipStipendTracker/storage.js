/**
 * SSR-safe browser draft storage with corrupted-data fallback and memory backup
 * for the Internship Stipend Evidence Tracker (#6095).
 */

export const STORAGE_KEY = 'chs_internship_stipend_evidence_tracker_v1';

let memoryBackup = null;

function getLocalStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Loads and parses a saved local draft. Returns { state, recovered, error }.
 */
export function loadTrackerDraft() {
  const storage = getLocalStorage();
  if (!storage) {
    return { state: memoryBackup, recovered: Boolean(memoryBackup), error: null };
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return { state: null, recovered: false, error: null };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        state: null,
        recovered: false,
        error: 'Saved draft format was unreadable and was ignored.',
      };
    }
    return { state: parsed, recovered: true, error: null };
  } catch {
    return {
      state: memoryBackup,
      recovered: Boolean(memoryBackup),
      error: 'Saved browser draft could not be parsed. Starting with a clean session.',
    };
  }
}

/**
 * Saves draft locally. Returns { ok, error }.
 */
export function saveTrackerDraft(state) {
  memoryBackup = state;
  const storage = getLocalStorage();
  if (!storage) {
    return { ok: false, error: 'Browser storage unavailable; draft kept in memory only.' };
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return { ok: true, error: null };
  } catch {
    return {
      ok: false,
      error: 'Could not save draft to browser storage (quota or privacy mode). Download a backup summary instead.',
    };
  }
}

/**
 * Removes saved local draft from browser storage and memory backup.
 */
export function clearTrackerDraft() {
  memoryBackup = null;
  const storage = getLocalStorage();
  if (!storage) return true;
  try {
    storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
