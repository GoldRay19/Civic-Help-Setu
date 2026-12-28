/**
 * Privacy-by-default, consent-gated local browser persistence for Issue #5234.
 *
 * Security & privacy invariants:
 *  - Memory-only by default; writes to localStorage ONLY when `consentGranted === true`.
 *  - Routed strictly through `safeStorageWrite` under allowlisted key
 *    `chs_msw_facility_compliance_v1` in `sensitiveStorageGuardService.js`.
 *  - Never persists raw file bytes, Aadhaar, PAN, phones, emails, UPI/IFSC, or credentials.
 *  - Separates user-entered reminders from official dates and keeps user drafts distinct
 *    from official facility records.
 */

import { safeStorageWrite } from '../../services/sensitiveStorageGuardService.js';
import { sanitizePlainText } from '../../utils/safeContent.js';
import { SCHEMA_VERSION, STORAGE_KEY } from './constants.js';
import { hasProhibitedPersonalData, redactTextForPublicView } from './provenanceAndValidation.js';

export function createEmptyWorkspaceState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    consentGranted: false,
    checkedChecklistIds: [],
    reminders: [],
    evidenceMetadata: [],
    localObservations: [],
    localCorrections: [],
    updatedAt: '',
  };
}

function getSafeStorage(explicitStorage) {
  if (explicitStorage) return explicitStorage;
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

function sanitizeWorkspaceState(raw) {
  const base = createEmptyWorkspaceState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;

  const sanitizeArray = (arr, maxLen = 50) => (Array.isArray(arr) ? arr.slice(0, maxLen) : []);

  return {
    schemaVersion: SCHEMA_VERSION,
    consentGranted: raw.consentGranted === true,
    checkedChecklistIds: sanitizeArray(raw.checkedChecklistIds, 20).filter((id) => typeof id === 'string'),
    reminders: sanitizeArray(raw.reminders, 40).map((r) => ({
      id: sanitizePlainText(String(r?.id || ''), { max: 60, multiline: false }),
      facilityId: sanitizePlainText(String(r?.facilityId || ''), { max: 80, multiline: false }),
      facilityName: redactTextForPublicView(r?.facilityName || '', { max: 140, multiline: false }),
      reminderDate: sanitizePlainText(String(r?.reminderDate || ''), { max: 20, multiline: false }),
      dateSource: 'user_entered_reminder_date',
      isOfficialDeadline: false,
      note: redactTextForPublicView(r?.note || '', { max: 300, multiline: false }),
      createdAt: sanitizePlainText(String(r?.createdAt || ''), { max: 20, multiline: false }),
    })),
    evidenceMetadata: sanitizeArray(raw.evidenceMetadata, 25).map((e) => ({
      id: sanitizePlainText(String(e?.id || ''), { max: 60, multiline: false }),
      fileName: redactTextForPublicView(e?.fileName || '', { max: 120, multiline: false }),
      mimeType: sanitizePlainText(String(e?.mimeType || ''), { max: 60, multiline: false }),
      sizeBytes: Number.isFinite(Number(e?.sizeBytes)) ? Number(e.sizeBytes) : 0,
      privateByDefault: true,
      rawBytesPersisted: false,
      exifStrippedConfirmed: Boolean(e?.exifStrippedConfirmed),
      addedAt: sanitizePlainText(String(e?.addedAt || ''), { max: 20, multiline: false }),
    })),
    localObservations: sanitizeArray(raw.localObservations, 30),
    localCorrections: sanitizeArray(raw.localCorrections, 30),
    updatedAt: sanitizePlainText(String(raw.updatedAt || ''), { max: 40, multiline: false }),
  };
}

export function loadWorkspaceState(storageOverride = null) {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return createEmptyWorkspaceState();
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyWorkspaceState();
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.schemaVersion !== SCHEMA_VERSION) return createEmptyWorkspaceState();
    return sanitizeWorkspaceState(parsed);
  } catch {
    return createEmptyWorkspaceState();
  }
}

export function saveWorkspaceState(state, storageOverride = null) {
  const storage = getSafeStorage(storageOverride);
  if (hasProhibitedPersonalData(state)) {
    throw new Error('Cannot store prohibited personal identifiers, phone numbers, emails, or credentials.');
  }
  const clean = {
    ...sanitizeWorkspaceState(state),
    updatedAt: new Date().toISOString(),
  };
  if (!clean.consentGranted) {
    if (storage) storage.removeItem(STORAGE_KEY);
    return clean;
  }
  if (!storage) {
    throw new Error('Browser storage is unavailable.');
  }
  const ok = safeStorageWrite(STORAGE_KEY, clean, storage);
  if (!ok) {
    throw new Error('Storage guard blocked write: ensure key is allowlisted and contains zero sensitive identifiers.');
  }
  return clean;
}

export function clearWorkspaceState(storageOverride = null) {
  const storage = getSafeStorage(storageOverride);
  try {
    if (storage) storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
