/**
 * @file storage.js
 * @description Local browser storage wrapper for user-submitted citizen
 * observations, outdated-record reports, and editor state (#5511).
 * Safe on SSR (no window/localStorage crash).
 */

export const STORAGE_KEY = 'civic_setu_municipal_park_closure_tracker_v1';

export function loadTrackerState(defaults) {
  if (typeof window === 'undefined' || !window.localStorage) {
    return {
      records: defaults.records,
      outdatedReports: defaults.outdatedReports,
      auditLog: defaults.auditLog,
    };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        records: defaults.records,
        outdatedReports: defaults.outdatedReports,
        auditLog: defaults.auditLog,
      };
    }
    const parsed = JSON.parse(raw);
    return {
      records: Array.isArray(parsed.records) ? parsed.records : defaults.records,
      outdatedReports: Array.isArray(parsed.outdatedReports)
        ? parsed.outdatedReports
        : defaults.outdatedReports,
      auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : defaults.auditLog,
    };
  } catch {
    return {
      records: defaults.records,
      outdatedReports: defaults.outdatedReports,
      auditLog: defaults.auditLog,
    };
  }
}

export function saveTrackerState(state) {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        records: state.records,
        outdatedReports: state.outdatedReports,
        auditLog: state.auditLog,
      }),
    );
    return true;
  } catch {
    return false;
  }
}

export function clearTrackerState() {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
