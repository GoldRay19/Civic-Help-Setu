/**
 * @file storage.js
 * @description Offline-first localStorage persistence with automatic pre-save redaction and
 * safe in-memory fallback for SSR / restricted browser contexts (#7302).
 */

import { sanitizeAndRedactText } from './privacy.js';

const STORAGE_KEY = 'chs.heScholarshipHub.v1';
const memoryFallback = new Map();

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probeKey = `${STORAGE_KEY}.__probe`;
      window.localStorage.setItem(probeKey, '1');
      window.localStorage.removeItem(probeKey);
      return window.localStorage;
    }
  } catch {
    // Fall through to in-memory fallback
  }
  return null;
}

const DEFAULT_STATE = Object.freeze({
  checkedIds: {},
  followUpLogs: [],
  gapReports: [],
  adminOverrides: {},
  auditLog: [],
  draftNote: '',
});

/**
 * Loads saved state defensively and sanitizes text fields.
 *
 * @returns {typeof DEFAULT_STATE}
 */
export function loadHubState() {
  try {
    const store = getStorage();
    const raw = store ? store.getItem(STORAGE_KEY) : memoryFallback.get(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_STATE };
    return {
      checkedIds: parsed.checkedIds && typeof parsed.checkedIds === 'object' ? parsed.checkedIds : {},
      followUpLogs: Array.isArray(parsed.followUpLogs) ? parsed.followUpLogs : [],
      gapReports: Array.isArray(parsed.gapReports) ? parsed.gapReports : [],
      adminOverrides: parsed.adminOverrides && typeof parsed.adminOverrides === 'object' ? parsed.adminOverrides : {},
      auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : [],
      draftNote: sanitizeAndRedactText(parsed.draftNote || '', { max: 500, multiline: true }),
    };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

/**
 * Saves hub state after redacting free-text fields.
 *
 * @param {Record<string, any>} nextState
 * @returns {boolean}
 */
export function saveHubState(nextState) {
  try {
    const sanitized = {
      checkedIds: nextState.checkedIds || {},
      followUpLogs: (nextState.followUpLogs || []).map((entry) => ({
        ...entry,
        maskedRef: sanitizeAndRedactText(entry.maskedRef || '', { max: 48, multiline: false }),
        note: sanitizeAndRedactText(entry.note || '', { max: 400, multiline: true }),
      })),
      gapReports: (nextState.gapReports || []).map((rep) => ({
        ...rep,
        summary: sanitizeAndRedactText(rep.summary || '', { max: 600, multiline: true }),
      })),
      adminOverrides: nextState.adminOverrides || {},
      auditLog: (nextState.auditLog || []).slice(0, 100),
      draftNote: sanitizeAndRedactText(nextState.draftNote || '', { max: 500, multiline: true }),
    };

    const serialized = JSON.stringify(sanitized);
    const store = getStorage();
    if (store) {
      store.setItem(STORAGE_KEY, serialized);
    } else {
      memoryFallback.set(STORAGE_KEY, serialized);
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Clears saved hub state (used by user reset or tests).
 */
export function clearHubState() {
  try {
    const store = getStorage();
    if (store) {
      store.removeItem(STORAGE_KEY);
    }
    memoryFallback.delete(STORAGE_KEY);
  } catch {
    memoryFallback.delete(STORAGE_KEY);
  }
}
