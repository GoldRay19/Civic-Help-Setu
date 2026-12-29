/**
 * @file storage.js
 * @description Offline-first localStorage persistence with automatic pre-save
 * redaction and safe in-memory fallback when browser storage is restricted (#6453).
 */

import { sanitizeCaseRecordForStorage } from './privacy.js';
import { DEFAULT_REFERENCE_DATE, MAX_LOCAL_CASES, SCHEMA_VERSION } from './schema.js';

export const STORAGE_KEY = 'chs_district_land_mismatch_v1';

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

export function hasPersistentStorage() {
  if (typeof window === 'undefined') return true;
  return getSafeStorage() !== null;
}

export function getDefaultTrackerState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    stateId: 'maharashtra',
    localityTier: 'rural_revenue_village',
    departmentTrack: 'survey_settlement',
    serviceVariation: 'online_portal',
    discrepancyType: 'area_mismatch_ror_vs_map',
    surveyStage: 'intake_certified_copies',
    referenceDate: DEFAULT_REFERENCE_DATE,
    checkedCopyIds: [],
    checkedEvidenceIds: [],
    userCases: [],
  };
}

export function loadTrackerState() {
  const defaults = getDefaultTrackerState();
  const storage = getSafeStorage();
  try {
    const raw = storage ? storage.getItem(STORAGE_KEY) : memoryFallback;
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaults;

    const userCases = Array.isArray(parsed.userCases)
      ? parsed.userCases.slice(0, MAX_LOCAL_CASES).map(sanitizeCaseRecordForStorage)
      : [];

    const checkedCopyIds = Array.isArray(parsed.checkedCopyIds)
      ? parsed.checkedCopyIds.filter((id) => typeof id === 'string').slice(0, 30)
      : [];

    const checkedEvidenceIds = Array.isArray(parsed.checkedEvidenceIds)
      ? parsed.checkedEvidenceIds.filter((id) => typeof id === 'string').slice(0, 30)
      : [];

    return {
      schemaVersion: SCHEMA_VERSION,
      stateId: typeof parsed.stateId === 'string' ? parsed.stateId : defaults.stateId,
      localityTier:
        typeof parsed.localityTier === 'string' ? parsed.localityTier : defaults.localityTier,
      departmentTrack:
        typeof parsed.departmentTrack === 'string'
          ? parsed.departmentTrack
          : defaults.departmentTrack,
      serviceVariation:
        typeof parsed.serviceVariation === 'string'
          ? parsed.serviceVariation
          : defaults.serviceVariation,
      discrepancyType:
        typeof parsed.discrepancyType === 'string'
          ? parsed.discrepancyType
          : defaults.discrepancyType,
      surveyStage:
        typeof parsed.surveyStage === 'string' ? parsed.surveyStage : defaults.surveyStage,
      referenceDate:
        typeof parsed.referenceDate === 'string' ? parsed.referenceDate : defaults.referenceDate,
      checkedCopyIds,
      checkedEvidenceIds,
      userCases,
    };
  } catch {
    return defaults;
  }
}

export function saveTrackerState(state) {
  const defaults = getDefaultTrackerState();
  const payload = {
    schemaVersion: SCHEMA_VERSION,
    stateId: typeof state?.stateId === 'string' ? state.stateId : defaults.stateId,
    localityTier:
      typeof state?.localityTier === 'string' ? state.localityTier : defaults.localityTier,
    departmentTrack:
      typeof state?.departmentTrack === 'string'
        ? state.departmentTrack
        : defaults.departmentTrack,
    serviceVariation:
      typeof state?.serviceVariation === 'string'
        ? state.serviceVariation
        : defaults.serviceVariation,
    discrepancyType:
      typeof state?.discrepancyType === 'string'
        ? state.discrepancyType
        : defaults.discrepancyType,
    surveyStage:
      typeof state?.surveyStage === 'string' ? state.surveyStage : defaults.surveyStage,
    referenceDate:
      typeof state?.referenceDate === 'string' ? state.referenceDate : defaults.referenceDate,
    checkedCopyIds: Array.isArray(state?.checkedCopyIds)
      ? state.checkedCopyIds.filter((id) => typeof id === 'string').slice(0, 30)
      : [],
    checkedEvidenceIds: Array.isArray(state?.checkedEvidenceIds)
      ? state.checkedEvidenceIds.filter((id) => typeof id === 'string').slice(0, 30)
      : [],
    userCases: Array.isArray(state?.userCases)
      ? state.userCases.slice(0, MAX_LOCAL_CASES).map(sanitizeCaseRecordForStorage)
      : [],
  };

  const serialized = JSON.stringify(payload);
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

export function clearTrackerState() {
  memoryFallback = null;
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors in restricted browser modes.
    }
  }
}
