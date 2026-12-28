/**
 * @file governmentSchoolBuildingSafetyStorage.js
 * @description Account-less & user-scoped consent-gated private draft storage
 * for the Government School Building Safety Audit (#4290).
 *
 * Security & privacy invariants:
 * - Registered in `sensitiveStorageGuardService.js` under `chs_gov_school_building_safety_v1`.
 * - Works without an account (`guest-device` scope) and isolates signed-in users
 *   by opaque scope ID (`user_<id>`) so cross-user draft access is prevented.
 * - Refuses writes without explicit user consent and blocks any PII/credentials.
 * - Never persists raw file bytes or unstripped attachments.
 */

import { safeStorageWrite } from './sensitiveStorageGuardService.js';
import {
  detectSchoolSafetyPii,
  redactSchoolSafetyText,
} from './governmentSchoolBuildingSafetyService.js';
import { INSPECTION_DIMENSIONS } from '../features/government-school-building-safety/schemas/governmentSchoolBuildingSafetySchema.js';

export const SCHOOL_SAFETY_STORAGE_KEY = 'chs_gov_school_building_safety_v1';
export const SCHOOL_SAFETY_DRAFT_SCHEMA_VERSION = '1.1.0';

function getStorage(storageArg) {
  if (storageArg) return storageArg;
  if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  return null;
}

export function normalizeAccountScope(accountScope = 'guest-device') {
  const cleaned = String(accountScope || 'guest-device')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 64);
  return cleaned || 'guest-device';
}

function readEnvelope(storage) {
  if (!storage) {
    return { schemaVersion: SCHOOL_SAFETY_DRAFT_SCHEMA_VERSION, consentGranted: false, scopes: {} };
  }
  try {
    const raw = storage.getItem(SCHOOL_SAFETY_STORAGE_KEY);
    if (!raw) {
      return { schemaVersion: SCHOOL_SAFETY_DRAFT_SCHEMA_VERSION, consentGranted: false, scopes: {} };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { schemaVersion: SCHOOL_SAFETY_DRAFT_SCHEMA_VERSION, consentGranted: false, scopes: {} };
    }
    return {
      schemaVersion: SCHOOL_SAFETY_DRAFT_SCHEMA_VERSION,
      consentGranted: Boolean(parsed.consentGranted),
      scopes: parsed.scopes && typeof parsed.scopes === 'object' ? parsed.scopes : {},
    };
  } catch {
    return { schemaVersion: SCHOOL_SAFETY_DRAFT_SCHEMA_VERSION, consentGranted: false, scopes: {} };
  }
}

export function createEmptyDraft() {
  return {
    schemaVersion: SCHOOL_SAFETY_DRAFT_SCHEMA_VERSION,
    schoolAlias: '',
    udiseCode: '',
    stateCode: 'ALL',
    districtOrWard: '',
    schoolType: 'government',
    dimensions: Object.fromEntries(INSPECTION_DIMENSIONS.map((d) => [d, 60])),
    checkedItemIds: [],
    observations: {},
    status: 'reported',
    statusHistory: [],
    evidenceInventory: [],
    appeals: [],
    lowBandwidth: false,
    updatedAt: null,
  };
}

