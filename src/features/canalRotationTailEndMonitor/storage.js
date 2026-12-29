/**
 * @file storage.js
 * @description Offline-first, privacy-scrubbed browser-local storage for the
 * Canal Rotation Schedule & Tail-End Water Access Monitor (#6447).
 * Falls back cleanly to memory when localStorage is blocked or throws.
 */

import { sanitizeComplaintForStorage } from './privacy.js';
import { MAX_LOCAL_COMPLAINTS, SCHEMA_VERSION, STORAGE_KEY } from './schema.js';

let memoryFallback = null;

function createEmptyState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    selectedState: 'ALL',
    selectedSeason: 'all',
    selectedDepartment: 'all',
    completedStepIds: [],
    complaints: [],
  };
}

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function normalizeState(raw) {
  const base = createEmptyState();
  if (!raw || typeof raw !== 'object') return base;
  const complaints = Array.isArray(raw.complaints)
    ? raw.complaints
        .filter((item) => item && typeof item === 'object' && item.id && item.summary)
        .slice(0, MAX_LOCAL_COMPLAINTS)
        .map((item) => sanitizeComplaintForStorage(item).sanitizedEntry)
    : [];
  const completedStepIds = Array.isArray(raw.completedStepIds)
    ? Array.from(new Set(raw.completedStepIds.filter((id) => typeof id === 'string')))
    : [];

  return {
    schemaVersion: SCHEMA_VERSION,
    selectedState: typeof raw.selectedState === 'string' ? raw.selectedState : 'ALL',
    selectedSeason: typeof raw.selectedSeason === 'string' ? raw.selectedSeason : 'all',
    selectedDepartment: typeof raw.selectedDepartment === 'string' ? raw.selectedDepartment : 'all',
    completedStepIds,
    complaints,
  };
}

export function loadMonitorState() {
  const storage = getStorage();
  if (!storage) {
    return {
      state: normalizeState(memoryFallback),
      storageMode: 'memory',
      recoveredFromCorrupt: false,
    };
  }
  try {
    const rawText = storage.getItem(STORAGE_KEY);
    if (!rawText) {
      return { state: createEmptyState(), storageMode: 'localStorage', recoveredFromCorrupt: false };
    }
    const parsed = JSON.parse(rawText);
    return {
      state: normalizeState(parsed),
      storageMode: 'localStorage',
      recoveredFromCorrupt: false,
    };
  } catch {
    return {
      state: createEmptyState(),
      storageMode: 'localStorage',
      recoveredFromCorrupt: true,
    };
  }
}

export function saveMonitorState(nextState) {
  const clean = normalizeState(nextState);
  const storage = getStorage();
  if (!storage) {
    memoryFallback = clean;
    return { saved: true, storageMode: 'memory' };
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(clean));
    return { saved: true, storageMode: 'localStorage' };
  } catch {
    memoryFallback = clean;
    return { saved: false, storageMode: 'memory' };
  }
}

export function clearMonitorState() {
  memoryFallback = null;
  const storage = getStorage();
  if (!storage) return { cleared: true, storageMode: 'memory' };
  try {
    storage.removeItem(STORAGE_KEY);
    return { cleared: true, storageMode: 'localStorage' };
  } catch {
    return { cleared: false, storageMode: 'memory' };
  }
}
