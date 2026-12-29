/**
 * @file storage.js
 * @description Offline-first local draft & correction-report persistence with
 * automatic pre-save redaction and safe in-memory fallback when localStorage
 * is unavailable or throws.
 */

import { redactCorrectionReport, redactWorkflowDraft } from './privacy.js';

const DRAFT_PREFIX = 'chs_park_tree_biodiversity_draft_v1_';
const REPORT_PREFIX = 'chs_park_tree_biodiversity_report_v1_';
const memoryFallback = new Map();

function normalizeScope(scope = 'default') {
  return String(scope || 'default').replace(/[^a-zA-Z0-9_-]/g, '_');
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

export function saveWorkflowDraft(draft, scope = 'default') {
  const { draft: safeDraft, redactedFields } = redactWorkflowDraft(draft);
  const payload = {
    version: 1,
    officialStatus: 'local_draft_unverified',
    savedAt: new Date().toISOString().slice(0, 10),
    draft: safeDraft,
  };
  const key = `${DRAFT_PREFIX}${normalizeScope(scope)}`;
  const storage = getStorage();

  if (storage) {
    try {
      storage.setItem(key, JSON.stringify(payload));
      return { saved: true, storageMode: 'localStorage', redactedFields, payload };
    } catch {
      memoryFallback.set(key, payload);
      return { saved: true, storageMode: 'memory', redactedFields, payload };
    }
  }

  memoryFallback.set(key, payload);
  return { saved: true, storageMode: 'memory', redactedFields, payload };
}

export function loadWorkflowDraft(scope = 'default') {
  const key = `${DRAFT_PREFIX}${normalizeScope(scope)}`;
  const storage = getStorage();
  if (storage) {
    try {
      const raw = storage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.draft && typeof parsed.draft === 'object') {
          return {
            ...parsed,
            draft: redactWorkflowDraft(parsed.draft).draft,
          };
        }
      }
    } catch {
      return null;
    }
  }
  return memoryFallback.get(key) || null;
}

export function clearWorkflowDraft(scope = 'default') {
  const key = `${DRAFT_PREFIX}${normalizeScope(scope)}`;
  memoryFallback.delete(key);
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(key);
    } catch {
      // Ignore storage access failures in private/restricted contexts
    }
  }
}

export function saveCorrectionReport(report, scope = 'default') {
  const { report: safeReport, redactedFields } = redactCorrectionReport(report);
  const payload = {
    version: 1,
    officialStatus: 'local_correction_draft_unsubmitted',
    savedAt: new Date().toISOString().slice(0, 10),
    report: safeReport,
  };
  const key = `${REPORT_PREFIX}${normalizeScope(scope)}`;
  const storage = getStorage();

  if (storage) {
    try {
      storage.setItem(key, JSON.stringify(payload));
      return { saved: true, storageMode: 'localStorage', redactedFields, payload };
    } catch {
      memoryFallback.set(key, payload);
      return { saved: true, storageMode: 'memory', redactedFields, payload };
    }
  }

  memoryFallback.set(key, payload);
  return { saved: true, storageMode: 'memory', redactedFields, payload };
}

export function loadCorrectionReport(scope = 'default') {
  const key = `${REPORT_PREFIX}${normalizeScope(scope)}`;
  const storage = getStorage();
  if (storage) {
    try {
      const raw = storage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.report && typeof parsed.report === 'object') {
          return {
            ...parsed,
            report: redactCorrectionReport(parsed.report).report,
          };
        }
      }
    } catch {
      return null;
    }
  }
  return memoryFallback.get(key) || null;
}

export function clearCorrectionReport(scope = 'default') {
  const key = `${REPORT_PREFIX}${normalizeScope(scope)}`;
  memoryFallback.delete(key);
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(key);
    } catch {
      // Ignore storage access failures in private/restricted contexts
    }
  }
}
