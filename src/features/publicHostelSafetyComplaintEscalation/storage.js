/**
 * @file storage.js
 * @description Consent-gated, privacy-first browser-only persistence layer for
 * Public Hostel Safety, Maintenance and Student Complaint Escalation (#6942).
 *
 * Guarantees:
 * - Writes ZERO data unless explicit consent is granted.
 * - Redacts sensitive text and strips disallowed upload/credential/ID keys before save.
 * - Falls back safely to in-memory storage when localStorage is unavailable or throws.
 * - Immediately clears saved state on one-click clear or consent withdrawal.
 */

import { redactSensitiveText, stripDisallowedKeys } from './privacy.js';
import { isValidIsoDate } from './schema.js';

export const STORAGE_KEY = 'chs_public_hostel_safety_complaint_v1';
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
  const incidentDate =
    typeof stripped?.incidentDate === 'string' && isValidIsoDate(stripped.incidentDate)
      ? stripped.incidentDate
      : '';
  const complaintFiledDate =
    typeof stripped?.complaintFiledDate === 'string' && isValidIsoDate(stripped.complaintFiledDate)
      ? stripped.complaintFiledDate
      : '';

  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    stateId: typeof stripped?.stateId === 'string' ? stripped.stateId.slice(0, 40) : 'maharashtra',
    tierId: typeof stripped?.tierId === 'string' ? stripped.tierId.slice(0, 24) : 'local_body',
    hostelTypeId:
      typeof stripped?.hostelTypeId === 'string'
        ? stripped.hostelTypeId.slice(0, 40)
        : 'university_public_hostel',
    areaType: stripped?.areaType === 'rural' ? 'rural' : 'urban',
    issueCategoryId:
      typeof stripped?.issueCategoryId === 'string'
        ? stripped.issueCategoryId.slice(0, 40)
        : 'building_water_sanitation',
    residentCategory:
      stripped?.residentCategory === 'minor_school'
        ? 'minor_school'
        : stripped?.residentCategory === 'working_adult'
          ? 'working_adult'
          : 'adult_student',
    currentStatusCode:
      typeof stripped?.currentStatusCode === 'string'
        ? stripped.currentStatusCode.slice(0, 40)
        : 'not_started',
    isImmediateDanger: Boolean(stripped?.isImmediateDanger),
    isRetaliationRisk: Boolean(stripped?.isRetaliationRisk),
    prefersAnonymousRoute: Boolean(stripped?.prefersAnonymousRoute),
    hasWrittenComplaintCopy: Boolean(stripped?.hasWrittenComplaintCopy),
    hasSafetyEvidenceLog: Boolean(stripped?.hasSafetyEvidenceLog),
    affectedMultipleResidents: Boolean(stripped?.affectedMultipleResidents),
    incidentDate,
    complaintFiledDate,
    daysSinceComplaint:
      stripped?.daysSinceComplaint === '' ||
      stripped?.daysSinceComplaint === null ||
      stripped?.daysSinceComplaint === undefined
        ? ''
        : String(stripped.daysSinceComplaint).slice(0, 4),
    checkedDocIds: Array.isArray(stripped?.checkedDocIds)
      ? stripped.checkedDocIds.filter((id) => typeof id === 'string').slice(0, 40)
      : [],
    completedStageIds: Array.isArray(stripped?.completedStageIds)
      ? stripped.completedStageIds.filter((id) => typeof id === 'string').slice(0, 20)
      : [],
    notes: redactSensitiveText(stripped?.notes || '', { max: 1000 }),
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
  return { saved: true, backend: 'memory', reason: 'no_local_storage' };
}

export function loadGuideState() {
  const ls = getSafeLocalStorage();
  if (ls) {
    try {
      const raw = ls.getItem(STORAGE_KEY);
      if (!raw) return { found: false, backend: 'localStorage', data: null };
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') {
        return { found: false, backend: 'localStorage', data: null };
      }
      return { found: true, backend: 'localStorage', data: sanitizeSnapshot(parsed) };
    } catch {
      if (memoryStore) {
        return { found: true, backend: 'memory', data: sanitizeSnapshot(memoryStore) };
      }
      return { found: false, backend: 'memory', data: null };
    }
  }
  if (memoryStore) {
    return { found: true, backend: 'memory', data: sanitizeSnapshot(memoryStore) };
  }
  return { found: false, backend: 'none', data: null };
}

export function clearGuideState() {
  memoryStore = null;
  const ls = getSafeLocalStorage();
  if (ls) {
    try {
      ls.removeItem(STORAGE_KEY);
      return { cleared: true, backend: 'localStorage' };
    } catch {
      return { cleared: true, backend: 'memory' };
    }
  }
  return { cleared: true, backend: 'memory' };
}
