/**
 * Consent-gated local draft storage for Street Food Vendor Hygiene Directory.
 *
 * Enforces:
 * - Allowlisted storage key `chs_street_food_hygiene_v1` via sensitiveStorageGuardService
 * - Explicit user consent before persisting any drafts or checklist state
 * - Account-scoped isolation (anonymous vs signed-in opaque scope id)
 * - Automatic PII detection & refusal before writing to localStorage
 * - Clean draft recovery, immediate clear, and full purge on consent withdrawal
 */

import { safeStorageWrite, inspectStorageWrite } from './sensitiveStorageGuardService.js';
import { detectSensitiveData, redactSensitiveText, USER_NOTE_LABEL } from './streetFoodHygieneService.js';

export const STORAGE_KEY = 'chs_street_food_hygiene_v1';
export const STORAGE_SCHEMA_VERSION = '1.0.0';

function getStorage(storageArg) {
  if (storageArg) return storageArg;
  if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  return null;
}

function normalizeScope(accountScope) {
  const cleaned = String(accountScope || 'local-device')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 48);
  return cleaned || 'local-device';
}

function readEnvelope(storage) {
  if (!storage) return { schemaVersion: STORAGE_SCHEMA_VERSION, consentGranted: false, scopes: {} };
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { schemaVersion: STORAGE_SCHEMA_VERSION, consentGranted: false, scopes: {} };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { schemaVersion: STORAGE_SCHEMA_VERSION, consentGranted: false, scopes: {} };
    }
    return {
      schemaVersion: STORAGE_SCHEMA_VERSION,
      consentGranted: Boolean(parsed.consentGranted),
      scopes: parsed.scopes && typeof parsed.scopes === 'object' ? parsed.scopes : {},
    };
  } catch {
    return { schemaVersion: STORAGE_SCHEMA_VERSION, consentGranted: false, scopes: {} };
  }
}

export function createEmptyDraft() {
  return {
    checkedIds: [],
    selectedJurisdiction: 'all',
    selectedState: '',
    userNotes: [],
    lowBandwidth: false,
    updatedAt: null,
  };
}

export function loadDraftState(accountScope = 'local-device', storageArg) {
  const storage = getStorage(storageArg);
  const envelope = readEnvelope(storage);
  const scope = normalizeScope(accountScope);
  const scoped = envelope.scopes[scope];
  return {
    consentGranted: envelope.consentGranted,
    draft: scoped
      ? {
          checkedIds: Array.isArray(scoped.checkedIds) ? scoped.checkedIds : [],
          selectedJurisdiction: typeof scoped.selectedJurisdiction === 'string' ? scoped.selectedJurisdiction : 'all',
          selectedState: redactSensitiveText(scoped.selectedState || '', 60),
          userNotes: Array.isArray(scoped.userNotes)
            ? scoped.userNotes.map((n) => ({
                id: String(n.id || ''),
                text: redactSensitiveText(n.text || '', 500),
                category: String(n.category || 'general'),
                createdAt: String(n.createdAt || ''),
                label: USER_NOTE_LABEL,
              }))
            : [],
          lowBandwidth: Boolean(scoped.lowBandwidth),
          updatedAt: scoped.updatedAt || null,
        }
      : createEmptyDraft(),
  };
}

export function saveDraftState({ consentGranted, draft, accountScope = 'local-device' }, storageArg) {
  const storage = getStorage(storageArg);
  if (!consentGranted) {
    return { saved: false, reason: 'CONSENT_REQUIRED' };
  }
  if (!storage) {
    return { saved: false, reason: 'STORAGE_UNAVAILABLE' };
  }

  const piiCheck = detectSensitiveData({
    selectedState: draft?.selectedState || '',
    userNotes: (draft?.userNotes || []).map((n) => n.text),
  });
  if (piiCheck.hasSensitiveData) {
    return {
      saved: false,
      reason: 'SENSITIVE_DATA_BLOCKED',
      matches: piiCheck.matches,
    };
  }

  const scope = normalizeScope(accountScope);
  const envelope = readEnvelope(storage);
  const cleanDraft = {
    checkedIds: Array.isArray(draft?.checkedIds) ? [...new Set(draft.checkedIds)].slice(0, 50) : [],
    selectedJurisdiction: typeof draft?.selectedJurisdiction === 'string' ? draft.selectedJurisdiction : 'all',
    selectedState: redactSensitiveText(draft?.selectedState || '', 60),
    userNotes: Array.isArray(draft?.userNotes)
      ? draft.userNotes.slice(0, 30).map((n) => ({
          id: String(n.id || `note-${Date.now()}`),
          text: redactSensitiveText(n.text || '', 500),
          category: String(n.category || 'general'),
          createdAt: String(n.createdAt || new Date().toISOString()),
          label: USER_NOTE_LABEL,
        }))
      : [],
    lowBandwidth: Boolean(draft?.lowBandwidth),
    updatedAt: new Date().toISOString(),
  };

  const nextEnvelope = {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    consentGranted: true,
    scopes: {
      ...envelope.scopes,
      [scope]: cleanDraft,
    },
  };

  const inspection = inspectStorageWrite(STORAGE_KEY, nextEnvelope, 'localStorage');
  if (!inspection.allowed) {
    return {
      saved: false,
      reason: inspection.violationType || 'GUARD_REJECTED',
      patternMatched: inspection.patternMatched || null,
    };
  }

  const ok = safeStorageWrite(STORAGE_KEY, nextEnvelope, storage);
  return ok
    ? { saved: true, updatedAt: cleanDraft.updatedAt }
    : { saved: false, reason: 'WRITE_FAILED' };
}

export function clearScopedDraft(accountScope = 'local-device', storageArg) {
  const storage = getStorage(storageArg);
  if (!storage) return false;
  const scope = normalizeScope(accountScope);
  const envelope = readEnvelope(storage);
  if (!envelope.scopes[scope]) return true;
  const nextScopes = { ...envelope.scopes };
  delete nextScopes[scope];
  const nextEnvelope = {
    ...envelope,
    scopes: nextScopes,
  };
  return safeStorageWrite(STORAGE_KEY, nextEnvelope, storage);
}

export function purgeAllOnConsentWithdrawal(storageArg) {
  const storage = getStorage(storageArg);
  if (!storage) return false;
  try {
    storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

export function exportRedactedDraftJson(draft, accountScope = 'local-device') {
  return JSON.stringify(
    {
      schemaVersion: STORAGE_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      scope: normalizeScope(accountScope),
      notice: `${USER_NOTE_LABEL}. Do not treat this file as official government confirmation.`,
      selectedJurisdiction: draft?.selectedJurisdiction || 'all',
      selectedState: redactSensitiveText(draft?.selectedState || '', 60),
      checkedIds: Array.isArray(draft?.checkedIds) ? draft.checkedIds : [],
      userNotes: Array.isArray(draft?.userNotes)
        ? draft.userNotes.map((n) => ({
            id: n.id,
            category: n.category || 'general',
            createdAt: n.createdAt,
            label: USER_NOTE_LABEL,
            text: redactSensitiveText(n.text || '', 500),
          }))
        : [],
    },
    null,
    2
  );
}
