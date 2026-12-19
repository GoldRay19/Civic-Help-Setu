/**
 * Consent-gated, actor-scoped local storage for Country-Specific Overseas Indian
 * Service Rule Change and Source Verification Engine (#3962).
 *
 * - Allowlisted in `STORAGE_INVENTORY_ALLOWLIST` under `chs_overseas_rule_verification_v1`.
 * - Persists ONLY after explicit opt-in consent (`storageConsentGranted: true`).
 * - Enforces bounded retention (`7`, `30`, `90` days) and automatic expiry on read.
 * - Supports opt-in revocable share grants, per-grant revocation, and immediate full purge.
 * - Blocks passwords, OTPs, PINs, Aadhaar, PAN, passport/visa numbers, phone numbers,
 *   emails, IFSC codes, JWTs, and base64 ID document scans before persistence.
 */

import { getCurrentActor } from './accessControl.js';
import { safeStorageWrite } from './sensitiveStorageGuardService.js';
import {
  ALLOWED_RETENTION_DAYS,
  CONSENT_STATUS,
  DEFAULT_RETENTION_DAYS,
  SCHEMA_VERSION,
  SHARE_SCOPES,
} from '../data/overseasRuleVerificationData.js';
import {
  createDefaultConsentModel,
  createShareGrant,
  createUserControlledDataModel,
  evaluateConsentStatus,
  evaluateShareGrantAccess,
  parseDateToUtcMs,
  revokeShareGrant,
  validateNoCredentialsOrSensitiveData,
  validateUserControlledDataModel,
} from './overseasRuleVerificationService.js';

export const OVERSEAS_RULE_VERIFICATION_STORAGE_KEY = 'chs_overseas_rule_verification_v1';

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
    const raw = storage.getItem(OVERSEAS_RULE_VERIFICATION_STORAGE_KEY);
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
  return safeStorageWrite(OVERSEAS_RULE_VERIFICATION_STORAGE_KEY, envelope, storage);
}

export function getOverseasVerificationConsent({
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
    return { ...consent, status: CONSENT_STATUS.EXPIRED };
  }
  return { ...consent, status: evaluated.status };
}

