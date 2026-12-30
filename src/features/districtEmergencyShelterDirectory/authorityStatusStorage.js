/**
 * Browser-local state for the #8010 shelter status preview workflow.
 * This storage does not publish updates to another user or device.
 */

export const AUTHORITY_STATUS_STORAGE_KEY = 'chs_shelter_status_workflow_v1';
const MAX_PUBLICATIONS = 500;
const MAX_REPORTS = 200;
const MAX_AUDIT_EVENTS = 1000;

const emptyState = () => ({ publications: [], reports: [], auditEvents: [] });
let memoryState = emptyState();

function getBrowserStorage() {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function normaliseState(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  if (
    !Array.isArray(value.publications) ||
    !Array.isArray(value.reports) ||
    !Array.isArray(value.auditEvents)
  ) {
    return null;
  }
  return {
    publications: value.publications.slice(-MAX_PUBLICATIONS),
    reports: value.reports.slice(-MAX_REPORTS),
    auditEvents: value.auditEvents.slice(-MAX_AUDIT_EVENTS),
  };
}

export function loadAuthorityStatusState() {
  const storage = getBrowserStorage();
  if (!storage) {
    return { state: normaliseState(memoryState) || emptyState(), storageMode: 'memory', error: '' };
  }
  try {
    const raw = storage.getItem(AUTHORITY_STATUS_STORAGE_KEY);
    if (!raw) return { state: emptyState(), storageMode: 'browser_local', error: '' };
    const state = normaliseState(JSON.parse(raw));
    if (!state) {
      return {
        state: emptyState(),
        storageMode: 'browser_local',
        error: 'Saved preview data could not be read. Start a new local preview or clear this browser data.',
      };
    }
    return { state, storageMode: 'browser_local', error: '' };
  } catch {
    return {
      state: normaliseState(memoryState) || emptyState(),
      storageMode: 'memory',
      error: 'Browser storage is unavailable. Status updates can be previewed in memory only.',
    };
  }
}

export function saveAuthorityStatusState(nextState) {
  const state = normaliseState(nextState);
  if (!state) {
    return { saved: false, storageMode: 'unavailable', error: 'Status preview data is invalid.' };
  }
  memoryState = state;
  const storage = getBrowserStorage();
  if (!storage) return { saved: true, storageMode: 'memory', error: '' };
  try {
    storage.setItem(AUTHORITY_STATUS_STORAGE_KEY, JSON.stringify(state));
    return { saved: true, storageMode: 'browser_local', error: '' };
  } catch {
    return {
      saved: true,
      storageMode: 'memory',
      error: 'Browser storage is unavailable. The update is held in memory and will be lost when this page closes.',
    };
  }
}

export function clearAuthorityStatusStateForTests() {
  memoryState = emptyState();
  const storage = getBrowserStorage();
  try {
    storage?.removeItem(AUTHORITY_STATUS_STORAGE_KEY);
  } catch {
    // The in-memory state is cleared even when browser storage is locked.
  }
}
