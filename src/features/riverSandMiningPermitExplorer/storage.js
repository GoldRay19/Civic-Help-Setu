export const STORAGE_KEY = 'civic_setu_river_sand_mining_explorer_v1';

const DEFAULT_STATE = Object.freeze({
  observations: [],
  checklistState: {},
  reviewNotes: {},
});

function hasStorage() {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function loadLocalState() {
  if (!hasStorage()) {
    return {
      observations: [],
      checklistState: {},
      reviewNotes: {},
    };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        observations: [],
        checklistState: {},
        reviewNotes: {},
      };
    }
    const parsed = JSON.parse(raw);
    return {
      observations: Array.isArray(parsed?.observations) ? parsed.observations : [],
      checklistState:
        parsed?.checklistState && typeof parsed.checklistState === 'object'
          ? parsed.checklistState
          : {},
      reviewNotes:
        parsed?.reviewNotes && typeof parsed.reviewNotes === 'object'
          ? parsed.reviewNotes
          : {},
    };
  } catch {
    return {
      observations: [],
      checklistState: {},
      reviewNotes: {},
    };
  }
}

export function saveLocalState(state) {
  if (!hasStorage()) return false;
  try {
    const payload = {
      observations: Array.isArray(state?.observations) ? state.observations : [],
      checklistState:
        state?.checklistState && typeof state.checklistState === 'object'
          ? state.checklistState
          : DEFAULT_STATE.checklistState,
      reviewNotes:
        state?.reviewNotes && typeof state.reviewNotes === 'object'
          ? state.reviewNotes
          : DEFAULT_STATE.reviewNotes,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function resetLocalState() {
  if (!hasStorage()) return false;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
