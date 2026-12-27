/**
 * SSR-safe localStorage persistence for locally drafted signage/accessibility
 * reports and preferred UI language (#6212).
 *
 * Nothing stored here is transmitted to any external server.
 */

export const STORAGE_KEY = 'civic_setu_monument_conservation_tracker_v1';

const DEFAULT_STATE = {
  language: 'en',
  reports: [],
};

function canUseStorage() {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function loadTrackerState() {
  if (!canUseStorage()) return { ...DEFAULT_STATE };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_STATE };
    return {
      language: typeof parsed.language === 'string' ? parsed.language : 'en',
      reports: Array.isArray(parsed.reports) ? parsed.reports : [],
    };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

export function saveTrackerState(state) {
  if (!canUseStorage()) return false;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        language: state?.language || 'en',
        reports: Array.isArray(state?.reports) ? state.reports : [],
      }),
    );
    return true;
  } catch {
    return false;
  }
}

export function clearTrackerState() {
  if (!canUseStorage()) return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}
