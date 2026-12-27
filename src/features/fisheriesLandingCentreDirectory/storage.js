/**
 * SSR-safe localStorage persistence for steward edits and local issue drafts.
 * Data never leaves the user's browser.
 */

export const STORAGE_KEY = 'civic_setu_fisheries_landing_centre_directory_v1';

function canUseStorage() {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function loadDirectoryState() {
  if (!canUseStorage()) return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      centres: Array.isArray(parsed.centres) ? parsed.centres : null,
      issueReports: Array.isArray(parsed.issueReports) ? parsed.issueReports : [],
    };
  } catch {
    return null;
  }
}

export function saveDirectoryState(state) {
  if (!canUseStorage()) return false;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        centres: Array.isArray(state?.centres) ? state.centres : [],
        issueReports: Array.isArray(state?.issueReports) ? state.issueReports : [],
        savedAt: new Date().toISOString(),
      })
    );
    return true;
  } catch {
    return false;
  }
}

export function resetDirectoryState() {
  if (!canUseStorage()) return false;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
