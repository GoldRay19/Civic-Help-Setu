/**
 * Privacy-by-default, consent-gated local storage and sanitized JSON draft
 * export/import for Issue #4900:
 * Public Childcare Service Quality, Capacity and Inspection Record Explorer.
 *
 * - Default mode is memory-only (nothing persisted unless explicit device-local consent is given).
 * - Consent-enabled writes go strictly through `safeStorageWrite` under allowlisted
 *   key `chs_public_childcare_explorer_v1`.
 * - Rejects children's names, photos/videos, attendance registers, OTPs, passwords,
 *   Aadhaar, PAN, phone, and email before persistence or export.
 * - Resets checklist ticks automatically if the official facility revision changes.
 */

import { safeStorageWrite } from '../../services/sensitiveStorageGuardService.js';
import { sanitizePlainText } from '../../utils/safeContent.js';
import {
  CHILDCARE_EXPLORER_SCHEMA_VERSION,
  PROGRESS_STATUSES,
  scanChildPrivacyAndSensitiveInput,
} from './publicChildcareExplorerModel.js';

export const CHILDCARE_EXPLORER_STORAGE_KEY = 'chs_public_childcare_explorer_v1';

export function createInitialChildcareProgress(facility = null) {
  return {
    schemaVersion: CHILDCARE_EXPLORER_SCHEMA_VERSION,
    consentGranted: false,
    facilityId: facility?.id || '',
    facilityRevision: facility?.revision || 1,
    jurisdictionLabel: facility?.jurisdictionLabel || '',
    status: 'not_started',
    comparedFacilityIds: [],
    completedChecklistIds: [],
    notes: '',
    updatedAt: '',
  };
}

function getStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function sanitizeProgress(raw, fallbackFacility = null) {
  const base = createInitialChildcareProgress(fallbackFacility);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;

  const comparedFacilityIds = Array.isArray(raw.comparedFacilityIds)
    ? raw.comparedFacilityIds.filter((id) => typeof id === 'string' && id.length <= 120).slice(0, 3)
    : [];
  const completedChecklistIds = Array.isArray(raw.completedChecklistIds)
    ? raw.completedChecklistIds.filter((id) => typeof id === 'string' && id.length <= 80).slice(0, 20)
    : [];

  return {
    schemaVersion: CHILDCARE_EXPLORER_SCHEMA_VERSION,
    consentGranted: raw.consentGranted === true,
    facilityId: sanitizePlainText(String(raw.facilityId || base.facilityId), { max: 120, multiline: false }),
    facilityRevision: Number.isInteger(raw.facilityRevision) && raw.facilityRevision > 0 ? raw.facilityRevision : 1,
    jurisdictionLabel: sanitizePlainText(String(raw.jurisdictionLabel || base.jurisdictionLabel), {
      max: 160,
      multiline: false,
    }),
    status: PROGRESS_STATUSES.includes(raw.status) ? raw.status : 'not_started',
    comparedFacilityIds,
    completedChecklistIds,
    notes: sanitizePlainText(String(raw.notes || ''), { max: 800, multiline: true }),
    updatedAt: sanitizePlainText(String(raw.updatedAt || ''), { max: 40, multiline: false }),
  };
}

export function readChildcareExplorerProgress(storage = getStorage()) {
  if (!storage) return createInitialChildcareProgress();
  const raw = storage.getItem(CHILDCARE_EXPLORER_STORAGE_KEY);
  if (!raw) return createInitialChildcareProgress();
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Saved local childcare explorer progress is corrupted.');
  }
  return sanitizeProgress(parsed);
}

export function saveChildcareExplorerProgress(entry, storage = getStorage()) {
  if (!storage) throw new Error('Browser storage is unavailable.');
  const privacy = scanChildPrivacyAndSensitiveInput(entry);
  if (!privacy.safe) throw new Error(privacy.message);

  const sanitized = {
    ...sanitizeProgress(entry),
    updatedAt: new Date().toISOString(),
  };

  if (!sanitized.consentGranted) {
    storage.removeItem(CHILDCARE_EXPLORER_STORAGE_KEY);
    return createInitialChildcareProgress();
  }

  const ok = safeStorageWrite(CHILDCARE_EXPLORER_STORAGE_KEY, sanitized, storage);
  if (!ok) {
    throw new Error('Storage guard rejected saving progress. Remove any child-level or sensitive data.');
  }
  return sanitized;
}

export function deleteChildcareExplorerProgress(storage = getStorage()) {
  if (!storage) return;
  storage.removeItem(CHILDCARE_EXPLORER_STORAGE_KEY);
}

export function exportChildcareDraftJson(progress, facility = null) {
  const safe = sanitizeProgress(progress, facility);
  const privacy = scanChildPrivacyAndSensitiveInput(safe);
  if (!privacy.safe) {
    throw new Error(privacy.message);
  }
  return JSON.stringify(
    {
      schemaVersion: CHILDCARE_EXPLORER_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      childPrivacyNotice: 'Facility-level draft only. Zero child names, photos, or attendance logs.',
      progress: {
        ...safe,
        consentGranted: false,
      },
    },
    null,
    2
  );
}

export function importChildcareDraftJson(rawText, currentFacility = null) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    throw new Error('Paste a valid JSON childcare explorer draft first.');
  }
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Could not parse childcare explorer draft JSON.');
  }
  const candidate = parsed?.progress || parsed;
  const privacy = scanChildPrivacyAndSensitiveInput(candidate);
  if (!privacy.safe) {
    throw new Error(privacy.message);
  }
  const sanitized = sanitizeProgress(candidate, currentFacility);
  let revisionResetNotice = '';
  if (
    currentFacility &&
    sanitized.facilityId === currentFacility.id &&
    sanitized.facilityRevision !== currentFacility.revision
  ) {
    sanitized.completedChecklistIds = [];
    sanitized.facilityRevision = currentFacility.revision;
    revisionResetNotice =
      'Official facility record was updated since this draft was saved; checklist ticks were reset for re-verification.';
  }
  return {
    progress: sanitized,
    revisionResetNotice,
  };
}
