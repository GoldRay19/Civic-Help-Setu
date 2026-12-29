/**
 * @file storage.js
 * @description Offline-first, sanitized localStorage persistence with safe
 * in-memory fallback when storage is unavailable, blocked, or over quota (#7286).
 */

import { sanitizePlainText } from '../../utils/safeContent.js';
import {
  ALLOWED_CARD_STATUSES,
  ALLOWED_DISABILITY_CERT_TYPES,
  ALLOWED_DOMICILE_STATUSES,
  ALLOWED_PASS_CATEGORIES,
  ALLOWED_SERVICE_CLASSES,
  ALLOWED_STUDENT_MODES,
  ALLOWED_WORKFLOWS,
  isValidIsoDate,
} from './schema.js';
import { sanitizeDraftForStorage } from './privacy.js';

export const STORAGE_KEY = 'chs:state-bus-pass-rules-engine:v1';

const DEFAULT_STATE = Object.freeze({
  persistLocally: true,
  operatorId: 'maharashtra_msrtc',
  passCategory: 'student',
  workflow: 'new_application',
  serviceClass: 'ordinary',
  cardStatus: 'not_applied',
  domicileStatus: 'state_resident',
  studentMode: 'regular_recognized',
  hasInstitutionAttestation: false,
  applicantAge: '',
  disabilityPercent: '',
  disabilityCertType: 'permanent_udid',
  needsEscort: false,
  expiryDate: '',
  selectedRejectionCode: 'none',
  checkedDocIds: [],
  savedCorrectionDrafts: [],
});

let memoryFallback = null;

export function getDefaultWorkspaceState() {
  return {
    ...DEFAULT_STATE,
    checkedDocIds: [],
    savedCorrectionDrafts: [],
  };
}

function getSafeStorage(customStorage) {
  if (customStorage) return customStorage;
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
  if (!raw || typeof raw !== 'object') return getDefaultWorkspaceState();
  const base = getDefaultWorkspaceState();
  const age =
    raw.applicantAge === '' || raw.applicantAge === null || raw.applicantAge === undefined
      ? ''
      : String(raw.applicantAge).replace(/[^\d]/g, '').slice(0, 3);
  const pct =
    raw.disabilityPercent === '' ||
    raw.disabilityPercent === null ||
    raw.disabilityPercent === undefined
      ? ''
      : String(raw.disabilityPercent).replace(/[^\d.]/g, '').slice(0, 5);

  return {
    persistLocally: raw.persistLocally !== false,
    operatorId: sanitizePlainText(String(raw.operatorId || base.operatorId), {
      max: 40,
      multiline: false,
    }),
    passCategory: ALLOWED_PASS_CATEGORIES.includes(raw.passCategory)
      ? raw.passCategory
      : base.passCategory,
    workflow: ALLOWED_WORKFLOWS.includes(raw.workflow) ? raw.workflow : base.workflow,
    serviceClass: ALLOWED_SERVICE_CLASSES.includes(raw.serviceClass)
      ? raw.serviceClass
      : base.serviceClass,
    cardStatus: ALLOWED_CARD_STATUSES.includes(raw.cardStatus)
      ? raw.cardStatus
      : base.cardStatus,
    domicileStatus: ALLOWED_DOMICILE_STATUSES.includes(raw.domicileStatus)
      ? raw.domicileStatus
      : base.domicileStatus,
    studentMode: ALLOWED_STUDENT_MODES.includes(raw.studentMode)
      ? raw.studentMode
      : base.studentMode,
    hasInstitutionAttestation: Boolean(raw.hasInstitutionAttestation),
    applicantAge: age,
    disabilityPercent: pct,
    disabilityCertType: ALLOWED_DISABILITY_CERT_TYPES.includes(raw.disabilityCertType)
      ? raw.disabilityCertType
      : base.disabilityCertType,
    needsEscort: Boolean(raw.needsEscort),
    expiryDate: isValidIsoDate(raw.expiryDate) ? raw.expiryDate : '',
    selectedRejectionCode: sanitizePlainText(String(raw.selectedRejectionCode || 'none'), {
      max: 60,
      multiline: false,
    }),
    checkedDocIds: Array.isArray(raw.checkedDocIds)
      ? raw.checkedDocIds
          .filter((id) => typeof id === 'string')
          .map((id) => sanitizePlainText(id, { max: 80, multiline: false }))
          .slice(0, 100)
      : [],
    savedCorrectionDrafts: Array.isArray(raw.savedCorrectionDrafts)
      ? raw.savedCorrectionDrafts
          .filter((item) => item && typeof item === 'object')
          .map((item) => sanitizeDraftForStorage(item))
          .slice(0, 20)
      : [],
  };
}

export function loadWorkspaceState(customStorage = null) {
  const storage = getSafeStorage(customStorage);
  if (!storage) {
    return {
      state: normalizeState(memoryFallback),
      usedFallback: true,
      storageError: '',
    };
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return { state: getDefaultWorkspaceState(), usedFallback: false, storageError: '' };
    }
    const parsed = JSON.parse(raw);
    return { state: normalizeState(parsed), usedFallback: false, storageError: '' };
  } catch {
    return {
      state: normalizeState(memoryFallback),
      usedFallback: true,
      storageError: 'Local browser storage could not be read; using temporary session memory.',
    };
  }
}

export function saveWorkspaceState(state, customStorage = null) {
  const normalized = normalizeState(state);
  if (!normalized.persistLocally) {
    memoryFallback = normalized;
    return { ok: true, usedFallback: true, error: '' };
  }
  const storage = getSafeStorage(customStorage);
  if (!storage) {
    memoryFallback = normalized;
    return { ok: true, usedFallback: true, error: '' };
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    memoryFallback = null;
    return { ok: true, usedFallback: false, error: '' };
  } catch {
    memoryFallback = normalized;
    return {
      ok: false,
      usedFallback: true,
      error: 'Could not save to browser storage (blocked or full). Data kept in session memory only.',
    };
  }
}

export function clearWorkspaceState(customStorage = null) {
  memoryFallback = null;
  const storage = getSafeStorage(customStorage);
  if (!storage) return { ok: true, error: '' };
  try {
    storage.removeItem(STORAGE_KEY);
    return { ok: true, error: '' };
  } catch {
    return {
      ok: false,
      error: 'Could not clear browser storage directly; clear site data in your browser settings.',
    };
  }
}
