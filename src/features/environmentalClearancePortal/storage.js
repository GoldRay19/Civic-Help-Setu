const STORAGE_KEY = 'civic-help-setu:ecp-portal:v1';

let memoryStore = null;

export function createEmptyWorkspaceState() {
  return {
    ocrCorrections: [],
    editorialDecisions: {},
    brokenLinkReports: [],
    savedCitationIds: [],
  };
}

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Fall back to in-memory store when storage is unavailable or denied.
  }
  return null;
}

export function loadWorkspaceState() {
  const storage = getStorage();
  if (!storage) {
    return memoryStore ? { ...createEmptyWorkspaceState(), ...memoryStore } : createEmptyWorkspaceState();
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyWorkspaceState();
    const parsed = JSON.parse(raw);
    return {
      ocrCorrections: Array.isArray(parsed.ocrCorrections) ? parsed.ocrCorrections : [],
      editorialDecisions:
        parsed.editorialDecisions && typeof parsed.editorialDecisions === 'object'
          ? parsed.editorialDecisions
          : {},
      brokenLinkReports: Array.isArray(parsed.brokenLinkReports) ? parsed.brokenLinkReports : [],
      savedCitationIds: Array.isArray(parsed.savedCitationIds) ? parsed.savedCitationIds : [],
    };
  } catch {
    return createEmptyWorkspaceState();
  }
}

export function saveWorkspaceState(state) {
  const safeState = {
    ocrCorrections: Array.isArray(state?.ocrCorrections) ? state.ocrCorrections : [],
    editorialDecisions:
      state?.editorialDecisions && typeof state.editorialDecisions === 'object'
        ? state.editorialDecisions
        : {},
    brokenLinkReports: Array.isArray(state?.brokenLinkReports) ? state.brokenLinkReports : [],
    savedCitationIds: Array.isArray(state?.savedCitationIds) ? state.savedCitationIds : [],
  };
  memoryStore = safeState;
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(safeState));
    return true;
  } catch {
    return false;
  }
}

export function clearWorkspaceState() {
  memoryStore = createEmptyWorkspaceState();
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in restricted browser contexts.
  }
}
