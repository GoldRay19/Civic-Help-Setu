/**
 * @file storage.js
 * @description Safe, privacy-minimized local persistence for the Government
 * Hostel Safeguarding Tracker (#5795). Includes session-only memory fallback,
 * SSR safety, corrupt-payload recovery, pre-save redaction, and complete purge.
 */

import { SCHEMA_VERSION, STORAGE_KEY } from './schema.js';
import { redactHostelText, stripForbiddenKeys } from './privacy.js';

let memoryFallbackState = null;

export function createEmptyDraft() {
  return {
    activeStep: 1,
    stateCode: '',
    district: '',
    municipalityOrBlock: '',
    authorityId: '',
    hostelCategory: 'sc_st_welfare_hostel',
    maskedFacilityCode: '',
    findingCategory: 'safeguarding_supervision',
    severity: 'high_safeguarding',
    issueDate: '',
    factualSummary: '',
    correctiveActionExpected: '',
    linkedDocumentIds: [],
    officialSourceNote: '',
    privacyConfirmed: false,
    updatedAt: '',
  };
}

export function createEmptyWorkspaceState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    draft: createEmptyDraft(),
    savedNotes: [],
    publicSubmissions: [],
    reviewAuditLog: [],
    savedAt: '',
  };
}

function getSafeLocalStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function sanitizeDraft(rawDraft) {
  const base = createEmptyDraft();
  if (!rawDraft || typeof rawDraft !== 'object') return base;
  const cleaned = stripForbiddenKeys(rawDraft);
  return {
    ...base,
    activeStep: Math.min(5, Math.max(1, Number(cleaned.activeStep) || 1)),
    stateCode: String(cleaned.stateCode || '').slice(0, 12),
    district: redactHostelText(cleaned.district, { max: 80, multiline: false }).text,
    municipalityOrBlock: redactHostelText(cleaned.municipalityOrBlock, { max: 80, multiline: false }).text,
    authorityId: String(cleaned.authorityId || '').slice(0, 80),
    hostelCategory: String(cleaned.hostelCategory || 'sc_st_welfare_hostel').slice(0, 60),
    maskedFacilityCode: redactHostelText(cleaned.maskedFacilityCode, { max: 32, multiline: false }).text,
    findingCategory: String(cleaned.findingCategory || 'safeguarding_supervision').slice(0, 60),
    severity: String(cleaned.severity || 'high_safeguarding').slice(0, 40),
    issueDate: String(cleaned.issueDate || '').slice(0, 10),
    factualSummary: redactHostelText(cleaned.factualSummary, { max: 1500, multiline: true }).text,
    correctiveActionExpected: redactHostelText(cleaned.correctiveActionExpected, { max: 600, multiline: true }).text,
    linkedDocumentIds: Array.isArray(cleaned.linkedDocumentIds)
      ? cleaned.linkedDocumentIds.filter((id) => typeof id === 'string').slice(0, 12)
      : [],
    officialSourceNote: redactHostelText(cleaned.officialSourceNote, { max: 300, multiline: false }).text,
    privacyConfirmed: Boolean(cleaned.privacyConfirmed),
    updatedAt: String(cleaned.updatedAt || '').slice(0, 40),
  };
}

function sanitizeWorkspaceState(raw) {
  const empty = createEmptyWorkspaceState();
  if (!raw || typeof raw !== 'object') return empty;
  const cleaned = stripForbiddenKeys(raw);
  return {
    schemaVersion: SCHEMA_VERSION,
    draft: sanitizeDraft(cleaned.draft),
    savedNotes: Array.isArray(cleaned.savedNotes) ? cleaned.savedNotes.slice(0, 50) : [],
    publicSubmissions: Array.isArray(cleaned.publicSubmissions) ? cleaned.publicSubmissions.slice(0, 50) : [],
    reviewAuditLog: Array.isArray(cleaned.reviewAuditLog) ? cleaned.reviewAuditLog.slice(0, 200) : [],
    savedAt: String(cleaned.savedAt || '').slice(0, 40),
  };
}

/**
 * Returns true if the draft has meaningful user progress worth offering recovery for.
 */
export function hasRecoverableDraft(draft) {
  if (!draft || typeof draft !== 'object') return false;
  return Boolean(
    draft.stateCode ||
      draft.maskedFacilityCode ||
      (draft.factualSummary && draft.factualSummary.trim().length > 0) ||
      (draft.correctiveActionExpected && draft.correctiveActionExpected.trim().length > 0) ||
      Number(draft.activeStep) > 1,
  );
}

/**
 * Loads persisted state safely, recovering cleanly from corrupt JSON or unavailable storage.
 */
export function loadWorkspaceState({ sessionOnly = false } = {}) {
  if (sessionOnly) {
    return {
      state: memoryFallbackState ? sanitizeWorkspaceState(memoryFallbackState) : createEmptyWorkspaceState(),
      mode: 'session',
      recoveredFromCorruption: false,
    };
  }
  const storage = getSafeLocalStorage();
  if (!storage) {
    return {
      state: memoryFallbackState ? sanitizeWorkspaceState(memoryFallbackState) : createEmptyWorkspaceState(),
      mode: 'memory',
      recoveredFromCorruption: false,
    };
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        state: createEmptyWorkspaceState(),
        mode: 'localStorage',
        recoveredFromCorruption: false,
      };
    }
    const parsed = JSON.parse(raw);
    return {
      state: sanitizeWorkspaceState(parsed),
      mode: 'localStorage',
      recoveredFromCorruption: false,
    };
  } catch {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage cleanup errors
    }
    return {
      state: createEmptyWorkspaceState(),
      mode: 'localStorage',
      recoveredFromCorruption: true,
    };
  }
}

/**
 * Persists sanitized, redacted workspace state locally (never leaves the device).
 */
export function saveWorkspaceState(nextState, { sessionOnly = false } = {}) {
  const sanitized = sanitizeWorkspaceState({
    ...nextState,
    savedAt: new Date().toISOString(),
  });
  memoryFallbackState = sanitized;

  if (sessionOnly) {
    return { state: sanitized, mode: 'session' };
  }

  const storage = getSafeLocalStorage();
  if (!storage) {
    return { state: sanitized, mode: 'memory' };
  }

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    return { state: sanitized, mode: 'localStorage' };
  } catch {
    return { state: sanitized, mode: 'memory' };
  }
}

/**
 * Clears all local tracker state from both memory and browser localStorage.
 */
export function clearWorkspaceState() {
  memoryFallbackState = null;
  const storage = getSafeLocalStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors
    }
  }
  return createEmptyWorkspaceState();
}
