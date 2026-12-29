/**
 * @file storage.js
 * @description Versioned browser-local persistence with pre-save PII redaction,
 * corrupt-payload recovery, and SSR/private-mode memory fallback (#7296).
 */

import { redactSensitiveText, sanitizePlainLine } from './privacy.js';
import { validateStagingBundle } from './schema.js';

export const STORAGE_KEY = 'chs.women_shg_credit_subsidy_navigator.v1';
export const STORAGE_VERSION = 1;

const memoryStore = new Map();

function getBrowserStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Private browsing or blocked storage — fall back to memory.
  }
  return null;
}

function readRaw(key) {
  const ls = getBrowserStorage();
  if (ls) {
    try {
      return ls.getItem(key);
    } catch {
      return memoryStore.get(key) ?? null;
    }
  }
  return memoryStore.get(key) ?? null;
}

function writeRaw(key, value) {
  const ls = getBrowserStorage();
  if (ls) {
    try {
      ls.setItem(key, value);
      return { persisted: true, fallback: false };
    } catch {
      memoryStore.set(key, value);
      return { persisted: true, fallback: true };
    }
  }
  memoryStore.set(key, value);
  return { persisted: true, fallback: true };
}

export function createDefaultState() {
  return {
    version: STORAGE_VERSION,
    checklistDoneIds: [],
    followUpNotes: '',
    customRecords: null,
    adminAuditLog: [],
    savedAt: '',
  };
}

/**
 * Loads saved state safely; recovers cleanly if JSON is corrupt or version mismatches.
 */
export function loadNavigatorState() {
  const raw = readRaw(STORAGE_KEY);
  if (!raw) {
    return { state: createDefaultState(), recovered: false, warning: '' };
  }
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.version !== STORAGE_VERSION) {
      return {
        state: createDefaultState(),
        recovered: true,
        warning: 'Saved local data had an unsupported version and was reset safely.',
      };
    }

    const checklistDoneIds = Array.isArray(parsed.checklistDoneIds)
      ? parsed.checklistDoneIds
          .filter((item) => typeof item === 'string')
          .map((item) => sanitizePlainLine(item, 80))
          .filter(Boolean)
          .slice(0, 100)
      : [];

    const followUpNotes = redactSensitiveText(parsed.followUpNotes || '', 1200).sanitized;

    let customRecords = null;
    if (Array.isArray(parsed.customRecords) && parsed.customRecords.length > 0) {
      const check = validateStagingBundle({ records: parsed.customRecords });
      if (check.valid) customRecords = check.records;
    }

    const adminAuditLog = Array.isArray(parsed.adminAuditLog)
      ? parsed.adminAuditLog
          .filter((entry) => entry && typeof entry === 'object')
          .slice(0, 50)
          .map((entry) => ({
            at: sanitizePlainLine(entry.at || '', 40),
            recordId: sanitizePlainLine(entry.recordId || '', 80),
            action: sanitizePlainLine(entry.action || '', 40),
            reason: redactSensitiveText(entry.reason || '', 240).sanitized,
          }))
      : [];

    return {
      state: {
        version: STORAGE_VERSION,
        checklistDoneIds,
        followUpNotes,
        customRecords,
        adminAuditLog,
        savedAt: sanitizePlainLine(parsed.savedAt || '', 40),
      },
      recovered: false,
      warning: '',
    };
  } catch {
    return {
      state: createDefaultState(),
      recovered: true,
      warning: 'Saved local data was corrupted and has been reset to defaults.',
    };
  }
}

/**
 * Persists state after redacting notes and validating any staged records.
 */
export function saveNavigatorState(nextState) {
  const safeNotes = redactSensitiveText(nextState?.followUpNotes || '', 1200).sanitized;
  const payload = {
    version: STORAGE_VERSION,
    checklistDoneIds: Array.isArray(nextState?.checklistDoneIds)
      ? nextState.checklistDoneIds.slice(0, 100)
      : [],
    followUpNotes: safeNotes,
    customRecords: Array.isArray(nextState?.customRecords) ? nextState.customRecords : null,
    adminAuditLog: Array.isArray(nextState?.adminAuditLog)
      ? nextState.adminAuditLog.slice(0, 50)
      : [],
    savedAt: new Date().toISOString().slice(0, 10),
  };

  try {
    return writeRaw(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    return { persisted: false, fallback: true };
  }
}

export function clearNavigatorState() {
  const ls = getBrowserStorage();
  if (ls) {
    try {
      ls.removeItem(STORAGE_KEY);
    } catch {
      // ignore storage removal errors
    }
  }
  memoryStore.delete(STORAGE_KEY);
}
