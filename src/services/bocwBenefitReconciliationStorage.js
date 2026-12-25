/**
 * Consent-gated, actor-scoped local storage for BOCW Benefit Reconciliation (#3781, #3801).
 *
 * - Registered in `STORAGE_INVENTORY_ALLOWLIST` under `chs_bocw_benefit_reconciliation_v1`.
 * - Persists ONLY after explicit opt-in user consent.
 * - Stores non-sensitive reconciliation inputs, checklist progress, masked evidence log
 *   entries, and private source-review drafts. Never stores Aadhaar, PAN, phone, email,
 *   IFSC, or OTPs.
 * - Supports full purge on consent withdrawal and workspace clearing.
 */

import { getCurrentActor } from './accessControl.js';
import { safeStorageWrite } from './sensitiveStorageGuardService.js';
import { SCHEMA_VERSION, validateNoCredentialsOrSensitivePII } from './bocwBenefitReconciliationService.js';

export const BOCW_RECONCILIATION_STORAGE_KEY = 'chs_bocw_benefit_reconciliation_v1';

function resolveStorage(customStorage) {
  if (customStorage !== undefined) return customStorage;
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function resolveActorScope(actorId) {
  if (actorId) return String(actorId);
  return getCurrentActor()?.id || 'guest';
}

function readEnvelope(storage) {
  if (!storage) return { version: SCHEMA_VERSION, actors: {} };
  try {
    const raw = storage.getItem(BOCW_RECONCILIATION_STORAGE_KEY);
    if (!raw) return { version: SCHEMA_VERSION, actors: {} };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || typeof parsed.actors !== 'object') {
      return { version: SCHEMA_VERSION, actors: {} };
    }
    return parsed;
  } catch {
    return { version: SCHEMA_VERSION, actors: {} };
  }
}

function writeEnvelope(storage, envelope) {
  if (!storage) return false;
  return safeStorageWrite(BOCW_RECONCILIATION_STORAGE_KEY, envelope, storage);
}

export function getBocwStorageConsent(storage = resolveStorage(), actorId = null) {
  if (!storage) return false;
  const scope = resolveActorScope(actorId);
  const env = readEnvelope(storage);
  return Boolean(env.actors?.[scope]?.consentGranted);
}

export function setBocwStorageConsent(granted, storage = resolveStorage(), actorId = null) {
  const scope = resolveActorScope(actorId);
  if (!storage) return { consentGranted: false, persisted: false };
  const env = readEnvelope(storage);
  const actors = { ...(env.actors || {}) };

  if (!granted) {
    delete actors[scope];
    if (Object.keys(actors).length === 0) {
      try {
        storage.removeItem(BOCW_RECONCILIATION_STORAGE_KEY);
        return { consentGranted: false, persisted: true };
      } catch {
        return { consentGranted: false, persisted: false };
      }
    }
    const ok = writeEnvelope(storage, { version: SCHEMA_VERSION, actors });
    return { consentGranted: false, persisted: ok };
  }

  actors[scope] = {
    ...(actors[scope] || {}),
    consentGranted: true,
    consentUpdatedAt: new Date().toISOString(),
    workspaceState: actors[scope]?.workspaceState || {
      schemaVersion: SCHEMA_VERSION,
      workerInput: null,
      checklistProgress: {},
      evidenceLog: [],
        sourceCorrectionReports: [],
    },
  };
  const ok = writeEnvelope(storage, { version: SCHEMA_VERSION, actors });
  return { consentGranted: ok, persisted: ok };
}

export function saveBocwWorkspaceState(
  workspaceState,
  { storage = resolveStorage(), actorId = null } = {}
) {
  if (!storage || !workspaceState || typeof workspaceState !== 'object') {
    return { saved: false, reason: 'invalid_input' };
  }

  const piiCheck = validateNoCredentialsOrSensitivePII(workspaceState);
  if (!piiCheck.safe) {
    return {
      saved: false,
      reason: `prohibited_sensitive_data:${piiCheck.violations.join(',')}`,
    };
  }

  const scope = resolveActorScope(actorId);
  const env = readEnvelope(storage);
  if (!env.actors?.[scope]?.consentGranted) {
    return { saved: false, reason: 'consent_required' };
  }

  const nextActors = {
    ...env.actors,
    [scope]: {
      ...env.actors[scope],
      workspaceState: {
        schemaVersion: SCHEMA_VERSION,
        workerInput:
          workspaceState.workerInput && typeof workspaceState.workerInput === 'object'
            ? workspaceState.workerInput
            : null,
        checklistProgress:
          workspaceState.checklistProgress && typeof workspaceState.checklistProgress === 'object'
            ? workspaceState.checklistProgress
            : {},
        evidenceLog: Array.isArray(workspaceState.evidenceLog)
          ? workspaceState.evidenceLog
          : [],
        sourceCorrectionReports: Array.isArray(workspaceState.sourceCorrectionReports)
          ? workspaceState.sourceCorrectionReports
          : [],
        updatedAt: new Date().toISOString(),
      },
    },
  };

  const persisted = writeEnvelope(storage, { version: SCHEMA_VERSION, actors: nextActors });
  return { saved: persisted, reason: persisted ? null : 'storage_guard_blocked' };
}

export function loadBocwWorkspaceState({ storage = resolveStorage(), actorId = null } = {}) {
  if (!storage) return null;
  const scope = resolveActorScope(actorId);
  const env = readEnvelope(storage);
  if (!env.actors?.[scope]?.consentGranted) return null;
  const workspaceState = env.actors[scope].workspaceState;
  if (!workspaceState) return null;
  return {
    ...workspaceState,
    sourceCorrectionReports: Array.isArray(workspaceState.sourceCorrectionReports)
      ? workspaceState.sourceCorrectionReports
      : [],
  };
}

export function clearBocwWorkspaceState({ storage = resolveStorage(), actorId = null } = {}) {
  return setBocwStorageConsent(false, storage, actorId);
}
