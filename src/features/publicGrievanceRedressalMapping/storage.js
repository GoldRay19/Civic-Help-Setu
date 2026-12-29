/**
 * @file storage.js
 * @description Safe offline-first localStorage persistence for both the citizen
 * navigator workspace and local administrator mapping preview sandbox (#7307).
 * Falls back cleanly to in-memory state when storage is unavailable, blocked,
 * or corrupted. Redacts free text before saving.
 */

import {
  DEFAULT_MAPPING_RULES,
  ENGINE_META,
  INITIAL_VERSION_HISTORY,
} from './catalog.js';
import { redactCivicText, sanitizeFollowUpEntry } from './privacy.js';

export const CITIZEN_STORAGE_KEY = 'chs:grievance-mapping:citizen:v1';
export const ADMIN_STORAGE_KEY = 'chs:grievance-mapping:admin:v1';

const memoryStore = new Map();

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Access denied (privacy mode / sandbox)
  }
  return null;
}

function readRaw(key) {
  const store = getStorage();
  if (store) {
    try {
      return store.getItem(key);
    } catch {
      return memoryStore.get(key) || null;
    }
  }
  return memoryStore.get(key) || null;
}

function writeRaw(key, value) {
  const store = getStorage();
  if (store) {
    try {
      store.setItem(key, value);
      return true;
    } catch {
      memoryStore.set(key, value);
      return false;
    }
  }
  memoryStore.set(key, value);
  return true;
}

function removeRaw(key) {
  const store = getStorage();
  if (store) {
    try {
      store.removeItem(key);
    } catch {
      // ignore
    }
  }
  memoryStore.delete(key);
}

export const DEFAULT_CITIZEN_STATE = {
  stateId: 'maharashtra',
  localityType: 'urban_ulb',
  categoryId: 'water_supply',
  priorFilingStatus: 'not_filed',
  daysSinceFiled: '',
  isEmergency: false,
  description: '',
  checkedChecklistIds: [],
  followUpEntries: [],
};

export function loadCitizenState() {
  const raw = readRaw(CITIZEN_STORAGE_KEY);
  if (!raw) return { ...DEFAULT_CITIZEN_STATE, warnings: [] };
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { ...DEFAULT_CITIZEN_STATE, warnings: ['Saved local draft was unreadable and reset.'] };
    }
    return {
      stateId: typeof parsed.stateId === 'string' ? parsed.stateId : DEFAULT_CITIZEN_STATE.stateId,
      localityType:
        typeof parsed.localityType === 'string'
          ? parsed.localityType
          : DEFAULT_CITIZEN_STATE.localityType,
      categoryId:
        typeof parsed.categoryId === 'string'
          ? parsed.categoryId
          : DEFAULT_CITIZEN_STATE.categoryId,
      priorFilingStatus:
        typeof parsed.priorFilingStatus === 'string'
          ? parsed.priorFilingStatus
          : DEFAULT_CITIZEN_STATE.priorFilingStatus,
      daysSinceFiled:
        parsed.daysSinceFiled === undefined || parsed.daysSinceFiled === null
          ? ''
          : String(parsed.daysSinceFiled),
      isEmergency: Boolean(parsed.isEmergency),
      description: redactCivicText(parsed.description || '', { max: 1000, multiline: true }),
      checkedChecklistIds: Array.isArray(parsed.checkedChecklistIds)
        ? parsed.checkedChecklistIds.filter((id) => typeof id === 'string')
        : [],
      followUpEntries: Array.isArray(parsed.followUpEntries)
        ? parsed.followUpEntries.map(sanitizeFollowUpEntry)
        : [],
      warnings: [],
    };
  } catch {
    return {
      ...DEFAULT_CITIZEN_STATE,
      warnings: ['Corrupted local draft could not be loaded; defaults restored.'],
    };
  }
}

export function saveCitizenState(state) {
  const payload = {
    stateId: state.stateId || DEFAULT_CITIZEN_STATE.stateId,
    localityType: state.localityType || DEFAULT_CITIZEN_STATE.localityType,
    categoryId: state.categoryId || DEFAULT_CITIZEN_STATE.categoryId,
    priorFilingStatus: state.priorFilingStatus || DEFAULT_CITIZEN_STATE.priorFilingStatus,
    daysSinceFiled: state.daysSinceFiled ?? '',
    isEmergency: Boolean(state.isEmergency),
    description: redactCivicText(state.description || '', { max: 1000, multiline: true }),
    checkedChecklistIds: Array.isArray(state.checkedChecklistIds)
      ? state.checkedChecklistIds
      : [],
    followUpEntries: Array.isArray(state.followUpEntries)
      ? state.followUpEntries.map(sanitizeFollowUpEntry)
      : [],
  };
  return writeRaw(CITIZEN_STORAGE_KEY, JSON.stringify(payload));
}

export function clearCitizenState() {
  removeRaw(CITIZEN_STORAGE_KEY);
}

export function loadAdminMappingState() {
  const raw = readRaw(ADMIN_STORAGE_KEY);
  if (!raw) {
    return {
      activeVersion: ENGINE_META.activeVersion,
      rules: DEFAULT_MAPPING_RULES.map((r) => ({ ...r })),
      history: INITIAL_VERSION_HISTORY.map((h) => ({ ...h })),
      warnings: [],
    };
  }
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.rules) || !Array.isArray(parsed.history)) {
      return {
        activeVersion: ENGINE_META.activeVersion,
        rules: DEFAULT_MAPPING_RULES.map((r) => ({ ...r })),
        history: INITIAL_VERSION_HISTORY.map((h) => ({ ...h })),
        warnings: ['Saved local mapping overrides were invalid; factory catalog restored.'],
      };
    }
    return {
      activeVersion:
        typeof parsed.activeVersion === 'string'
          ? parsed.activeVersion
          : ENGINE_META.activeVersion,
      rules: parsed.rules,
      history: parsed.history,
      warnings: [],
    };
  } catch {
    return {
      activeVersion: ENGINE_META.activeVersion,
      rules: DEFAULT_MAPPING_RULES.map((r) => ({ ...r })),
      history: INITIAL_VERSION_HISTORY.map((h) => ({ ...h })),
      warnings: ['Corrupted local admin mapping data; factory catalog restored.'],
    };
  }
}

export function saveAdminMappingState(state) {
  return writeRaw(
    ADMIN_STORAGE_KEY,
    JSON.stringify({
      activeVersion: state.activeVersion,
      rules: state.rules,
      history: state.history,
    }),
  );
}

export function resetAdminMappingState() {
  removeRaw(ADMIN_STORAGE_KEY);
  return {
    activeVersion: ENGINE_META.activeVersion,
    rules: DEFAULT_MAPPING_RULES.map((r) => ({ ...r })),
    history: INITIAL_VERSION_HISTORY.map((h) => ({ ...h })),
  };
}
