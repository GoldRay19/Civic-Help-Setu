/**
 * @file storage.js
 * @description Safe localStorage persistence with automatic in-memory fallback
 * (SSR, private mode, quota or security errors). Every read/write is re-sanitized.
 */

import { STORAGE_KEY } from './schema.js';
import { sanitizeCheckedItems, sanitizeReportsList } from './privacy.js';

let memoryFallback = createEmptyState();

export function createEmptyState() {
  return {
    checkedIds: [],
    reports: [],
  };
}

function normalizeState(raw) {
  if (!raw || typeof raw !== 'object') return createEmptyState();
  return {
    checkedIds: sanitizeCheckedItems(raw.checkedIds),
    reports: sanitizeReportsList(raw.reports),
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

export function loadWorkspaceState() {
  const storage = getStorage();
  if (!storage) {
    return { state: normalizeState(memoryFallback), mode: 'memory', recovered: false };
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { state: createEmptyState(), mode: 'localStorage', recovered: false };
    const parsed = JSON.parse(raw);
    return { state: normalizeState(parsed), mode: 'localStorage', recovered: false };
  } catch {
    return { state: normalizeState(memoryFallback), mode: 'memory', recovered: true };
  }
}

export function saveWorkspaceState(nextState) {
  const clean = normalizeState(nextState);
  memoryFallback = clean;
  const storage = getStorage();
  if (!storage) {
    return { state: clean, mode: 'memory' };
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(clean));
    return { state: clean, mode: 'localStorage' };
  } catch {
    return { state: clean, mode: 'memory' };
  }
}

export function clearWorkspaceState() {
  memoryFallback = createEmptyState();
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage access errors
    }
  }
  return { state: createEmptyState(), mode: storage ? 'localStorage' : 'memory' };
}
