/**
 * Consent-gated local draft storage for Urban Tree Census, Pruning Permission
 * and Citizen Objection Register (#6087).
 *
 * Enforces:
 * - Allowlisted storage key `chs_urban_tree_census_v1` via sensitiveStorageGuardService
 * - Explicit user consent before writing any drafts or checklist state
 * - Account-scoped isolation (anonymous vs signed-in opaque scope id)
 * - Automatic PII detection & refusal before persisting to localStorage
 * - Clean draft recovery, immediate clear, and full purge on consent withdrawal
 */

import { safeStorageWrite, inspectStorageWrite } from './sensitiveStorageGuardService.js';
import {
  detectSensitiveData,
  redactSensitiveText,
  USER_NOTE_LABEL,
} from './urbanTreeCensusService.js';

export const STORAGE_KEY = 'chs_urban_tree_census_v1';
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
                category: String(n.category || 'observation'),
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
    return { ok: false, reason: 'consent-required', message: 'Enable local draft saving consent before storing notes.' };
  }
  if (!storage) {
    return { ok: false, reason: 'storage-unavailable', message: 'Browser storage is unavailable in this environment.' };
  }

  const sensitivityCheck = detectSensitiveData(draft);
  if (sensitivityCheck.hasSensitiveData) {
    return {
      ok: false,
      reason: 'sensitive-data-blocked',
      matches: sensitivityCheck.matches,
      message: `Draft blocked because sensitive values were detected (${sensitivityCheck.matches.map((m) => m.label).join(', ')}).`,
    };
  }

  const envelope = readEnvelope(storage);
  const scope = normalizeScope(accountScope);
  const sanitizedDraft = {
    checkedIds: Array.isArray(draft?.checkedIds) ? Array.from(new Set(draft.checkedIds.map(String))) : [],
    selectedJurisdiction: typeof draft?.selectedJurisdiction === 'string' ? draft.selectedJurisdiction : 'all',
    selectedState: redactSensitiveText(draft?.selectedState || '', 60),
    userNotes: Array.isArray(draft?.userNotes)
      ? draft.userNotes.slice(0, 50).map((n) => ({
          id: String(n.id || `note-${Date.now()}`),
          text: redactSensitiveText(n.text || '', 500),
          category: redactSensitiveText(n.category || 'observation', 40),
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
      [scope]: sanitizedDraft,
    },
  };

  const serialized = JSON.stringify(nextEnvelope);
  const guardCheck = inspectStorageWrite(STORAGE_KEY, serialized);
  if (!guardCheck.allowed) {
    return {
      ok: false,
      reason: 'storage-guard-rejected',
      message: guardCheck.reason || 'Storage guard rejected draft write.',
    };
  }

  const writeResult = storageArg
    ? (() => {
        try {
          storageArg.setItem(STORAGE_KEY, serialized);
          return { written: true };
        } catch (err) {
          return { written: false, reason: err?.message || 'write-failed' };
        }
      })()
    : safeStorageWrite(STORAGE_KEY, serialized);

  if (!writeResult.written) {
    return {
      ok: false,
      reason: 'write-failed',
      message: writeResult.reason || 'Unable to write draft to local storage.',
    };
  }

  return { ok: true, draft: sanitizedDraft };
}

export function clearScopedDraft(accountScope = 'local-device', storageArg) {
  const storage = getStorage(storageArg);
  if (!storage) return { ok: true };
  const envelope = readEnvelope(storage);
  const scope = normalizeScope(accountScope);
  const nextScopes = { ...envelope.scopes };
  delete nextScopes[scope];

  if (Object.keys(nextScopes).length === 0) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      return { ok: false };
    }
    return { ok: true };
  }

  try {
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        schemaVersion: STORAGE_SCHEMA_VERSION,
        consentGranted: envelope.consentGranted,
        scopes: nextScopes,
      })
    );
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export function purgeAllOnConsentWithdrawal(storageArg) {
  const storage = getStorage(storageArg);
  if (!storage) return { ok: true };
  try {
    storage.removeItem(STORAGE_KEY);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export function exportRedactedDraftJson(summaryPayload) {
  return JSON.stringify(summaryPayload, null, 2);
}
