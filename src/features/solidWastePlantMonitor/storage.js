/**
 * @file storage.js
 * @description Offline-first local draft storage with automatic pre-save redaction
 * and safe in-memory fallback when localStorage is unavailable or blocked (#6477).
 */

import { redactSwmInput, safeHttpUrl } from './privacy.js';

export const DRAFT_STORAGE_KEY = 'chs_swm_plant_monitor_draft_v1';

const memoryFallback = new Map();

function getStorageAdapter() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function createEmptyDraft() {
  return {
    state: 'Maharashtra',
    district: 'Pune',
    facilityLabel: '',
    reportingPeriod: 'FY 2026-27 Q2 (Jul–Sep 2026)',
    issueType: 'missing_disclosure',
    officialReferenceUrl: '',
    summary: '',
    savedAt: null,
  };
}

/**
 * Sanitizes and redacts every string field before saving locally.
 * @param {object} draft
 * @returns {object}
 */
export function sanitizeDraftForStorage(draft) {
  const base = { ...createEmptyDraft(), ...(draft || {}) };
  return {
    state: redactSwmInput(base.state, { max: 80, multiline: false }),
    district: redactSwmInput(base.district, { max: 80, multiline: false }),
    facilityLabel: redactSwmInput(base.facilityLabel, { max: 140, multiline: false }),
    reportingPeriod: redactSwmInput(base.reportingPeriod, { max: 100, multiline: false }),
    issueType: redactSwmInput(base.issueType, { max: 80, multiline: false }),
    officialReferenceUrl: safeHttpUrl(base.officialReferenceUrl),
    summary: redactSwmInput(base.summary, { max: 1200, multiline: true }),
    savedAt: typeof base.savedAt === 'string' ? base.savedAt.slice(0, 32) : null,
  };
}

export function saveDraft(draft) {
  const sanitized = sanitizeDraftForStorage({
    ...draft,
    savedAt: new Date().toISOString().slice(0, 10),
  });
  const payload = JSON.stringify(sanitized);
  const store = getStorageAdapter();
  try {
    if (store) {
      store.setItem(DRAFT_STORAGE_KEY, payload);
      return { ok: true, mode: 'localStorage', draft: sanitized };
    }
  } catch {
    // Fall through to in-memory fallback
  }
  memoryFallback.set(DRAFT_STORAGE_KEY, payload);
  return { ok: true, mode: 'memory', draft: sanitized };
}

export function loadDraft() {
  const store = getStorageAdapter();
  let raw;
  try {
    raw = store ? store.getItem(DRAFT_STORAGE_KEY) : memoryFallback.get(DRAFT_STORAGE_KEY);
  } catch {
    raw = memoryFallback.get(DRAFT_STORAGE_KEY);
  }
  if (!raw) return createEmptyDraft();
  try {
    return sanitizeDraftForStorage(JSON.parse(raw));
  } catch {
    return createEmptyDraft();
  }
}

export function clearDraft() {
  const store = getStorageAdapter();
  try {
    if (store) store.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
  memoryFallback.delete(DRAFT_STORAGE_KEY);
}
