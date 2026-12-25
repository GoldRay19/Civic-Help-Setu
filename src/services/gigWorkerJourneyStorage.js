/**
 * @file gigWorkerJourneyStorage.js
 * @description Consent-gated, actor-scoped local-only draft storage for Gig & Platform Worker
 * Social Security Registration Journey (#3780).
 *
 * - Registered in `STORAGE_INVENTORY_ALLOWLIST` under `chs_gig_worker_journey_v1`.
 * - Persists ONLY after explicit opt-in user consent.
 * - Stores local-only document readiness statuses, eligibility evidence preparation ticks,
 *   and manual status timeline entries. Never stores OTPs, passwords, Aadhaar, PAN,
 *   phone numbers, email addresses, bank account/IFSC numbers, or raw files.
 * - Supports full purge on consent withdrawal and workspace clearing.
 */

import { getCurrentActor } from './accessControl.js';
import { safeStorageWrite } from './sensitiveStorageGuardService.js';
import { SCHEMA_VERSION, validateNoCredentialsOrSensitivePII } from './gigWorkerJourneyService.js';

export const GIG_WORKER_JOURNEY_STORAGE_KEY = 'chs_gig_worker_journey_v1';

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
    const raw = storage.getItem(GIG_WORKER_JOURNEY_STORAGE_KEY);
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
  return safeStorageWrite(GIG_WORKER_JOURNEY_STORAGE_KEY, envelope, storage);
}

export function getGigJourneyStorageConsent(storage = resolveStorage(), actorId = null) {
  if (!storage) return false;
  const scope = resolveActorScope(actorId);
  const env = readEnvelope(storage);
  return Boolean(env.actors?.[scope]?.consentGranted);
}

export function setGigJourneyStorageConsent(granted, storage = resolveStorage(), actorId = null) {
  const scope = resolveActorScope(actorId);
  if (!storage) return { consentGranted: false, persisted: false };
  const env = readEnvelope(storage);
  const actors = { ...(env.actors || {}) };

  if (!granted) {
    delete actors[scope];
    if (Object.keys(actors).length === 0) {
      try {
        storage.removeItem(GIG_WORKER_JOURNEY_STORAGE_KEY);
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
      selectedState: 'Rajasthan',
      selectedDistrict: '',
      selectedArrangement: 'platform',
      evidenceStates: {},
      docStates: {},
      timelineEntries: [],
      sourceCorrectionDrafts: [],
    },
  };
  const ok = writeEnvelope(storage, { version: SCHEMA_VERSION, actors });
  return { consentGranted: ok, persisted: ok };
}

export function saveGigJourneyWorkspaceState(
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
        selectedState: typeof workspaceState.selectedState === 'string'
          ? workspaceState.selectedState
          : 'Rajasthan',
        selectedDistrict: typeof workspaceState.selectedDistrict === 'string'
          ? workspaceState.selectedDistrict.slice(0, 80)
          : '',
        selectedArrangement: typeof workspaceState.selectedArrangement === 'string'
          ? workspaceState.selectedArrangement
          : 'platform',
        evidenceStates:
          workspaceState.evidenceStates && typeof workspaceState.evidenceStates === 'object'
            ? workspaceState.evidenceStates
            : {},
        docStates:
          workspaceState.docStates && typeof workspaceState.docStates === 'object'
            ? workspaceState.docStates
            : {},
        timelineEntries: Array.isArray(workspaceState.timelineEntries)
          ? workspaceState.timelineEntries
          : [],
        sourceCorrectionDrafts: Array.isArray(workspaceState.sourceCorrectionDrafts)
          ? workspaceState.sourceCorrectionDrafts
          : [],
        updatedAt: new Date().toISOString(),
      },
    },
  };

  const persisted = writeEnvelope(storage, { version: SCHEMA_VERSION, actors: nextActors });
  return { saved: persisted, reason: persisted ? null : 'storage_guard_blocked' };
}

export function loadGigJourneyWorkspaceState({ storage = resolveStorage(), actorId = null } = {}) {
  if (!storage) return null;
  const scope = resolveActorScope(actorId);
  const env = readEnvelope(storage);
  if (!env.actors?.[scope]?.consentGranted) return null;
  return env.actors[scope].workspaceState || null;
}

export function clearGigJourneyWorkspaceState({ storage = resolveStorage(), actorId = null } = {}) {
  return setGigJourneyStorageConsent(false, storage, actorId);
}