export function loadDraftState(accountScope = 'guest-device', storageArg) {
  const storage = getStorage(storageArg);
  const envelope = readEnvelope(storage);
  const scope = normalizeAccountScope(accountScope);
  const scoped = envelope.scopes[scope];
  const base = createEmptyDraft();

  if (!scoped || typeof scoped !== 'object') {
    return { consentGranted: envelope.consentGranted, scope, draft: base };
  }

  return {
    consentGranted: envelope.consentGranted,
    scope,
    draft: {
      ...base,
      schoolAlias: redactSchoolSafetyText(scoped.schoolAlias || '', 100),
      udiseCode: /^\d{11}$/.test(String(scoped.udiseCode || '')) ? String(scoped.udiseCode) : '',
      stateCode: typeof scoped.stateCode === 'string' ? scoped.stateCode : 'ALL',
      districtOrWard: redactSchoolSafetyText(scoped.districtOrWard || '', 80),
      schoolType: typeof scoped.schoolType === 'string' ? scoped.schoolType : 'government',
      dimensions: scoped.dimensions && typeof scoped.dimensions === 'object' ? { ...base.dimensions, ...scoped.dimensions } : base.dimensions,
      checkedItemIds: Array.isArray(scoped.checkedItemIds) ? [...new Set(scoped.checkedItemIds)].slice(0, 60) : [],
      observations: scoped.observations && typeof scoped.observations === 'object'
        ? Object.fromEntries(
            Object.entries(scoped.observations).map(([k, v]) => [k, redactSchoolSafetyText(v, 500)])
          )
        : {},
      status: typeof scoped.status === 'string' ? scoped.status : 'reported',
      statusHistory: Array.isArray(scoped.statusHistory) ? scoped.statusHistory.slice(-25) : [],
      evidenceInventory: Array.isArray(scoped.evidenceInventory)
        ? scoped.evidenceInventory.slice(0, 10).map((item) => ({
            id: String(item.id || ''),
            displayName: redactSchoolSafetyText(item.displayName || '', 80),
            mime: String(item.mime || ''),
            bytes: Number(item.bytes) || 0,
            sha256: String(item.sha256 || ''),
            metadataRemoved: Array.isArray(item.metadataRemoved) ? item.metadataRemoved : [],
            warnings: Array.isArray(item.warnings) ? item.warnings : [],
            preparedAt: String(item.preparedAt || ''),
          }))
        : [],
      appeals: Array.isArray(scoped.appeals) ? scoped.appeals.slice(0, 20) : [],
      lowBandwidth: Boolean(scoped.lowBandwidth),
      updatedAt: scoped.updatedAt || null,
    },
  };
}

export function saveDraftState(
  { consentGranted, draft, accountScope = 'guest-device' },
  storageArg
) {
  const storage = getStorage(storageArg);
  if (!consentGranted) {
    return { saved: false, reason: 'CONSENT_REQUIRED' };
  }
  if (!storage) {
    return { saved: false, reason: 'STORAGE_UNAVAILABLE' };
  }

  const piiCheck = detectSchoolSafetyPii({
    schoolAlias: draft?.schoolAlias || '',
    districtOrWard: draft?.districtOrWard || '',
    observations: draft?.observations || {},
    appeals: draft?.appeals || [],
  });
  if (piiCheck.hasSensitiveData) {
    return {
      saved: false,
      reason: 'SENSITIVE_DATA_BLOCKED',
      matches: piiCheck.matches,
    };
  }

  const scope = normalizeAccountScope(accountScope);
  const envelope = readEnvelope(storage);
  const cleanDraft = {
    schemaVersion: SCHOOL_SAFETY_DRAFT_SCHEMA_VERSION,
    schoolAlias: redactSchoolSafetyText(draft?.schoolAlias || '', 100),
    udiseCode: /^\d{11}$/.test(String(draft?.udiseCode || '')) ? String(draft.udiseCode) : '',
    stateCode: typeof draft?.stateCode === 'string' ? draft.stateCode : 'ALL',
    districtOrWard: redactSchoolSafetyText(draft?.districtOrWard || '', 80),
    schoolType: typeof draft?.schoolType === 'string' ? draft.schoolType : 'government',
    dimensions: draft?.dimensions && typeof draft.dimensions === 'object' ? draft.dimensions : {},
    checkedItemIds: Array.isArray(draft?.checkedItemIds) ? [...new Set(draft.checkedItemIds)].slice(0, 60) : [],
    observations: draft?.observations && typeof draft.observations === 'object'
      ? Object.fromEntries(
          Object.entries(draft.observations).map(([k, v]) => [k, redactSchoolSafetyText(v, 500)])
        )
      : {},
    status: typeof draft?.status === 'string' ? draft.status : 'reported',
    statusHistory: Array.isArray(draft?.statusHistory) ? draft.statusHistory.slice(-25) : [],
    evidenceInventory: Array.isArray(draft?.evidenceInventory)
      ? draft.evidenceInventory.slice(0, 10).map((item) => ({
          id: String(item.id || ''),
          displayName: redactSchoolSafetyText(item.displayName || '', 80),
          mime: String(item.mime || ''),
          bytes: Number(item.bytes) || 0,
          sha256: String(item.sha256 || ''),
          metadataRemoved: Array.isArray(item.metadataRemoved) ? item.metadataRemoved : [],
          warnings: Array.isArray(item.warnings) ? item.warnings : [],
          preparedAt: String(item.preparedAt || ''),
        }))
      : [],
    appeals: Array.isArray(draft?.appeals) ? draft.appeals.slice(0, 20) : [],
    lowBandwidth: Boolean(draft?.lowBandwidth),
    updatedAt: new Date().toISOString(),
  };

  const nextEnvelope = {
    schemaVersion: SCHOOL_SAFETY_DRAFT_SCHEMA_VERSION,
    consentGranted: true,
    scopes: {
      ...envelope.scopes,
      [scope]: cleanDraft,
    },
  };

  const ok = safeStorageWrite(SCHOOL_SAFETY_STORAGE_KEY, nextEnvelope, storage);
  if (!ok) {
    return { saved: false, reason: 'STORAGE_GUARD_BLOCKED' };
  }
  return { saved: true, draft: cleanDraft };
}

