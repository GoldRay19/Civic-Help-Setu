/**
 * @file storage.js
 * @description Versioned, privacy-safe browser localStorage persistence with
 * corrupt-payload recovery, PII redaction, and SSR/private-mode memory fallback.
 * Nothing entered by the resident is transmitted off-device.
 */

import {
  RECORD_ORIGIN_TYPES,
  SCHEMA_VERSION,
  validateFieldReportSchema,
} from './schema.js';
import { redactSensitiveText, sanitizePlainLine } from './privacy.js';
import { verifyAuditChain } from './engine.js';

export const STORAGE_KEY = 'chs.road_excavation_accountability_tracker.v1';

let memoryFallback = null;

export function createDefaultTrackerState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    userReports: [],
    conflictStates: {},
    auditLog: [],
    checkedDocs: [],
    savedAt: null,
  };
}

function getStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    return window.localStorage;
  } catch {
    return null;
  }
}

function sanitizeUserReport(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = {
    id: sanitizePlainLine(raw.id, 64),
    maskedRef: sanitizePlainLine(raw.maskedRef, 40).toUpperCase(),
    linkedPermitId: raw.linkedPermitId ? sanitizePlainLine(raw.linkedPermitId, 64) : null,
    jurisdictionId: sanitizePlainLine(raw.jurisdictionId, 24) || 'OTHER',
    stateCode: sanitizePlainLine(raw.stateCode, 12).toUpperCase() || 'OTHER',
    utilityTypeId: sanitizePlainLine(raw.utilityTypeId, 40) || 'unknown_utility',
    reportedStageId: sanitizePlainLine(raw.reportedStageId, 40) || 'stage_3_excavation',
    observedDate: sanitizePlainLine(raw.observedDate, 10),
    barriersPresent:
      typeof raw.barriersPresent === 'boolean' ? raw.barriersPresent : null,
    surfaceCondition: redactSensitiveText(
      sanitizePlainLine(raw.surfaceCondition || '', 240),
    ).sanitized,
    summary: redactSensitiveText(sanitizePlainLine(raw.summary || '', 500)).sanitized,
    // Always locked — persisted user data can NEVER elevate to verified/official.
    dataOrigin: RECORD_ORIGIN_TYPES.USER_SUBMITTED,
    verificationStatus: 'unverified',
  };

  const check = validateFieldReportSchema(candidate);
  return check.valid ? candidate : null;
}

export function loadTrackerState() {
  const storage = getStorage();
  if (!storage) {
    return {
      state: memoryFallback ? { ...memoryFallback } : createDefaultTrackerState(),
      storageMode: 'memory',
      recoveredFromCorruption: false,
    };
  }

  let rawText;
  try {
    rawText = storage.getItem(STORAGE_KEY);
  } catch {
    return {
      state: memoryFallback ? { ...memoryFallback } : createDefaultTrackerState(),
      storageMode: 'memory',
      recoveredFromCorruption: false,
    };
  }

  if (!rawText) {
    return {
      state: createDefaultTrackerState(),
      storageMode: 'localStorage',
      recoveredFromCorruption: false,
    };
  }

  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        state: createDefaultTrackerState(),
        storageMode: 'localStorage',
        recoveredFromCorruption: true,
      };
    }

    const userReports = Array.isArray(parsed.userReports)
      ? parsed.userReports.map(sanitizeUserReport).filter(Boolean)
      : [];

    const checkedDocs = Array.isArray(parsed.checkedDocs)
      ? parsed.checkedDocs
          .filter((id) => typeof id === 'string')
          .map((id) => sanitizePlainLine(id, 48))
      : [];

    const conflictStates =
      parsed.conflictStates && typeof parsed.conflictStates === 'object' && !Array.isArray(parsed.conflictStates)
        ? parsed.conflictStates
        : {};

    const rawAudit = Array.isArray(parsed.auditLog) ? parsed.auditLog : [];
    const chainCheck = verifyAuditChain(rawAudit);

    return {
      state: {
        schemaVersion: SCHEMA_VERSION,
        userReports,
        conflictStates,
        auditLog: chainCheck.valid ? rawAudit : [],
        checkedDocs,
        savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : null,
      },
      storageMode: 'localStorage',
      recoveredFromCorruption: !chainCheck.valid,
    };
  } catch {
    return {
      state: createDefaultTrackerState(),
      storageMode: 'localStorage',
      recoveredFromCorruption: true,
    };
  }
}

export function saveTrackerState(nextState) {
  const payload = {
    schemaVersion: SCHEMA_VERSION,
    userReports: Array.isArray(nextState?.userReports) ? nextState.userReports : [],
    conflictStates:
      nextState?.conflictStates && typeof nextState.conflictStates === 'object'
        ? nextState.conflictStates
        : {},
    auditLog: Array.isArray(nextState?.auditLog) ? nextState.auditLog : [],
    checkedDocs: Array.isArray(nextState?.checkedDocs) ? nextState.checkedDocs : [],
    savedAt: new Date().toISOString(),
  };

  memoryFallback = payload;
  const storage = getStorage();
  if (!storage) {
    return { saved: false, storageMode: 'memory' };
  }

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { saved: true, storageMode: 'localStorage' };
  } catch {
    return { saved: false, storageMode: 'memory' };
  }
}

export function clearTrackerState() {
  memoryFallback = createDefaultTrackerState();
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore quota/security exceptions during cleanup
    }
  }
  return createDefaultTrackerState();
}
