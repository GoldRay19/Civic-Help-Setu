/**
 * @file storage.js
 * @description Local storage utilities for persisting tracker state,
 * preferences, and correction reports across sessions. Adapted from
 * statePublicHousingTracker (#5458) for the Public Housing Allotment
 * Waiting List, Draw Result and Refund Reconciliation Explorer (#6458).
 */

export function loadTrackerState(storageKey = 'default') {
  try {
    const stored = localStorage.getItem(storageKey);
    if (!stored) return { state: null, storageMode: 'none' };
    const parsed = JSON.parse(stored);
    return {
      state: parsed,
      storageMode: 'local',
    };
  } catch {
    return { state: null, storageMode: 'error' };
  }
}

export function saveTrackerState(storageKey = 'default', state) {
  try {
    const serializable = {
      records: state.records,
      checklist: state.checklist,
      correctionReports: state.correctionReports,
    };
    localStorage.setItem(storageKey, JSON.stringify(serializable));
    return { storageMode: 'local' };
  } catch {
    return { storageMode: 'error' };
  }
}

export function clearTrackerState(storageKey = 'default') {
  try {
    localStorage.removeItem(storageKey);
    return true;
  } catch {
    return false;
  }
}