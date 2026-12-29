/**
 * @file storage.js
 * @description SSR-safe, privacy-guarded localStorage persistence with automatic
 * in-memory fallback for the Public Forest Produce Transit Pass and Community
 * Collection Rights Guide (#6452). Nothing is transmitted to any server.
 */

import { sanitizePrepRecordForStorage } from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  DEPARTMENT_TRACKS,
  DISTRICT_TIERS,
  MAX_LOCAL_DRAFTS,
  MOVEMENT_SCOPES,
  ORIGIN_TENURES,
  PRODUCE_CATEGORIES,
  SCHEMA_VERSION,
  SERVICE_VARIATIONS,
  isOneOf,
  isValidIsoDate,
} from './schema.js';

export const STORAGE_KEY = 'chs_forest_produce_transit_guide_v1';

let memoryFallback = null;

function getSafeStorage(customStorage) {
  if (customStorage) return customStorage;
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

export function hasPersistentStorage(customStorage) {
  if (typeof window === 'undefined' && !customStorage) return true;
  return getSafeStorage(customStorage) !== null;
}

export function getDefaultGuideState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    stateId: 'maharashtra',
    districtTier: 'fifth_schedule_pesa',
    produceCategory: 'mfp_non_nationalized',
    originTenure: 'cfr_gram_sabha',
    movementScope: 'headload_local_sale',
    departmentTrack: 'gram_sabha_tribal',
    serviceVariation: 'gram_sabha_frc',
    referenceDate: DEFAULT_REFERENCE_DATE,
    checkedDocumentIds: [],
    userDrafts: [],
  };
}

export function sanitizeStoredGuideState(raw = {}) {
  const defaults = getDefaultGuideState();
  const obj = raw && typeof raw === 'object' ? raw : {};

  const checkedDocumentIds = Array.isArray(obj.checkedDocumentIds)
    ? [...new Set(obj.checkedDocumentIds.filter((id) => typeof id === 'string' && id.length <= 64))].slice(0, 40)
    : [];

  const userDrafts = Array.isArray(obj.userDrafts)
    ? obj.userDrafts.slice(0, MAX_LOCAL_DRAFTS).map(sanitizePrepRecordForStorage)
    : [];

  return {
    schemaVersion: SCHEMA_VERSION,
    stateId:
      typeof obj.stateId === 'string' && obj.stateId.trim()
        ? obj.stateId.trim().slice(0, 48)
        : defaults.stateId,
    districtTier: isOneOf(obj.districtTier, DISTRICT_TIERS)
      ? obj.districtTier
      : defaults.districtTier,
    produceCategory: isOneOf(obj.produceCategory, PRODUCE_CATEGORIES)
      ? obj.produceCategory
      : defaults.produceCategory,
    originTenure: isOneOf(obj.originTenure, ORIGIN_TENURES)
      ? obj.originTenure
      : defaults.originTenure,
    movementScope: isOneOf(obj.movementScope, MOVEMENT_SCOPES)
      ? obj.movementScope
      : defaults.movementScope,
    departmentTrack: isOneOf(obj.departmentTrack, DEPARTMENT_TRACKS)
      ? obj.departmentTrack
      : defaults.departmentTrack,
    serviceVariation: isOneOf(obj.serviceVariation, SERVICE_VARIATIONS)
      ? obj.serviceVariation
      : defaults.serviceVariation,
    referenceDate: isValidIsoDate(obj.referenceDate)
      ? obj.referenceDate
      : defaults.referenceDate,
    checkedDocumentIds,
    userDrafts,
  };
}

export function loadGuideState(customStorage) {
  const defaults = getDefaultGuideState();
  const storage = getSafeStorage(customStorage);
  try {
    const raw = storage ? storage.getItem(STORAGE_KEY) : memoryFallback;
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return sanitizeStoredGuideState(parsed);
  } catch {
    return defaults;
  }
}

export function saveGuideState(nextState, customStorage) {
  const safePayload = sanitizeStoredGuideState(nextState);
  const serialized = JSON.stringify(safePayload);
  const storage = getSafeStorage(customStorage);

  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, serialized);
      return { persisted: true, backend: 'localStorage', warning: null };
    } catch {
      memoryFallback = serialized;
      return {
        persisted: false,
        backend: 'memory',
        warning: 'Browser storage is full or restricted; notes are kept in memory for this session only.',
      };
    }
  }

  memoryFallback = serialized;
  return {
    persisted: false,
    backend: 'memory',
    warning:
      typeof window !== 'undefined'
        ? 'Browser storage is unavailable; notes are kept in memory for this session only.'
        : null,
  };
}

export function clearGuideState(customStorage) {
  memoryFallback = null;
  const storage = getSafeStorage(customStorage);
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
      return { cleared: true, warning: null };
    } catch {
      return {
        cleared: false,
        warning: 'Could not remove browser storage entry automatically; clear site data in browser settings if needed.',
      };
    }
  }
  return { cleared: true, warning: null };
}