export function setOverseasVerificationConsent({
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
        storage.removeItem(OVERSEAS_RULE_VERIFICATION_STORAGE_KEY);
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

  const existingUserData = actors[scope]?.data || null;
  const consent = {
    schemaVersion: SCHEMA_VERSION,
    actorScope: scope,
    storageConsentGranted: true,
    shareOptIn: Boolean(shareOptIn),
    retentionDays: validRetention,
    grantedAt,
    expiresAt,
    revokedAt: null,
    status: CONSENT_STATUS.ACTIVE,
  };

  actors[scope] = {
    consent,
    data: existingUserData
      ? { ...existingUserData, expiresAt, updatedAt: grantedAt }
      : createUserControlledDataModel({ updatedAt: grantedAt, expiresAt }),
  };

  const persisted = writeEnvelope(storage, { version: SCHEMA_VERSION, actors });
  return { consent, persisted };
}

export function loadOverseasVerificationUserData({
  storage = resolveStorage(),
  actorId = null,
  now = new Date().toISOString(),
} = {}) {
  const scope = resolveActorScope(actorId);
  if (!storage) {
    return { consent: createDefaultConsentModel(scope), data: null, expired: false };
  }

  const env = readEnvelope(storage);
  const record = env.actors?.[scope];
  if (!record || !record.consent) {
    return { consent: createDefaultConsentModel(scope), data: null, expired: false };
  }

  const evaluated = evaluateConsentStatus(record.consent, now);
  if (evaluated.isExpired) {
    // Auto-purge expired actor data on read
    const actors = { ...(env.actors || {}) };
    delete actors[scope];
    if (Object.keys(actors).length === 0) {
      try {
        storage.removeItem(OVERSEAS_RULE_VERIFICATION_STORAGE_KEY);
      } catch {
        // ignore storage error
      }
    } else {
      writeEnvelope(storage, { version: SCHEMA_VERSION, actors });
    }
    return {
      consent: { ...record.consent, status: CONSENT_STATUS.EXPIRED },
      data: null,
      expired: true,
    };
  }

  if (!evaluated.isActive) {
    return { consent: { ...record.consent, status: evaluated.status }, data: null, expired: false };
  }

  const data = record.data
    ? {
        ...record.data,
        shareGrants: (record.data.shareGrants || []).map((g) => ({
          ...g,
          status: evaluateShareGrantAccess(g, now).status,
        })),
      }
    : null;

  return {
    consent: { ...record.consent, status: CONSENT_STATUS.ACTIVE },
    data,
    expired: false,
  };
}

export function saveOverseasVerificationUserData({
  userData,
  storage = resolveStorage(),
  actorId = null,
  now = new Date().toISOString(),
} = {}) {
  const scope = resolveActorScope(actorId);
  const consent = getOverseasVerificationConsent({ storage, actorId: scope, now });
  if (consent.status !== CONSENT_STATUS.ACTIVE) {
    return { saved: false, reason: 'CONSENT_REQUIRED', consent, data: null };
  }

  const safety = validateNoCredentialsOrSensitiveData(userData);
  if (!safety.valid) {
    return {
      saved: false,
      reason: 'PROHIBITED_SENSITIVE_DATA',
      violations: safety.violations,
      consent,
      data: null,
    };
  }

  const model = createUserControlledDataModel({
    ...(userData || {}),
    updatedAt: now,
    expiresAt: consent.expiresAt,
  });
  const modelValidation = validateUserControlledDataModel(model);
  if (!modelValidation.valid) {
    return {
      saved: false,
      reason: 'INVALID_USER_DATA_MODEL',
      errors: modelValidation.errors,
      consent,
      data: null,
    };
  }

  const env = readEnvelope(storage);
  const actors = { ...(env.actors || {}) };
  actors[scope] = { consent, data: model };
  const persisted = writeEnvelope(storage, { version: SCHEMA_VERSION, actors });
  return {
    saved: persisted,
    reason: persisted ? null : 'STORAGE_WRITE_BLOCKED',
    consent,
    data: persisted ? model : null,
  };
}

export function issueStoredShareGrant({
  scope = SHARE_SCOPES.CHECKLIST_ONLY,
  ttlHours = 24,
  storage = resolveStorage(),
  actorId = null,
  now = new Date().toISOString(),
} = {}) {
  const actorScope = resolveActorScope(actorId);
  const loaded = loadOverseasVerificationUserData({ storage, actorId: actorScope, now });
  if (loaded.consent.status !== CONSENT_STATUS.ACTIVE) {
    return { issued: false, reason: 'CONSENT_REQUIRED', grant: null };
  }
  if (!loaded.consent.shareOptIn) {
    return { issued: false, reason: 'SHARE_OPT_IN_REQUIRED', grant: null };
  }

  const grant = createShareGrant({ scope, ttlHours, now });
  const existingData = loaded.data || createUserControlledDataModel({ expiresAt: loaded.consent.expiresAt });
  const updatedGrants = [grant, ...(existingData.shareGrants || [])].slice(0, 10);

  const saved = saveOverseasVerificationUserData({
    userData: { ...existingData, shareGrants: updatedGrants },
    storage,
    actorId: actorScope,
    now,
  });
  return {
    issued: saved.saved,
    reason: saved.reason,
    grant: saved.saved ? grant : null,
    data: saved.data,
  };
}

export function revokeStoredShareGrant({
  grantId,
  storage = resolveStorage(),
  actorId = null,
  now = new Date().toISOString(),
} = {}) {
  const actorScope = resolveActorScope(actorId);
  const loaded = loadOverseasVerificationUserData({ storage, actorId: actorScope, now });
  if (!loaded.data) {
    return { revoked: false, data: null };
  }
  const updatedGrants = revokeShareGrant(loaded.data.shareGrants || [], grantId, now);
  const saved = saveOverseasVerificationUserData({
    userData: { ...loaded.data, shareGrants: updatedGrants },
    storage,
    actorId: actorScope,
    now,
  });
  return { revoked: saved.saved, data: saved.data };
}

export function revokeAllOverseasRuleDataAndPurge({
  storage = resolveStorage(),
  actorId = null,
  now = new Date().toISOString(),
} = {}) {
  const result = setOverseasVerificationConsent({
    granted: false,
    shareOptIn: false,
    storage,
    actorId,
    now,
  });
  return { purged: result.persisted, consent: result.consent };
}
