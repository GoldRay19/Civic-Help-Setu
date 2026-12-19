/**
 * @file migrantWelfarePortabilityStorage.js
 * @description Consent-gated, actor-scoped local-only storage for Migrant Worker Welfare
 * Entitlement Portability & Interstate Case Handover (#3779).
 *
 * - Registered in `STORAGE_INVENTORY_ALLOWLIST` under `chs_migrant_welfare_portability_v1`.
 * - Works completely offline using browser localStorage only after explicit opt-in consent.
 * - Rejects Aadhaar numbers, bank account numbers, IFSC codes, OTPs, passwords, and sensitive PII.
 * - Supports full purge on consent withdrawal and workspace reset.
 */

import { getCurrentActor } from './accessControl.js';
import { safeStorageWrite } from './sensitiveStorageGuardService.js';
import {
  SCHEMA_VERSION,
  validateNoCredentialsOrSensitivePII,
} from './migrantWelfarePortabilityService.js';

export const MIGRANT_PORTABILITY_STORAGE_KEY = 'chs_migrant_welfare_portability_v1';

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
    const raw = storage.getItem(MIGRANT_PORTABILITY_STORAGE_KEY);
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
  return safeStorageWrite(MIGRANT_PORTABILITY_STORAGE_KEY, envelope, storage);
}

export function getMigrantPortabilityStorageConsent(
  storage = resolveStorage(),
  actorId = null
) {
  if (!storage) return false;
  const scope = resolveActorScope(actorId);
  const env = readEnvelope(storage);
  return Boolean(env.actors?.[scope]?.consentGranted);
}

export function setMigrantPortabilityStorageConsent(
  granted,
  storage = resolveStorage(),
  actorId = null
) {
  const scope = resolveActorScope(actorId);
  if (!storage) return { consentGranted: false, persisted: false };
  const env = readEnvelope(storage);
  const actors = { ...(env.actors || {}) };

  if (!granted) {
    delete actors[scope];
    if (Object.keys(actors).length === 0) {
      try {
        storage.removeItem(MIGRANT_PORTABILITY_STORAGE_KEY);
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
      originState: 'Uttar Pradesh',
      destinationState: 'Maharashtra',
      benefitCategory: 'ALL',
      checklistProgress: {},
      documentProgress: {},
      handoverItems: [],
    },
  };

  const ok = writeEnvelope(storage, { version: SCHEMA_VERSION, actors });
  return { consentGranted: ok, persisted: ok };
}

export function saveMigrantPortabilityState(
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
    ...(env.actors || {}),
    [scope]: {
      ...env.actors[scope],
      workspaceState: {
        schemaVersion: SCHEMA_VERSION,
        originState:
          typeof workspaceState.originState === 'string' ? workspaceState.originState : '',
        destinationState:
          typeof workspaceState.destinationState === 'string'
            ? workspaceState.destinationState
            : '',
        benefitCategory:
          typeof workspaceState.benefitCategory === 'string'
            ? workspaceState.benefitCategory
            : 'ALL',
        checklistProgress:
          workspaceState.checklistProgress && typeof workspaceState.checklistProgress === 'object'
            ? workspaceState.checklistProgress
            : {},
        documentProgress:
          workspaceState.documentProgress && typeof workspaceState.documentProgress === 'object'
            ? workspaceState.documentProgress
            : {},
        handoverItems: Array.isArray(workspaceState.handoverItems)
          ? workspaceState.handoverItems
          : [],
        updatedAt: new Date().toISOString(),
      },
    },
  };

  const persisted = writeEnvelope(storage, { version: SCHEMA_VERSION, actors: nextActors });
  return { saved: persisted, reason: persisted ? null : 'storage_guard_blocked' };
}

export function loadMigrantPortabilityState({
  storage = resolveStorage(),
  actorId = null,
} = {}) {
  if (!storage) return null;
  const scope = resolveActorScope(actorId);
  const env = readEnvelope(storage);
  if (!env.actors?.[scope]?.consentGranted) return null;
  return env.actors[scope].workspaceState || null;
}

export function clearMigrantPortabilityState({
  storage = resolveStorage(),
  actorId = null,
} = {}) {
  return setMigrantPortabilityStorageConsent(false, storage, actorId);
}
