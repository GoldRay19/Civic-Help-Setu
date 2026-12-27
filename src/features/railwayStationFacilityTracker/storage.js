/**
 * @file storage.js
 * @description SSR-safe localStorage persistence for draft recovery, checklist
 * progress, user-entered evidence chronology, and reviewer notes (#6105).
 */

export const STORAGE_KEY = 'civic_setu_railway_station_facility_tracker_v1';

export function createEmptyDraft() {
  return {
    facilityCategory: 'lifts',
    jurisdictionLevel: 'agency',
    zoneOrDivision: '',
    stationName: '',
    platformOrArea: '',
    observedDate: '',
    issueSummary: '',
    officialReferenceId: '',
  };
}

export function loadTrackerState(defaults) {
  const fallback = {
    draft: createEmptyDraft(),
    savedDraftAt: null,
    checkedEvidenceIds: [],
    userNotes: [],
    reviewerNotes: defaults?.reviewerNotes || {},
    statusOverrides: {},
    auditLog: defaults?.auditLog || [],
    outdatedFlags: [],
  };

  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      draft: parsed.draft && typeof parsed.draft === 'object'
        ? { ...createEmptyDraft(), ...parsed.draft }
        : fallback.draft,
      savedDraftAt: typeof parsed.savedDraftAt === 'string' ? parsed.savedDraftAt : null,
      checkedEvidenceIds: Array.isArray(parsed.checkedEvidenceIds)
        ? parsed.checkedEvidenceIds
        : [],
      userNotes: Array.isArray(parsed.userNotes) ? parsed.userNotes : [],
      reviewerNotes: parsed.reviewerNotes && typeof parsed.reviewerNotes === 'object'
        ? parsed.reviewerNotes
        : fallback.reviewerNotes,
      statusOverrides: parsed.statusOverrides && typeof parsed.statusOverrides === 'object'
        ? parsed.statusOverrides
        : {},
      auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : fallback.auditLog,
      outdatedFlags: Array.isArray(parsed.outdatedFlags) ? parsed.outdatedFlags : [],
    };
  } catch {
    return fallback;
  }
}

export function saveTrackerState(state) {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        draft: state.draft,
        savedDraftAt: state.savedDraftAt || null,
        checkedEvidenceIds: state.checkedEvidenceIds,
        userNotes: state.userNotes,
        reviewerNotes: state.reviewerNotes,
        statusOverrides: state.statusOverrides,
        auditLog: state.auditLog,
        outdatedFlags: state.outdatedFlags,
      }),
    );
    return true;
  } catch {
    return false;
  }
}

export function clearTrackerStorage() {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
