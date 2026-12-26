/**
 * SSR-safe localStorage wrapper strictly for local-only unverified missing-document report drafts.
 * Drafts never overwrite official records and are never transmitted to any server.
 */

export const STORAGE_KEY = 'civic_setu_crematorium_compliance_dir_v1';

export function loadDraftReports() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) => item && typeof item === 'object' && item.layer === 'local_draft'
    );
  } catch {
    return [];
  }
}

export function saveDraftReports(reports) {
  if (typeof window === 'undefined' || !window.localStorage) {
    return false;
  }
  try {
    const safeList = Array.isArray(reports)
      ? reports.filter((item) => item && item.layer === 'local_draft')
      : [];
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(safeList));
    return true;
  } catch {
    return false;
  }
}

export function clearDraftReports() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return false;
  }
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
