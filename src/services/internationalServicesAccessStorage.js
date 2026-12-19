/**
 * Consent-gated, actor-scoped local storage for International Services
 * Multilingual Plain-Language & Low-Bandwidth Access Layer (#3963).
 *
 * - Registered in `STORAGE_INVENTORY_ALLOWLIST` under `chs_international_access_v1`.
 * - Persists ONLY after explicit opt-in consent (`storageConsentGranted: true`).
 * - Enforces retention windows (`7`, `30`, `90` days) and automatic expiry.
 * - Supports opt-in revocable share grants, per-grant revocation, and immediate full purge.
 * - Blocks passwords, OTPs, Aadhaar, PAN, passport/visa numbers, phone numbers, emails,
 *   IFSC codes, JWTs, and base64 document scans via `validateNoCredentialsOrSensitiveData`.
 */

import { getCurrentActor } from './accessControl.js';
import { safeStorageWrite } from './sensitiveStorageGuardService.js';
import {
  ALLOWED_RETENTION_DAYS,
  CONSENT_STATUS,
  DEFAULT_RETENTION_DAYS,
  SCHEMA_VERSION,
  SERVICE_CATEGORIES,
} from '../data/internationalServicesAccessData.js';
import {
  createDefaultConsentModel,
  createShareGrant,
  createUserControlledDataModel,
  evaluateConsentStatus,
  evaluateShareGrantAccess,
  parseDateToUtcMs,
  revokeShareGrant,
  validateNoCredentialsOrSensitiveData,
} from './internationalServicesAccessService.js';

export const INTERNATIONAL_ACCESS_STORAGE_KEY = 'chs_international_access_v1';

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
    const raw = storage.getItem(INTERNATIONAL_ACCESS_STORAGE_KEY);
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
  return safeStorageWrite(INTERNATIONAL_ACCESS_STORAGE_KEY, envelope, storage);
}

export function getInternationalAccessConsent({
  storage = resolveStorage(),
  actorId = null,
  now = new Date().toISOString(),
} = {}) {
  const scope = resolveActorScope(actorId);
  if (!storage) return createDefaultConsentModel(scope);
  const env = readEnvelope(storage);
  const consent = env.actors?.[scope]?.consent;
  if (!consent) return createDefaultConsentModel(scope);

  const evaluated = evaluateConsentStatus(consent, now);
  if (evaluated.isExpired) {
    return {
      ...consent,
      status: CONSENT_STATUS.EXPIRED,
    };
  }
  return {
    ...consent,
    status: evaluated.status,
  };
}

export function setInternationalAccessConsent({
  granted,
  shareOptIn = false,
  retentionDays = DEFAULT_RETENTION_DAYS,
  storage = resolveStorage(),
  actorId = null,
  now = new Date().toISOString(),
} = {}) {
  const scope = resolveActorScope(actorId);
  if (!storage) {
    return { consent: createDefaultConsentModel(scope), persisted: false };
  }

  const env = readEnvelope(storage);
  const actors = { ...(env.actors || {}) };

  if (!granted) {
    delete actors[scope];
    let persisted;
    if (Object.keys(actors).length === 0) {
      try {
        storage.removeItem(INTERNATIONAL_ACCESS_STORAGE_KEY);
        persisted = true;
      } catch {
        persisted = false;
      }
    } else {
      persisted = writeEnvelope(storage, { version: SCHEMA_VERSION, actors });
    }
    return {
      consent: {
        ...createDefaultConsentModel(scope),
        status: CONSENT_STATUS.REVOKED,
        revokedAt: now,
      },
      persisted,
    };
  }

  const validRetention = ALLOWED_RETENTION_DAYS.includes(Number(retentionDays))
    ? Number(retentionDays)
    : DEFAULT_RETENTION_DAYS;
  const nowMs = parseDateToUtcMs(now) ?? Date.now();
  const grantedAt = new Date(nowMs).toISOString();
  const expiresAt = new Date(nowMs + validRetention * 24 * 60 * 60 * 1000).toISOString();

  const consent = {
    schemaVersion: SCHEMA_VERSION,
    consentId: `cns-${Math.abs(nowMs).toString(36)}`,
    actorScope: scope,
    storageConsentGranted: true,
    shareOptIn: Boolean(shareOptIn),
    retentionDays: validRetention,
    grantedAt,
    expiresAt,
    revokedAt: null,
    status: CONSENT_STATUS.ACTIVE,
  };

  const existingData = actors[scope]?.userData || createUserControlledDataModel({
    actorScope: scope,
    retentionDays: validRetention,
    now: grantedAt,
  });

  actors[scope] = {
    consent,
    userData: {
      ...existingData,
      retentionDays: validRetention,
      expiresAt,
    },
  };

  const persisted = writeEnvelope(storage, { version: SCHEMA_VERSION, actors });
  return { consent, persisted };
}

