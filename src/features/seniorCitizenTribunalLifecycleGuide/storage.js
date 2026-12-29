/**
 * @file storage.js
 * @description Offline-first localStorage persistence with automatic pre-save
 * sensitive-data redaction and in-memory fallback for restricted browsers/SSR.
 */

import { sanitizeFollowUpEntry } from './privacy.js';
import {
  APPLICANT_ROLES,
  CLAIM_TYPES,
  PARALLEL_CLAIM_OPTIONS,
  RESIDENCE_BASES,
} from './schema.js';

export const STORAGE_KEY = 'chs-senior-tribunal-lifecycle-7292-v1';

const DEFAULT_STATE = Object.freeze({
  stateId: 'maharashtra',
  applicantRole: 'senior_citizen',
  claimType: 'monthly_maintenance',
  residenceBasis: 'applicant_current',
  parallelClaim: 'none',
  immediateSafetyRisk: false,
  checkedChecklistIds: [],
  followUpEntries: [],
  adminDrafts: [],
});

let memoryFallback = null;

function getSafeStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function getDefaultGuideState() {
  return {
    ...DEFAULT_STATE,
    checkedChecklistIds: [],
    followUpEntries: [],
    adminDrafts: [],
  };
}

export function loadGuideState() {
  const storage = getSafeStorage();
  try {
    const raw = storage ? storage.getItem(STORAGE_KEY) : memoryFallback;
    if (!raw) return getDefaultGuideState();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return getDefaultGuideState();

    return {
      stateId: typeof parsed.stateId === 'string' ? parsed.stateId : DEFAULT_STATE.stateId,
      applicantRole: APPLICANT_ROLES.includes(parsed.applicantRole)
        ? parsed.applicantRole
        : DEFAULT_STATE.applicantRole,
      claimType: CLAIM_TYPES.includes(parsed.claimType)
        ? parsed.claimType
        : DEFAULT_STATE.claimType,
      residenceBasis: RESIDENCE_BASES.includes(parsed.residenceBasis)
        ? parsed.residenceBasis
        : DEFAULT_STATE.residenceBasis,
      parallelClaim: PARALLEL_CLAIM_OPTIONS.includes(parsed.parallelClaim)
        ? parsed.parallelClaim
        : DEFAULT_STATE.parallelClaim,
      immediateSafetyRisk: Boolean(parsed.immediateSafetyRisk),
      checkedChecklistIds: Array.isArray(parsed.checkedChecklistIds)
        ? parsed.checkedChecklistIds.filter((id) => typeof id === 'string')
        : [],
      followUpEntries: Array.isArray(parsed.followUpEntries)
        ? parsed.followUpEntries.slice(0, 50).map((e) => sanitizeFollowUpEntry(e).sanitized)
        : [],
      adminDrafts: Array.isArray(parsed.adminDrafts) ? parsed.adminDrafts.slice(0, 25) : [],
    };
  } catch {
    return getDefaultGuideState();
  }
}

export function saveGuideState(nextState) {
  const safeState = {
    stateId: typeof nextState?.stateId === 'string' ? nextState.stateId : DEFAULT_STATE.stateId,
    applicantRole: nextState?.applicantRole || DEFAULT_STATE.applicantRole,
    claimType: nextState?.claimType || DEFAULT_STATE.claimType,
    residenceBasis: nextState?.residenceBasis || DEFAULT_STATE.residenceBasis,
    parallelClaim: nextState?.parallelClaim || DEFAULT_STATE.parallelClaim,
    immediateSafetyRisk: Boolean(nextState?.immediateSafetyRisk),
    checkedChecklistIds: Array.isArray(nextState?.checkedChecklistIds)
      ? nextState.checkedChecklistIds.filter((id) => typeof id === 'string')
      : [],
    followUpEntries: Array.isArray(nextState?.followUpEntries)
      ? nextState.followUpEntries.slice(0, 50).map((e) => sanitizeFollowUpEntry(e).sanitized)
      : [],
    adminDrafts: Array.isArray(nextState?.adminDrafts) ? nextState.adminDrafts.slice(0, 25) : [],
  };

  const serialized = JSON.stringify(safeState);
  const storage = getSafeStorage();
  try {
    if (storage) {
      storage.setItem(STORAGE_KEY, serialized);
    } else {
      memoryFallback = serialized;
    }
    return true;
  } catch {
    memoryFallback = serialized;
    return false;
  }
}

export function clearGuideState() {
  memoryFallback = null;
  const storage = getSafeStorage();
  try {
    if (storage) {
      storage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ignore storage denial errors gracefully
  }
}
