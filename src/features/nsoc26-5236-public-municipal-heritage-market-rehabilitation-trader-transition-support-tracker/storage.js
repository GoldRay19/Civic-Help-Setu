/**
 * @file storage.js
 * @description Local storage utilities for persisting heritage market
 * rehabilitation and trader transition tracker workspace data.
 *
 * Non-determination policy: this module only persists raw record data.
 * It does not interpret, validate, or adjudicate any trader entitlement,
 * compensation eligibility, or notice validity.
 */

import {
  WORKSPACE_SCHEMA_VERSION,
  WORKSPACE_CATALOG_VERSION,
  LAST_VERIFIED_DATE,
} from './catalog.js';

/**
 * Load the saved workspace state from localStorage.
 * Returns the parsed saved state or a default empty state.
 */
export function loadSavedWorkspace() {
  try {
    if (typeof window === 'undefined') return null;

    const saved = window.localStorage.getItem('heritage_market_rehab_workspace');
    if (!saved) return null;

    const parsed = JSON.parse(saved);

    // Validate schema version; if mismatched, treat as stale
    if (parsed.schemaVersion && parsed.schemaVersion !== WORKSPACE_SCHEMA_VERSION) {
      // Optionally: warn user or reset; here we just accept it with a note
      console.warn(
        `Workspace schema version mismatch: saved=${parsed.schemaVersion}, current=${WORKSPACE_SCHEMA_VERSION}`
      );
    }

    return parsed;
  } catch (e) {
    console.error('Failed to load saved workspace:', e);
    return null;
  }
}

/**
 * Save the workspace state to localStorage.
 * Only saves the essential fields; does not include UI transient state.
 */
export function saveWorkspace(caseRecord, language) {
  try {
    if (typeof window === 'undefined') return;

    const data = {
      schemaVersion: WORKSPACE_SCHEMA_VERSION,
      catalogVersion: WORKSPACE_CATALOG_VERSION,
      lastVerifiedDate: LAST_VERIFIED_DATE,
      language,
      activeCase: caseRecord,
      savedAt: new Date().toISOString(),
    };

    window.localStorage.setItem(
      'heritage_market_rehab_workspace',
      JSON.stringify(data)
    );
  } catch (e) {
    console.error('Failed to save workspace:', e);
  }
}

/**
 * Clear the saved workspace from localStorage.
 */
export function clearWorkspace() {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.removeItem('heritage_market_rehab_workspace');
  } catch (e) {
    console.error('Failed to clear workspace:', e);
  }
}