export function saveInternationalUserData(
  partialState,
  {
    storage = resolveStorage(),
    actorId = null,
    now = new Date().toISOString(),
  } = {}
) {
  if (!storage || !partialState || typeof partialState !== 'object') {
    return { saved: false, reason: 'invalid_input' };
  }

  const piiCheck = validateNoCredentialsOrSensitiveData(partialState);
  if (!piiCheck.safe) {
    return {
      saved: false,
      reason: `prohibited_sensitive_data:${piiCheck.violations.join(',')}`,
    };
  }

  const scope = resolveActorScope(actorId);
  const env = readEnvelope(storage);
  const actorRecord = env.actors?.[scope];
  const consentEval = evaluateConsentStatus(actorRecord?.consent, now);
  if (!consentEval.isStorageActive) {
    return {
      saved: false,
      reason: consentEval.isExpired ? 'consent_expired' : 'consent_required',
    };
  }

  const nowMs = parseDateToUtcMs(now) ?? Date.now();
  const retentionDays = actorRecord.consent.retentionDays || DEFAULT_RETENTION_DAYS;
  const prev = actorRecord.userData || createUserControlledDataModel({ actorScope: scope, retentionDays, now });

  const nextUserData = {
    schemaVersion: SCHEMA_VERSION,
    recordId: prev.recordId || `ucd-${Math.abs(nowMs).toString(36)}`,
    actorScope: scope,
    countryCode: partialState.countryCode
      ? String(partialState.countryCode).toUpperCase()
      : prev.countryCode,
    languageCode: partialState.languageCode
      ? String(partialState.languageCode).toLowerCase()
      : prev.languageCode,
    serviceCategory: Object.values(SERVICE_CATEGORIES).includes(partialState.serviceCategory)
      ? partialState.serviceCategory
      : prev.serviceCategory,
    checklistProgress:
      partialState.checklistProgress && typeof partialState.checklistProgress === 'object'
        ? { ...partialState.checklistProgress }
        : prev.checklistProgress || {},
    prepNotes: Array.isArray(partialState.prepNotes)
      ? partialState.prepNotes.slice(0, 5)
      : prev.prepNotes || [],
    shareGrants: Array.isArray(partialState.shareGrants)
      ? [...partialState.shareGrants]
      : prev.shareGrants || [],
    retentionDays,
    createdAt: prev.createdAt || new Date(nowMs).toISOString(),
    updatedAt: new Date(nowMs).toISOString(),
    expiresAt: new Date(nowMs + retentionDays * 24 * 60 * 60 * 1000).toISOString(),
  };

  const nextActors = {
    ...env.actors,
    [scope]: {
      consent: actorRecord.consent,
      userData: nextUserData,
    },
  };

  const persisted = writeEnvelope(storage, { version: SCHEMA_VERSION, actors: nextActors });
  return {
    saved: persisted,
    reason: persisted ? null : 'storage_guard_blocked',
    userData: persisted ? nextUserData : null,
  };
}