export function clearScopedDraft(accountScope = 'guest-device', storageArg) {
  const storage = getStorage(storageArg);
  if (!storage) return false;
  const scope = normalizeAccountScope(accountScope);
  const envelope = readEnvelope(storage);
  const nextScopes = { ...envelope.scopes };
  delete nextScopes[scope];

  return safeStorageWrite(
    SCHOOL_SAFETY_STORAGE_KEY,
    {
      schemaVersion: SCHOOL_SAFETY_DRAFT_SCHEMA_VERSION,
      consentGranted: envelope.consentGranted,
      scopes: nextScopes,
    },
    storage
  );
}

export function purgeOnConsentWithdrawal(storageArg) {
  const storage = getStorage(storageArg);
  if (!storage) return false;
  try {
    storage.removeItem(SCHOOL_SAFETY_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

export function exportRedactedDraftJson(draft) {
  return JSON.stringify(
    {
      schemaVersion: SCHOOL_SAFETY_DRAFT_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      privacyNotice:
        'Private user checklist export (zero raw file bytes, zero student PII). Do not publish publicly with identifying school details.',
      draft: {
        ...draft,
        schoolAlias: redactSchoolSafetyText(draft?.schoolAlias || '', 100),
        districtOrWard: redactSchoolSafetyText(draft?.districtOrWard || '', 80),
      },
    },
    null,
    2
  );
}

export function importRedactedDraftJson(rawJson) {
  const parsed = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
  const candidate = parsed?.draft && typeof parsed.draft === 'object' ? parsed.draft : parsed;
  if (!candidate || typeof candidate !== 'object') {
    throw new Error('Invalid JSON checklist backup.');
  }
  const pii = detectSchoolSafetyPii(candidate);
  if (pii.hasSensitiveData) {
    throw new Error(`Imported checklist contains prohibited PII (${pii.matches.map((m) => m.label).join(', ')}).`);
  }
  const base = createEmptyDraft();
  return {
    ...base,
    schoolAlias: redactSchoolSafetyText(candidate.schoolAlias || '', 100),
    udiseCode: /^\d{11}$/.test(String(candidate.udiseCode || '')) ? String(candidate.udiseCode) : '',
    stateCode: typeof candidate.stateCode === 'string' ? candidate.stateCode : 'ALL',
    districtOrWard: redactSchoolSafetyText(candidate.districtOrWard || '', 80),
    schoolType: typeof candidate.schoolType === 'string' ? candidate.schoolType : 'government',
    dimensions: candidate.dimensions && typeof candidate.dimensions === 'object' ? { ...base.dimensions, ...candidate.dimensions } : base.dimensions,
    checkedItemIds: Array.isArray(candidate.checkedItemIds) ? [...new Set(candidate.checkedItemIds)].slice(0, 60) : [],
    observations: candidate.observations && typeof candidate.observations === 'object' ? candidate.observations : {},
    status: typeof candidate.status === 'string' ? candidate.status : 'reported',
    statusHistory: Array.isArray(candidate.statusHistory) ? candidate.statusHistory.slice(-25) : [],
    evidenceInventory: Array.isArray(candidate.evidenceInventory) ? candidate.evidenceInventory.slice(0, 10) : [],
    appeals: Array.isArray(candidate.appeals) ? candidate.appeals.slice(0, 20) : [],
    lowBandwidth: Boolean(candidate.lowBandwidth),
  };
}
