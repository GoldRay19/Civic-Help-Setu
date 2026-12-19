/**
 * Consent-gated, actor-scoped local storage for Forest Rights Act Community Claim Evidence
 * and Gram Sabha Resolution Workspace (#3782).
 *
 * - Registered in `STORAGE_INVENTORY_ALLOWLIST` under `chs_fra_claim_workspace_v1`.
 * - Persists ONLY after explicit user opt-in consent.
 * - Never stores raw credentials, OTPs, Aadhaar, PAN, phone numbers, email addresses, or tokens.
 * - Supports full purge on consent withdrawal and workspace clearing.
 */

import { getCurrentActor } from './accessControl.js';
import { safeStorageWrite } from './sensitiveStorageGuardService.js';
import { SCHEMA_VERSION, validateNoCredentialsOrSensitivePII } from './forestRightsWorkspaceService.js';

export const FRA_WORKSPACE_STORAGE_KEY = 'chs_fra_claim_workspace_v1';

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

function emptyWorkspaceState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    checklistProgress: {},
    minutesAndResolutions: [],
    objections: [],
    hearings: [],
    submissions: [],
  };
}

function readEnvelope(storage) {
  if (!storage) return { version: SCHEMA_VERSION, actors: {} };
  try {
    const raw = storage.getItem(FRA_WORKSPACE_STORAGE_KEY);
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
  return safeStorageWrite(FRA_WORKSPACE_STORAGE_KEY, envelope, storage);
}

export function getFraWorkspaceStorageConsent(storage = resolveStorage(), actorId = null) {
  if (!storage) return false;
  const scope = resolveActorScope(actorId);
  const env = readEnvelope(storage);
  return Boolean(env.actors?.[scope]?.consentGranted);
}

export function setFraWorkspaceStorageConsent(granted, storage = resolveStorage(), actorId = null) {
  const scope = resolveActorScope(actorId);
  if (!storage) return { consentGranted: false, persisted: false };
  const env = readEnvelope(storage);
  const actors = { ...(env.actors || {}) };

  if (!granted) {
    delete actors[scope];
    if (Object.keys(actors).length === 0) {
      try {
        storage.removeItem(FRA_WORKSPACE_STORAGE_KEY);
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
    workspaceState: actors[scope]?.workspaceState || emptyWorkspaceState(),
  };
  const ok = writeEnvelope(storage, { version: SCHEMA_VERSION, actors });
  return { consentGranted: ok, persisted: ok };
}

export function saveFraWorkspaceState(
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
        checklistProgress:
          workspaceState.checklistProgress && typeof workspaceState.checklistProgress === 'object'
            ? workspaceState.checklistProgress
            : {},
        minutesAndResolutions: Array.isArray(workspaceState.minutesAndResolutions)
          ? workspaceState.minutesAndResolutions
          : [],
        objections: Array.isArray(workspaceState.objections) ? workspaceState.objections : [],
        hearings: Array.isArray(workspaceState.hearings) ? workspaceState.hearings : [],
        submissions: Array.isArray(workspaceState.submissions) ? workspaceState.submissions : [],
      },
      updatedAt: new Date().toISOString(),
    },
  };

  const ok = writeEnvelope(storage, { version: SCHEMA_VERSION, actors: nextActors });
  return { saved: ok, reason: ok ? 'saved' : 'storage_guard_rejected' };
}

export function loadFraWorkspaceState({ storage = resolveStorage(), actorId = null } = {}) {
  if (!storage) return null;
  const scope = resolveActorScope(actorId);
  const env = readEnvelope(storage);
  const entry = env.actors?.[scope];
  if (!entry?.consentGranted) return null;
  return entry.workspaceState || emptyWorkspaceState();
}

export function clearFraWorkspaceState({ storage = resolveStorage(), actorId = null } = {}) {
  if (!storage) return false;
  const scope = resolveActorScope(actorId);
  const env = readEnvelope(storage);
  if (!env.actors?.[scope]) return true;
  const nextActors = {
    ...env.actors,
    [scope]: {
      ...env.actors[scope],
      workspaceState: emptyWorkspaceState(),
      updatedAt: new Date().toISOString(),
    },
  };
  return writeEnvelope(storage, { version: SCHEMA_VERSION, actors: nextActors });
}