export function loadInternationalUserData({
  storage = resolveStorage(),
  actorId = null,
  now = new Date().toISOString(),
} = {}) {
  if (!storage) return { userData: null, status: CONSENT_STATUS.NOT_GRANTED, expired: false };
  const scope = resolveActorScope(actorId);
  const env = readEnvelope(storage);
  const actorRecord = env.actors?.[scope];
  if (!actorRecord) {
    return { userData: null, status: CONSENT_STATUS.NOT_GRANTED, expired: false };
  }

  const consentEval = evaluateConsentStatus(actorRecord.consent, now);
  if (!consentEval.isStorageActive) {
    if (consentEval.isExpired) {
      // Auto-purge expired stored data on read
      setInternationalAccessConsent({ granted: false, storage, actorId: scope, now });
      return { userData: null, status: CONSENT_STATUS.EXPIRED, expired: true };
    }
    return { userData: null, status: consentEval.status, expired: false };
  }

  const userData = actorRecord.userData || null;
  if (userData?.expiresAt) {
    const nowMs = parseDateToUtcMs(now);
    const expMs = parseDateToUtcMs(userData.expiresAt);
    if (nowMs !== null && expMs !== null && nowMs > expMs) {
      setInternationalAccessConsent({ granted: false, storage, actorId: scope, now });
      return { userData: null, status: CONSENT_STATUS.EXPIRED, expired: true };
    }
  }

  return {
    userData,
    status: CONSENT_STATUS.ACTIVE,
    expired: false,
  };
}

export function issueStoredShareGrant({
  label,
  scope,
  ttlHours = 24,
  storage = resolveStorage(),
  actorId = null,
  now = new Date().toISOString(),
} = {}) {
  const actorScope = resolveActorScope(actorId);
  const consent = getInternationalAccessConsent({ storage, actorId: actorScope, now });
  const loaded = loadInternationalUserData({ storage, actorId: actorScope, now });

  const result = createShareGrant({
    consent,
    userData: loaded.userData,
    label,
    scope,
    ttlHours,
    now,
  });
  if (!result.created) {
    return { created: false, reason: result.reason, grant: null };
  }

  const nextGrants = [result.grant, ...(loaded.userData?.shareGrants || [])].slice(0, 10);
  const saved = saveInternationalUserData(
    { shareGrants: nextGrants },
    { storage, actorId: actorScope, now }
  );

  if (!saved.saved) {
    return { created: false, reason: saved.reason, grant: null };
  }
  return { created: true, reason: null, grant: result.grant };
}

export function revokeStoredShareGrant({
  grantId,
  storage = resolveStorage(),
  actorId = null,
  now = new Date().toISOString(),
} = {}) {
  const actorScope = resolveActorScope(actorId);
  const loaded = loadInternationalUserData({ storage, actorId: actorScope, now });
  if (!loaded.userData) {
    return { revoked: false, reason: 'no_active_data', grants: [] };
  }

  const { nextGrants, revokedCount } = revokeShareGrant(loaded.userData.shareGrants || [], grantId, now);
  if (revokedCount === 0) {
    return { revoked: false, reason: 'grant_not_found', grants: nextGrants };
  }

  const saved = saveInternationalUserData(
    { shareGrants: nextGrants },
    { storage, actorId: actorScope, now }
  );
  return {
    revoked: saved.saved,
    reason: saved.reason,
    grants: nextGrants.map((g) => ({
      ...g,
      accessStatus: evaluateShareGrantAccess(g, now),
    })),
  };
}

export function revokeAllInternationalAccessAndPurge({
  storage = resolveStorage(),
  actorId = null,
  now = new Date().toISOString(),
} = {}) {
  return setInternationalAccessConsent({
    granted: false,
    shareOptIn: false,
    storage,
    actorId,
    now,
  });
}
