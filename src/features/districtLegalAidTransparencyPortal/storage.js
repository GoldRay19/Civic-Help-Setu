/**
 * @file storage.js
 * @description Consent-gated browser persistence for the District Legal Aid
 * Transparency Portal (#6437).
 *
 * Privacy guarantees:
 * - ZERO writes to `localStorage` until `consentGranted === true`.
 * - Withdrawing consent immediately deletes the stored payload.
 * - Pre-save stripping of disallowed upload keys and PII redaction of text notes.
 * - Safe recovery from corrupt JSON, schema mismatch, or unavailable storage.
 */

import { SCHEMA_VERSION } from './catalog.js';
import { scrubSensitiveText, stripDisallowedUploadKeys, formatMaskedLocalRef } from './privacy.js';
import { migratePersistedState } from './schemas.js';

export const STORAGE_KEY = 'chs_district_legal_aid_transparency_v1';

const memoryFallback = new Map();

function getStorage(customStorage) {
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

function sanitizeDraftForStorage(draft) {
  if (!draft || typeof draft !== 'object') return null;
  const stripped = stripDisallowedUploadKeys(draft);
  return {
    id: String(stripped.id || '').slice(0, 64),
    issueType: String(stripped.issueType || '').slice(0, 64),
    issueLabel: scrubSensitiveText(stripped.issueLabel || '', { max: 160, multiline: false }),
    escalationPrimary: scrubSensitiveText(stripped.escalationPrimary || '', { max: 200, multiline: false }),
    authorityLevel: scrubSensitiveText(stripped.authorityLevel || '', { max: 60, multiline: false }),
    stateOrUt: scrubSensitiveText(stripped.stateOrUt || '', { max: 80, multiline: false }),
    district: scrubSensitiveText(stripped.district || '', { max: 80, multiline: false }),
    observedDate: String(stripped.observedDate || '').slice(0, 10),
    maskedRef: formatMaskedLocalRef(stripped.maskedRef || ''),
    summary: scrubSensitiveText(stripped.summary || '', { max: 1000, multiline: true }),
    createdAt: String(stripped.createdAt || '').slice(0, 10),
    submitsExternally: false,
    isLegalComplaint: false,
  };
}

function sanitizeMilestoneNoteForStorage(note) {
  if (!note || typeof note !== 'object') return null;
  const stripped = stripDisallowedUploadKeys(note);
  return {
    id: String(stripped.id || '').slice(0, 64),
    milestoneId: String(stripped.milestoneId || '').slice(0, 64),
    milestoneTitle: scrubSensitiveText(stripped.milestoneTitle || '', { max: 160, multiline: false }),
    maskedRef: formatMaskedLocalRef(stripped.maskedRef || ''),
    recordedDate: String(stripped.recordedDate || '').slice(0, 10),
    classification: ['official_copy', 'observation', 'private_note'].includes(stripped.classification)
      ? stripped.classification
      : 'observation',
    note: scrubSensitiveText(stripped.note || '', { max: 500, multiline: false }),
    verifiedOfficial: false,
    submittedExternally: false,
  };
}

export function clearPortalState(customStorage) {
  memoryFallback.delete(STORAGE_KEY);
  const store = getStorage(customStorage);
  if (!store) return true;
  try {
    store.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

export function loadPortalState(customStorage) {
  const store = getStorage(customStorage);
  let rawText;
  if (store) {
    try {
      rawText = store.getItem(STORAGE_KEY);
    } catch {
      rawText = memoryFallback.get(STORAGE_KEY) || null;
    }
  } else {
    rawText = memoryFallback.get(STORAGE_KEY) || null;
  }

  if (!rawText) {
    return { state: null, recoveredFromCorruption: false };
  }

  try {
    const parsed = JSON.parse(rawText);
    const migrated = migratePersistedState(parsed);
    if (!migrated || migrated.consentGranted !== true) {
      clearPortalState(customStorage);
      return { state: null, recoveredFromCorruption: !migrated };
    }
    return {
      state: {
        ...migrated,
        customState: scrubSensitiveText(migrated.customState, { max: 80, multiline: false }),
        customDistrict: scrubSensitiveText(migrated.customDistrict, { max: 80, multiline: false }),
        milestoneNotes: migrated.milestoneNotes.map(sanitizeMilestoneNoteForStorage).filter(Boolean),
        savedReportDrafts: migrated.savedReportDrafts.map(sanitizeDraftForStorage).filter(Boolean),
      },
      recoveredFromCorruption: false,
    };
  } catch {
    clearPortalState(customStorage);
    return { state: null, recoveredFromCorruption: true };
  }
}

export function savePortalState(state, customStorage) {
  if (!state || state.consentGranted !== true) {
    clearPortalState(customStorage);
    return { saved: false, reason: 'consent_required' };
  }

  const stripped = stripDisallowedUploadKeys(state);
  const payload = {
    schemaVersion: SCHEMA_VERSION,
    consentGranted: true,
    selectedJurisdictionId: String(stripped.selectedJurisdictionId || 'all_india').slice(0, 64),
    customState: scrubSensitiveText(stripped.customState || '', { max: 80, multiline: false }),
    customDistrict: scrubSensitiveText(stripped.customDistrict || '', { max: 80, multiline: false }),
    selectedDepartmentId: String(stripped.selectedDepartmentId || 'district_civil_court').slice(0, 64),
    selectedServiceId: String(stripped.selectedServiceId || 'advice_notice').slice(0, 64),
    selectedTier: String(stripped.selectedTier || 'district').slice(0, 32),
    selectedCategoryId: String(stripped.selectedCategoryId || 'unsure').slice(0, 64),
    checkedDocs: Array.isArray(stripped.checkedDocs)
      ? stripped.checkedDocs.filter((x) => typeof x === 'string').slice(0, 50)
      : [],
    checkedDeclarations: Array.isArray(stripped.checkedDeclarations)
      ? stripped.checkedDeclarations.filter((x) => typeof x === 'string').slice(0, 50)
      : [],
    milestoneNotes: (Array.isArray(stripped.milestoneNotes) ? stripped.milestoneNotes : [])
      .map(sanitizeMilestoneNoteForStorage)
      .filter(Boolean)
      .slice(0, 50),
    savedReportDrafts: (Array.isArray(stripped.savedReportDrafts) ? stripped.savedReportDrafts : [])
      .map(sanitizeDraftForStorage)
      .filter(Boolean)
      .slice(0, 30),
    savedAt: new Date().toISOString().slice(0, 10),
  };

  const serialized = JSON.stringify(payload);
  const store = getStorage(customStorage);
  if (!store) {
    memoryFallback.set(STORAGE_KEY, serialized);
    return { saved: true, backend: 'memory' };
  }

  try {
    store.setItem(STORAGE_KEY, serialized);
    return { saved: true, backend: 'localStorage' };
  } catch {
    memoryFallback.set(STORAGE_KEY, serialized);
    return { saved: true, backend: 'memory' };
  }
}
