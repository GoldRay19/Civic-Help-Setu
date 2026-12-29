/**
 * @file storage.js
 * @description Consent-gated, privacy-first browser-only persistence layer for
 * Migrant Worker Inter-State Benefit Portability and Document Recovery (#6943).
 *
 * Guarantees:
 * - Writes ZERO data unless explicit consent is passed.
 * - Redacts sensitive text and strips disallowed upload/credential keys before save.
 * - Falls back gracefully to in-memory storage if localStorage is unavailable or throws.
 * - Supports one-click clear and consent withdrawal.
 */

import { redactSensitiveText, stripDisallowedKeys } from './privacy.js';

export const STORAGE_KEY = 'chs_migrant_portability_recovery_v1';
export const STORAGE_SCHEMA_VERSION = '1.0.0';

let memoryStore = null;

function getSafeLocalStorage() {
  if (typeof window === 'undefined') return null;
  try {
    const ls = window.localStorage;
    if (!ls || typeof ls.getItem !== 'function' || typeof ls.setItem !== 'function') {
      return null;
    }
    return ls;
  } catch {
    return null;
  }
}

/**
 * Keeps only allow-listed workflow fields and redacts free-text notes.
 */
export function sanitizeSnapshot(raw = {}) {
  const stripped = stripDisallowedKeys(raw);
  const safeNotes = redactSensitiveText(stripped?.notes || '', { max: 1000 });
  const safeFollowUp = redactSensitiveText(stripped?.followUpNote || '', { max: 600 });

  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    originStateId: typeof stripped?.originStateId === 'string' ? stripped.originStateId : 'bihar',
    destinationStateId:
      typeof stripped?.destinationStateId === 'string' ? stripped.destinationStateId : 'maharashtra',
    tierId: typeof stripped?.tierId === 'string' ? stripped.tierId : 'state',
    areaType: stripped?.areaType === 'rural' ? 'rural' : 'urban',
    workflowGoalId:
      typeof stripped?.workflowGoalId === 'string' ? stripped.workflowGoalId : 'both',
    selectedBenefitIds: Array.isArray(stripped?.selectedBenefitIds)
      ? stripped.selectedBenefitIds.filter((id) => typeof id === 'string').slice(0, 12)
      : ['onorc_ration', 'eshram'],
    selectedRecoveryDocIds: Array.isArray(stripped?.selectedRecoveryDocIds)
      ? stripped.selectedRecoveryDocIds.filter((id) => typeof id === 'string').slice(0, 12)
      : ['aadhaar'],
    docIssueType: typeof stripped?.docIssueType === 'string' ? stripped.docIssueType : 'lost',
    monthsAtDestination:
      stripped?.monthsAtDestination === '' || stripped?.monthsAtDestination === undefined
        ? ''
        : String(stripped.monthsAtDestination).slice(0, 4),
    hasMobileLinked: Boolean(stripped?.hasMobileLinked),
    hasDigitalCopy: Boolean(stripped?.hasDigitalCopy),
    hasEmployerOrSiteProof: Boolean(stripped?.hasEmployerOrSiteProof),
    lastKnownUpdateDate:
      typeof stripped?.lastKnownUpdateDate === 'string'
        ? stripped.lastKnownUpdateDate.slice(0, 10)
        : '',
    grievanceSubmittedDate:
      typeof stripped?.grievanceSubmittedDate === 'string'
        ? stripped.grievanceSubmittedDate.slice(0, 10)
        : '',
    currentStatusCode:
      typeof stripped?.currentStatusCode === 'string' ? stripped.currentStatusCode : 'not_started',
    agentFeeDemanded: Boolean(stripped?.agentFeeDemanded),
    documentWithheld: Boolean(stripped?.documentWithheld),
    emergencyIncident: Boolean(stripped?.emergencyIncident),
    checkedDocIds: Array.isArray(stripped?.checkedDocIds)
      ? stripped.checkedDocIds.filter((id) => typeof id === 'string').slice(0, 40)
      : [],
    completedStageIds: Array.isArray(stripped?.completedStageIds)
      ? stripped.completedStageIds.filter((id) => typeof id === 'string').slice(0, 20)
      : [],
    notes: safeNotes,
    followUpNote: safeFollowUp,
  };
}

export function saveGuideState(state, { consent = false } = {}) {
  if (!consent) {
    return { saved: false, backend: 'none', reason: 'consent_required' };
  }
  const snapshot = sanitizeSnapshot(state);
  const serialized = JSON.stringify(snapshot);
  const ls = getSafeLocalStorage();
  if (ls) {
    try {
      ls.setItem(STORAGE_KEY, serialized);
      memoryStore = snapshot;
      return { saved: true, backend: 'localStorage', reason: null };
    } catch {
      memoryStore = snapshot;
      return { saved: true, backend: 'memory', reason: 'storage_unavailable' };
    }
  }
  memoryStore = snapshot;
  return { saved: true, backend: 'memory', reason: 'storage_unavailable' };
}

export function loadGuideState() {
  const ls = getSafeLocalStorage();
  if (ls) {
    try {
      const raw = ls.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.schemaVersion === STORAGE_SCHEMA_VERSION) {
          return sanitizeSnapshot(parsed);
        }
      }
    } catch {
      return memoryStore ? sanitizeSnapshot(memoryStore) : null;
    }
  }
  return memoryStore ? sanitizeSnapshot(memoryStore) : null;
}

export function clearGuideState() {
  memoryStore = null;
  const ls = getSafeLocalStorage();
  if (ls) {
    try {
      ls.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors gracefully.
    }
  }
  return { cleared: true };
}
