/**
 * @file storage.js
 * @description Consent-gated, offline-first local storage for citizen workflow
 * drafts and local administrator maintenance simulation state (#7295).
 * Writes ZERO citizen data without explicit consent and falls back cleanly to
 * memory when localStorage is blocked or unavailable.
 */

import { redactDraftObject, redactWorkflowText } from './privacy.js';

export const CITIZEN_STORAGE_KEY = 'chs_social_security_pension_workflow_v1';
export const ADMIN_STORAGE_KEY = 'chs_social_security_pension_admin_v1';

const memoryFallback = new Map();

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

export function saveCitizenDraft(state, { consentGiven = false } = {}) {
  if (!consentGiven) {
    return {
      saved: false,
      reason: 'consent_required',
      storageMode: 'none',
      redactedFields: [],
    };
  }

  const { draft, redactedFields } = redactDraftObject({
    jurisdictionId: state?.jurisdictionId || 'central_nsap',
    schemeId: state?.schemeId || 'ignoaps_old_age',
    issueTrack: state?.issueTrack || 'duplicate_record',
    holdReasonId: state?.holdReasonId || 'duplicate_flag',
    duplicateScenarioId: state?.duplicateScenarioId || 'self_duplicate_entry',
    dataCondition: state?.dataCondition || 'conflicting',
    channelId: state?.channelId || 'official_online_portal',
    submissionDate: state?.submissionDate || '',
    monthsOnHold:
      state?.monthsOnHold === '' || state?.monthsOnHold === undefined
        ? ''
        : String(state.monthsOnHold),
    checkedDocIds: Array.isArray(state?.checkedDocIds)
      ? state.checkedDocIds.filter((id) => typeof id === 'string')
      : [],
    checkedStepIds: Array.isArray(state?.checkedStepIds)
      ? state.checkedStepIds.filter((id) => typeof id === 'string')
      : [],
    notes: state?.notes || '',
    duplicateNotes: state?.duplicateNotes || '',
    consentGiven: true,
    savedAt: new Date().toISOString().slice(0, 10),
  });

  const serialized = JSON.stringify(draft);
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(CITIZEN_STORAGE_KEY, serialized);
      return { saved: true, storageMode: 'localStorage', redactedFields };
    } catch {
      memoryFallback.set(CITIZEN_STORAGE_KEY, serialized);
      return { saved: true, storageMode: 'memory', redactedFields };
    }
  }

  memoryFallback.set(CITIZEN_STORAGE_KEY, serialized);
  return { saved: true, storageMode: 'memory', redactedFields };
}

export function loadCitizenDraft() {
  let raw = null;
  const storage = getStorage();
  if (storage) {
    try {
      raw = storage.getItem(CITIZEN_STORAGE_KEY);
    } catch {
      raw = null;
    }
  }
  if (!raw && memoryFallback.has(CITIZEN_STORAGE_KEY)) {
    raw = memoryFallback.get(CITIZEN_STORAGE_KEY);
  }
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.consentGiven !== true) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearCitizenDraft() {
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(CITIZEN_STORAGE_KEY);
    } catch {
      // Ignore storage errors during purge.
    }
  }
  memoryFallback.delete(CITIZEN_STORAGE_KEY);
  return { cleared: true };
}

export function createEmptyAdminState() {
  return {
    overrides: {},
    gapReports: [],
    auditLog: [],
  };
}

function sanitizeAdminState(raw) {
  if (!raw || typeof raw !== 'object') return createEmptyAdminState();
  const overrides = raw.overrides && typeof raw.overrides === 'object' ? raw.overrides : {};
  const gapReports = Array.isArray(raw.gapReports) ? raw.gapReports : [];
  const auditLog = Array.isArray(raw.auditLog) ? raw.auditLog : [];
  return {
    overrides,
    gapReports: gapReports.map((g) => ({
      ...g,
      summary: redactWorkflowText(g?.summary || ''),
    })),
    auditLog: auditLog.map((entry) => ({
      ...entry,
      detail: redactWorkflowText(entry?.detail || ''),
    })),
  };
}

export function loadAdminState() {
  let raw = null;
  const storage = getStorage();
  if (storage) {
    try {
      raw = storage.getItem(ADMIN_STORAGE_KEY);
    } catch {
      raw = null;
    }
  }
  if (!raw && memoryFallback.has(ADMIN_STORAGE_KEY)) {
    raw = memoryFallback.get(ADMIN_STORAGE_KEY);
  }
  if (!raw) return createEmptyAdminState();
  try {
    return sanitizeAdminState(JSON.parse(raw));
  } catch {
    return createEmptyAdminState();
  }
}

export function saveAdminState(state) {
  const clean = sanitizeAdminState(state);
  const serialized = JSON.stringify(clean);
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(ADMIN_STORAGE_KEY, serialized);
      return { saved: true, storageMode: 'localStorage' };
    } catch {
      memoryFallback.set(ADMIN_STORAGE_KEY, serialized);
      return { saved: true, storageMode: 'memory' };
    }
  }
  memoryFallback.set(ADMIN_STORAGE_KEY, serialized);
  return { saved: true, storageMode: 'memory' };
}

export function clearAdminState() {
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(ADMIN_STORAGE_KEY);
    } catch {
      // Ignore storage errors during purge.
    }
  }
  memoryFallback.delete(ADMIN_STORAGE_KEY);
  return { cleared: true };
}
