import { STORAGE_KEY, SCHEMA_VERSION } from './models.js';

/**
 * Load workspace state from localStorage for a given record ID.
 * @param {string} recordId
 * @returns {object|null} the loaded state or null if not found
 */
export function loadWorkspaceState(recordId) {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY}_${recordId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    // Verify schema version
    if (parsed.schemaVersion !== SCHEMA_VERSION) {
      // Legacy or unsupported version – discard and return null
      console.warn(`Workspace state for ${recordId} has incompatible schema version ${parsed.schemaVersion}`);
      return null;
    }
    return parsed;
  } catch (e) {
    console.error(`Failed to load workspace state for ${recordId}:`, e);
    return null;
  }
}

/**
 * Save workspace state to localStorage for a given record ID.
 * @param {string} recordId
 * @param {object} state the state object to persist
 */
export function saveWorkspaceState(recordId, state) {
  try {
    const data = {
      ...state,
      schemaVersion: SCHEMA_VERSION,
    };
    localStorage.setItem(`${STORAGE_KEY}_${recordId}`, JSON.stringify(data));
  } catch (e) {
    console.error(`Failed to save workspace state for ${recordId}:`, e);
  }
}

/**
 * Remove workspace state for a given record ID (e.g., on record deletion or cleanup).
 * @param {string} recordId
 */
export function removeWorkspaceState(recordId) {
  try {
    localStorage.removeItem(`${STORAGE_KEY}_${recordId}`);
  } catch (e) {
    console.error(`Failed to remove workspace state for ${recordId}:`, e);
  }
}

/**
 * List all record IDs that have saved workspace states.
 * @returns {string[]} array of record IDs
 */
export function listSavedWorkspaces() {
  const keys = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(STORAGE_KEY)) {
        keys.push(key.replace(STORAGE_KEY + '_', ''));
      }
    }
  } catch (e) {
    console.error('Failed to list saved workspaces:', e);
  }
  return keys;
}

/**
 * Clear all saved workspace states.
 */
export function clearAllWorkspaces() {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(STORAGE_KEY)) {
        localStorage.removeItem(key);
      }
    }
  } catch (e) {
    console.error('Failed to clear all workspaces:', e);
  }
}