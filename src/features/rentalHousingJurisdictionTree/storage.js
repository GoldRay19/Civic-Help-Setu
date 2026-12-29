/**
 * @file storage.js
 * @description Offline-first localStorage persistence with automatic pre-save
 * redaction, session-only privacy mode, and safe in-memory fallback when
 * browser storage is restricted (#7487).
 */

import {
  MAX_AUDIT_EVENTS,
  MAX_CONFLICT_REVIEWS,
  MAX_LOCAL_RECORDS,
  SCHEMA_VERSION,
} from './schema.js';
import {
  sanitizeAuditEntryForStorage,
  sanitizeConflictReviewForStorage,
  sanitizeLocalReportForStorage,
} from './privacy.js';

export const STORAGE_KEY = 'chs_rental_jurisdiction_tree_v1';

let memoryFallback = null;

function getSafeStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const probeKey = `${STORAGE_KEY}__probe`;
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return window.localStorage;
  } catch {
    return null;
  }
}

export function getDefaultDecisionInput() {
  return {
    stateId: 'maharashtra',
    tenancyType: 'residential_private',
    issueCategory: 'security_deposit',
    agreementStatus: 'written_registered',
    rentBand: 'standard_market',
    urgentLockoutOrCutoff: false,
    priorNoticeSent: false,
    isPublicHousingAllotment: false,
    hasConsumerBrokerDispute: false,
    eligibleForLegalAid: false,
  };
}

export function getDefaultWorkspaceState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    sessionOnlyMode: false,
    decisionInput: getDefaultDecisionInput(),
    localReports: [],
    conflictReviews: {},
    auditHistory: [],
  };
}

function normalizeState(raw) {
  const defaults = getDefaultWorkspaceState();
  if (!raw || typeof raw !== 'object') return defaults;

  const input = raw.decisionInput && typeof raw.decisionInput === 'object' ? raw.decisionInput : {};
  const dIn = defaults.decisionInput;

  const decisionInput = {
    stateId: typeof input.stateId === 'string' ? input.stateId : dIn.stateId,
    tenancyType: typeof input.tenancyType === 'string' ? input.tenancyType : dIn.tenancyType,
    issueCategory: typeof input.issueCategory === 'string' ? input.issueCategory : dIn.issueCategory,
    agreementStatus: typeof input.agreementStatus === 'string' ? input.agreementStatus : dIn.agreementStatus,
    rentBand: typeof input.rentBand === 'string' ? input.rentBand : dIn.rentBand,
    urgentLockoutOrCutoff: Boolean(input.urgentLockoutOrCutoff),
    priorNoticeSent: Boolean(input.priorNoticeSent),
    isPublicHousingAllotment: Boolean(input.isPublicHousingAllotment),
    hasConsumerBrokerDispute: Boolean(input.hasConsumerBrokerDispute),
    eligibleForLegalAid: Boolean(input.eligibleForLegalAid),
  };

  const localReports = Array.isArray(raw.localReports)
    ? raw.localReports.slice(0, MAX_LOCAL_RECORDS).map(sanitizeLocalReportForStorage)
    : [];

  const auditHistory = Array.isArray(raw.auditHistory)
    ? raw.auditHistory
        .slice(0, MAX_AUDIT_EVENTS)
        .map(sanitizeAuditEntryForStorage)
        .filter(Boolean)
    : [];

  const conflictReviews = {};
  if (raw.conflictReviews && typeof raw.conflictReviews === 'object' && !Array.isArray(raw.conflictReviews)) {
    Object.entries(raw.conflictReviews)
      .slice(0, MAX_CONFLICT_REVIEWS)
      .forEach(([key, value]) => {
        const clean = sanitizeConflictReviewForStorage({ ...value, conflictId: value?.conflictId || key });
        if (clean && clean.conflictId) {
          conflictReviews[clean.conflictId] = clean;
        }
      });
  }

  return {
    schemaVersion: SCHEMA_VERSION,
    sessionOnlyMode: Boolean(raw.sessionOnlyMode),
    decisionInput,
    localReports,
    conflictReviews,
    auditHistory,
  };
}

export function loadWorkspaceState() {
  const defaults = getDefaultWorkspaceState();
  const storage = getSafeStorage();
  try {
    const raw = storage ? storage.getItem(STORAGE_KEY) : memoryFallback;
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return normalizeState(parsed);
  } catch {
    return defaults;
  }
}

export function saveWorkspaceState(state) {
  const safePayload = normalizeState(state);

  // In session-only privacy mode, do not persist anything to browser localStorage.
  if (safePayload.sessionOnlyMode) {
    const storage = getSafeStorage();
    if (storage) {
      try {
        storage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore removal errors in restricted environments.
      }
    }
    memoryFallback = null;
    return { persisted: false, backend: 'session_memory_only' };
  }

  const serialized = JSON.stringify(safePayload);
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, serialized);
      return { persisted: true, backend: 'localStorage' };
    } catch {
      memoryFallback = serialized;
      return { persisted: false, backend: 'memory' };
    }
  }
  memoryFallback = serialized;
  return { persisted: false, backend: 'memory' };
}

export function clearWorkspaceState() {
  memoryFallback = null;
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors in restricted environments.
    }
  }
}
