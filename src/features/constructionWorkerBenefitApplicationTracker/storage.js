/**
 * @file storage.js
 * @description Offline-first device-local persistence with pre-save sensitive-data
 * redaction, safe schema normalization, and SSR/in-memory fallback (#7273).
 */

import { redactSensitiveText } from './privacy.js';
import {
  APPLICATION_STAGE_IDS,
  BENEFIT_TYPE_IDS,
  createDefaultState,
  REGISTRATION_STATUS_IDS,
} from './schema.js';

export const STORAGE_KEY = 'chs_cwbat_7273_v1';
let memoryFallback = null;

function canUseLocalStorage() {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

function sanitizeApplications(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => item && typeof item === 'object' && typeof item.id === 'string')
    .slice(0, 50)
    .map((item) => ({
      id: item.id,
      label: redactSensitiveText(item.label || '', { maxLength: 80, multiline: false }),
      boardId: typeof item.boardId === 'string' ? item.boardId : 'maharashtra',
      benefitType: BENEFIT_TYPE_IDS.includes(item.benefitType) ? item.benefitType : 'registration',
      stage: APPLICATION_STAGE_IDS.includes(item.stage) ? item.stage : 'draft_prep',
      submittedDate: typeof item.submittedDate === 'string' ? item.submittedDate : '',
      lastCheckedDate: typeof item.lastCheckedDate === 'string' ? item.lastCheckedDate : '',
      notes: redactSensitiveText(item.notes || '', { maxLength: 400, multiline: true }),
    }));
}

function normalizeState(raw) {
  const base = createDefaultState();
  if (!raw || typeof raw !== 'object') return base;
  return {
    version: 1,
    boardId: typeof raw.boardId === 'string' ? raw.boardId : base.boardId,
    benefitType: BENEFIT_TYPE_IDS.includes(raw.benefitType) ? raw.benefitType : base.benefitType,
    registrationStatus: REGISTRATION_STATUS_IDS.includes(raw.registrationStatus)
      ? raw.registrationStatus
      : base.registrationStatus,
    age: raw.age === '' || raw.age === null || raw.age === undefined ? '' : String(raw.age).slice(0, 3),
    workDaysLast12Months:
      raw.workDaysLast12Months === '' || raw.workDaysLast12Months === null || raw.workDaysLast12Months === undefined
        ? ''
        : String(raw.workDaysLast12Months).slice(0, 3),
    unpaidContributionMonths:
      raw.unpaidContributionMonths === '' ||
      raw.unpaidContributionMonths === null ||
      raw.unpaidContributionMonths === undefined
        ? ''
        : String(raw.unpaidContributionMonths).slice(0, 3),
    isStudentDependentEnrolled: Boolean(raw.isStudentDependentEnrolled),
    isMaternityClaimWithinLimit:
      typeof raw.isMaternityClaimWithinLimit === 'boolean' ? raw.isMaternityClaimWithinLimit : true,
    hasMedicalOrIncidentRecord: Boolean(raw.hasMedicalOrIncidentRecord),
    hasRejectionOrder: Boolean(raw.hasRejectionOrder),
    checkedDocIds: Array.isArray(raw.checkedDocIds)
      ? raw.checkedDocIds.filter((id) => typeof id === 'string').slice(0, 50)
      : [],
    applications: sanitizeApplications(raw.applications),
  };
}

export function loadTrackerState() {
  if (canUseLocalStorage()) {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      return normalizeState(JSON.parse(raw));
    } catch {
      return createDefaultState();
    }
  }
  return memoryFallback ? normalizeState(memoryFallback) : createDefaultState();
}

export function saveTrackerState(nextState) {
  const safe = normalizeState(nextState);
  memoryFallback = safe;
  if (canUseLocalStorage()) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(safe));
      return { ok: true, storage: 'localStorage' };
    } catch {
      return { ok: false, storage: 'memory', error: 'Unable to persist to local storage (quota or privacy mode).' };
    }
  }
  return { ok: true, storage: 'memory' };
}

export function clearTrackerState() {
  memoryFallback = null;
  if (canUseLocalStorage()) {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors in restricted browser contexts.
    }
  }
  return createDefaultState();
}
