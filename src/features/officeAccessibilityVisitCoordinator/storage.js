/**
 * @file storage.js
 * @description SSR-safe local persistence with explicit consent and strict PII/diagnosis stripping
 * for Government Office Accessibility Accommodation Request and Visit Readiness Coordinator (#5507).
 */

import { redactPrivateAndStaffDetails } from './privacy.js';

export const STORAGE_KEY = 'civicbridge_office_accessibility_coordinator_v1';

let memoryFallback = null;

function resolveStorage(explicitStorage) {
  if (explicitStorage) return explicitStorage;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function createEmptyWorkspaceState() {
  return {
    schemaVersion: 1,
    consentToPersist: false,
    selectedOfficeId: 'delhi-saket-sdm-partial',
    selectedNeedIds: [],
    preferredLanguage: 'English',
    preferredReplyFormat: 'Written email or large-print reply',
    visitDate: '',
    appointmentWindow: '',
    practicalNote: '',
    checkedChecklistIds: [],
    correctionSubmissions: [],
    plainLanguage: false,
    highContrast: false,
  };
}

function sanitizeStoredState(raw) {
  const base = createEmptyWorkspaceState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;

  const cleanStringArray = (arr, max = 30) =>
    Array.isArray(arr)
      ? [...new Set(arr.filter((v) => typeof v === 'string' && v.trim()).map((v) => v.trim()))].slice(0, max)
      : [];

  return {
    ...base,
    consentToPersist: raw.consentToPersist === true,
    selectedOfficeId:
      typeof raw.selectedOfficeId === 'string' && raw.selectedOfficeId.trim()
        ? raw.selectedOfficeId.trim()
        : base.selectedOfficeId,
    selectedNeedIds: cleanStringArray(raw.selectedNeedIds),
    preferredLanguage:
      typeof raw.preferredLanguage === 'string'
        ? redactPrivateAndStaffDetails(raw.preferredLanguage).slice(0, 60) || base.preferredLanguage
        : base.preferredLanguage,
    preferredReplyFormat:
      typeof raw.preferredReplyFormat === 'string'
        ? redactPrivateAndStaffDetails(raw.preferredReplyFormat).slice(0, 120) || base.preferredReplyFormat
        : base.preferredReplyFormat,
    visitDate: typeof raw.visitDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.visitDate) ? raw.visitDate : '',
    appointmentWindow:
      typeof raw.appointmentWindow === 'string'
        ? redactPrivateAndStaffDetails(raw.appointmentWindow).slice(0, 80)
        : '',
    practicalNote:
      typeof raw.practicalNote === 'string'
        ? redactPrivateAndStaffDetails(raw.practicalNote).slice(0, 400)
        : '',
    checkedChecklistIds: cleanStringArray(raw.checkedChecklistIds, 50),
    correctionSubmissions: Array.isArray(raw.correctionSubmissions)
      ? raw.correctionSubmissions.slice(0, 25).filter((item) => item && typeof item === 'object')
      : [],
    plainLanguage: raw.plainLanguage === true,
    highContrast: raw.highContrast === true,
  };
}

export function loadWorkspaceState(explicitStorage) {
  const storage = resolveStorage(explicitStorage);
  try {
    const rawText = storage ? storage.getItem(STORAGE_KEY) : memoryFallback;
    if (!rawText) return createEmptyWorkspaceState();
    const parsed = JSON.parse(rawText);
    if (!parsed || parsed.consentToPersist !== true) {
      return createEmptyWorkspaceState();
    }
    return sanitizeStoredState(parsed);
  } catch {
    return createEmptyWorkspaceState();
  }
}

export function saveWorkspaceState(state, explicitStorage) {
  const safeState = sanitizeStoredState(state);
  const storage = resolveStorage(explicitStorage);

  if (!safeState.consentToPersist) {
    clearWorkspaceState(storage);
    return false;
  }

  try {
    const serialized = JSON.stringify(safeState);
    if (storage) {
      storage.setItem(STORAGE_KEY, serialized);
    } else {
      memoryFallback = serialized;
    }
    return true;
  } catch {
    return false;
  }
}

export function clearWorkspaceState(explicitStorage) {
  const storage = resolveStorage(explicitStorage);
  memoryFallback = null;
  try {
    if (storage) storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
