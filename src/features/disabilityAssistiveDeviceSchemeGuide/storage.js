/**
 * @file storage.js
 * @description Offline-first localStorage persistence with automatic pre-save PII
 * redaction and safe in-memory fallback for SSR or restricted browsers (#7294).
 */

import {
  sanitizeFollowUpForStorage,
  sanitizeMaintenanceDraftForStorage,
} from './privacy.js';
import { FEATURE_ID, SCHEMA_VERSION } from './schema.js';

export const STORAGE_KEY = `chs:${FEATURE_ID}:v1`;

const EMPTY_STATE = {
  schemaVersion: SCHEMA_VERSION,
  checkedItems: [],
  followUps: [],
  maintenanceDrafts: [],
  communicationPreference: 'plain_text',
  caregiverAssisted: false,
  updatedAt: '',
};

let memoryFallback = null;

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

function normalizeState(raw) {
  if (!raw || typeof raw !== 'object') return { ...EMPTY_STATE };
  const checkedItems = Array.isArray(raw.checkedItems)
    ? raw.checkedItems.filter((item) => typeof item === 'string').slice(0, 60)
    : [];
  const followUps = Array.isArray(raw.followUps)
    ? raw.followUps
        .filter((item) => item && typeof item === 'object' && item.id)
        .map(sanitizeFollowUpForStorage)
        .slice(0, 50)
    : [];
  const maintenanceDrafts = Array.isArray(raw.maintenanceDrafts)
    ? raw.maintenanceDrafts
        .filter((item) => item && typeof item === 'object' && item.id)
        .map(sanitizeMaintenanceDraftForStorage)
        .slice(0, 30)
    : [];

  return {
    schemaVersion: SCHEMA_VERSION,
    checkedItems,
    followUps,
    maintenanceDrafts,
    communicationPreference:
      typeof raw.communicationPreference === 'string'
        ? raw.communicationPreference
        : 'plain_text',
    caregiverAssisted: Boolean(raw.caregiverAssisted),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
  };
}

export function loadGuideState() {
  const storage = getStorage();
  if (!storage) {
    return normalizeState(memoryFallback);
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { ...EMPTY_STATE };
    return normalizeState(JSON.parse(raw));
  } catch {
    return normalizeState(memoryFallback);
  }
}

export function saveGuideState(nextState) {
  const normalized = normalizeState({
    ...nextState,
    updatedAt: new Date().toISOString().slice(0, 19),
  });
  memoryFallback = normalized;
  const storage = getStorage();
  if (!storage) {
    return { saved: true, storageMode: 'memory', state: normalized };
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    return { saved: true, storageMode: 'localStorage', state: normalized };
  } catch {
    return { saved: true, storageMode: 'memory', state: normalized };
  }
}

export function clearGuideState() {
  memoryFallback = null;
  const storage = getStorage();
  if (!storage) return { cleared: true, storageMode: 'memory' };
  try {
    storage.removeItem(STORAGE_KEY);
    return { cleared: true, storageMode: 'localStorage' };
  } catch {
    return { cleared: true, storageMode: 'memory' };
  }
}
