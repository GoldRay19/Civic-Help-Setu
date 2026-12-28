/**
 * Consent-gated, actor-scoped local storage for Agricultural Crop-Loss Compensation
 * Evidence & Multi-Agency Claim Tracker (#3805).
 *
 * - Registered in `STORAGE_INVENTORY_ALLOWLIST` under `chs_crop_loss_compensation_v1`.
 * - Persists ONLY after explicit opt-in user consent.
 * - Stores crop-loss inventory, private evidence ledger metadata, masked application references,
 *   notice/inspection/appeal chronology milestones, checklist progress, and device-only private notes.
 * - Never stores OTPs, passwords, Aadhaar, PAN, phone, email, KCC/loan IDs, exact GPS coordinates,
 *   or bank account/IFSC numbers.
 * - Supports full purge on consent withdrawal and safe corrupted-draft recovery.
 */

import { getCurrentActor } from './accessControl.js';
import { safeStorageWrite } from './sensitiveStorageGuardService.js';
import {
  SCHEMA_VERSION,
  validateNoCredentialsOrSensitivePII,
} from './cropLossCompensationService.js';

export const CROP_LOSS_COMPENSATION_STORAGE_KEY = 'chs_crop_loss_compensation_v1';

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
    const raw = storage.getItem(CROP_LOSS_COMPENSATION_STORAGE_KEY);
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
  return safeStorageWrite(CROP_LOSS_COMPENSATION_STORAGE_KEY, envelope, storage);
}

export function getCropLossStorageConsent(storage = resolveStorage(), actorId = null) {
  const scope = resolveActorScope(actorId);
  const env = readEnvelope(storage);
  return Boolean(env.actors?.[scope]?.consentGranted);
}

export function setCropLossStorageConsent(
  granted,
  storage = resolveStorage(),
  actorId = null
) {
  if (!storage) return { consentGranted: false, persisted: false };
  const scope = resolveActorScope(actorId);
  const env = readEnvelope(storage);
  const actors = { ...(env.actors || {}) };

  if (!granted) {
    delete actors[scope];
    if (Object.keys(actors).length === 0) {
      try {
        storage.removeItem(CROP_LOSS_COMPENSATION_STORAGE_KEY);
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
      cropLossInventory: [],
      evidenceLedger: [],
      applicationRefs: [],
      milestones: [],
      privateNotes: [],
      checklistProgress: {},
    },
  };
  const ok = writeEnvelope(storage, { version: SCHEMA_VERSION, actors });
  return { consentGranted: ok, persisted: ok };
}

export function saveCropLossWorkspaceState(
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
        cropLossInventory: Array.isArray(workspaceState.cropLossInventory)
          ? workspaceState.cropLossInventory
          : [],
        evidenceLedger: Array.isArray(workspaceState.evidenceLedger)
          ? workspaceState.evidenceLedger
          : [],
        applicationRefs: Array.isArray(workspaceState.applicationRefs)
          ? workspaceState.applicationRefs
          : [],
        milestones: Array.isArray(workspaceState.milestones)
          ? workspaceState.milestones
          : [],
        privateNotes: Array.isArray(workspaceState.privateNotes)
          ? workspaceState.privateNotes
          : [],
        checklistProgress:
          workspaceState.checklistProgress &&
          typeof workspaceState.checklistProgress === 'object'
            ? workspaceState.checklistProgress
            : {},
        updatedAt: new Date().toISOString(),
      },
    },
  };

  const persisted = writeEnvelope(storage, { version: SCHEMA_VERSION, actors: nextActors });
  return { saved: persisted, reason: persisted ? null : 'storage_guard_blocked' };
}

export function loadCropLossWorkspaceState({ storage = resolveStorage(), actorId = null } = {}) {
  if (!storage) return null;
  const scope = resolveActorScope(actorId);
  const env = readEnvelope(storage);
  if (!env.actors?.[scope]?.consentGranted) return null;
  return env.actors[scope].workspaceState || null;
}

export function loadCropLossWorkspaceDraftStatus({
  storage = resolveStorage(),
  actorId = null,
} = {}) {
  if (!storage) {
    return {
      consentGranted: false,
      recovered: false,
      corrupted: false,
      updatedAt: null,
      workspaceState: null,
    };
  }
  const scope = resolveActorScope(actorId);
  let raw;
  try {
    raw = storage.getItem(CROP_LOSS_COMPENSATION_STORAGE_KEY);
  } catch {
    return {
      consentGranted: false,
      recovered: false,
      corrupted: true,
      updatedAt: null,
      workspaceState: null,
    };
  }
  if (!raw) {
    return {
      consentGranted: false,
      recovered: false,
      corrupted: false,
      updatedAt: null,
      workspaceState: null,
    };
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {
      consentGranted: false,
      recovered: false,
      corrupted: true,
      updatedAt: null,
      workspaceState: null,
    };
  }
  if (!parsed || typeof parsed !== 'object' || typeof parsed.actors !== 'object') {
    return {
      consentGranted: false,
      recovered: false,
      corrupted: true,
      updatedAt: null,
      workspaceState: null,
    };
  }
  const actorEntry = parsed.actors?.[scope];
  if (!actorEntry?.consentGranted) {
    return {
      consentGranted: false,
      recovered: false,
      corrupted: false,
      updatedAt: null,
      workspaceState: null,
    };
  }
  const ws = actorEntry.workspaceState || null;
  const hasSavedItems = Boolean(
    ws &&
      (ws.cropLossInventory?.length ||
        ws.evidenceLedger?.length ||
        ws.applicationRefs?.length ||
        ws.milestones?.length ||
        ws.privateNotes?.length ||
        Object.values(ws.checklistProgress || {}).some(Boolean))
  );
  return {
    consentGranted: true,
    recovered: hasSavedItems,
    corrupted: false,
    updatedAt: ws?.updatedAt || actorEntry.consentUpdatedAt || null,
    workspaceState: ws,
  };
}

export function clearCropLossWorkspaceState({ storage = resolveStorage(), actorId = null } = {}) {
  return setCropLossStorageConsent(false, storage, actorId);
}
