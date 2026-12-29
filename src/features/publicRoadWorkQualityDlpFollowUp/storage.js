/**
 * @file storage.js
 * @description Safe localStorage persistence with automatic in-memory fallback
 * for SSR, private browsing, or restricted storage environments. Every loaded
 * and saved item is re-sanitized to prevent PII or forbidden-key leakage.
 */

import { MAX_CORRECTION_DRAFTS, MAX_TRACKER_ENTRIES, STORAGE_KEY } from './schema.js';
import { sanitizeCorrectionDraft, sanitizeTrackerEntry } from './privacy.js';

let memoryFallback = createEmptyState();

export function createEmptyState() {
  return {
    checkedDocs: [],
    entries: [],
    correctionDrafts: [],
  };
}

function normalizeState(raw) {
  if (!raw || typeof raw !== 'object') return createEmptyState();
  const checkedDocs = Array.isArray(raw.checkedDocs)
    ? Array.from(
        new Set(raw.checkedDocs.filter((id) => typeof id === 'string' && id.length <= 80)),
      ).slice(0, 60)
    : [];

  const entries = Array.isArray(raw.entries)
    ? raw.entries
        .map((item) => sanitizeTrackerEntry(item))
        .filter(Boolean)
        .slice(0, MAX_TRACKER_ENTRIES)
    : [];

  const correctionDrafts = Array.isArray(raw.correctionDrafts)
    ? raw.correctionDrafts
        .map((item) => sanitizeCorrectionDraft(item))
        .filter(Boolean)
        .slice(0, MAX_CORRECTION_DRAFTS)
    : [];

  return { checkedDocs, entries, correctionDrafts };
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
    return { state: normalizeState(memoryFallback), mode: 'memory' };
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { state: createEmptyState(), mode: 'localStorage' };
    const parsed = JSON.parse(raw);
    return { state: normalizeState(parsed), mode: 'localStorage' };
  } catch {
    return { state: normalizeState(memoryFallback), mode: 'memory' };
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
      // Ignore storage access restrictions
    }
  }
  return { state: createEmptyState(), mode: storage ? 'localStorage' : 'memory' };
}
