/**
 * @file storage.js
 * @description Local storage helpers for the Street Vendor Certificate,
 * Town Vending Committee and Appeal Workflow (NSOC26 — Issue #3803).
 *
 * Non-adjudication: this module only persists procedural records. It does not
 * determine vending entitlement, grant approval, or file any application.
 */

// Storage key prefix for this workspace
export const STORAGE_KEY = 'chs_street_vendor_cert_tvc_appeal_v1';

/**
 * Load the saved workspace state from localStorage, or return defaults.
 */
export function loadSavedWorkspace() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    // Validate that the record has the expected shape
    if (!parsed || !parsed.recordId) return null;
    return parsed;
  } catch (e) {
    // Invalid JSON or other error — start fresh
    return null;
  }
}

/**
 * Save the current workspace state to localStorage.
 * Returns true if saved successfully, false otherwise.
 */
export function saveWorkspace(caseRecord, language) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    const state = {
      recordId: caseRecord.recordId || `record-${Date.now()}`,
      activeCase: caseRecord,
      savedAt: new Date().toISOString(),
      language,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (e) {
    // Quota exceeded or other error
    return false;
  }
}

/**
 * Clear the saved workspace from localStorage.
 */
export function clearWorkspace() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(STORAGE_KEY);
  } catch (e) {
    // Ignore errors
  }
}