/**
 * @file storage.js
 * @description Versioned, privacy-safe browser localStorage persistence for the
 * Child Welfare Service Referral Directory Governance System (#7503), with
 * schema re-validation, corrupt-payload recovery, optional session-only mode
 * (no persistent disk writes), and SSR/private-mode memory fallback.
 */

import {
  SCHEMA_VERSION,
  validateDirectoryRecordSchema,
  validateJurisdictionConfig,
} from './schema.js';
import { redactSensitiveText, sanitizePlainLine, validateOfficialSourceUrl } from './privacy.js';
import {
  createInitialAuditLog,
  createInitialJurisdictionConfigs,
  createInitialRecords,
} from './catalog.js';

export const STORAGE_KEY = 'chs.child_welfare_referral_governance.v1';
const MAX_RECORDS = 60;
const MAX_AUDIT_ENTRIES = 250;

let memoryFallback = null;

function createSeedState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    records: createInitialRecords(),
    jurisdictionConfigs: createInitialJurisdictionConfigs(),
    auditLog: createInitialAuditLog(),
    savedAt: null,
  };
}

function getStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    return window.localStorage;
  } catch {
    return null;
  }
}

function sanitizeAuditEntry(entry) {
  if (!entry || typeof entry !== 'object') return null;
  const id = sanitizePlainLine(entry.id, 48);
  const recordId = sanitizePlainLine(entry.recordId, 32).toUpperCase();
  const action = sanitizePlainLine(entry.action, 64);
  if (!id || !recordId || !action) return null;
  return {
    id,
    recordId,
    timestamp: sanitizePlainLine(entry.timestamp, 32) || new Date().toISOString(),
    actorHandle: sanitizePlainLine(entry.actorHandle, 24).toUpperCase() || 'CW-SYS-00',
    actorRole: sanitizePlainLine(entry.actorRole, 32) || 'system',
    action,
    fromStage: sanitizePlainLine(entry.fromStage, 40) || '',
    toStage: sanitizePlainLine(entry.toStage, 40) || '',
    note: redactSensitiveText(sanitizePlainLine(entry.note, 360)).sanitized,
  };
}

function sanitizeRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const sourceUrlCheck = validateOfficialSourceUrl(raw.source?.url || '');
  const sanitized = {
    ...raw,
    id: sanitizePlainLine(raw.id, 32).toUpperCase(),
    title: redactSensitiveText(sanitizePlainLine(raw.title, 140)).sanitized,
    summary: redactSensitiveText(sanitizePlainLine(raw.summary, 420)).sanitized,
    districtLabel: redactSensitiveText(sanitizePlainLine(raw.districtLabel, 90)).sanitized,
    governingAuthority: redactSensitiveText(sanitizePlainLine(raw.governingAuthority, 120)).sanitized,
    publicHelpline: sanitizePlainLine(raw.publicHelpline || '', 60),
    publicDisclaimer: redactSensitiveText(sanitizePlainLine(raw.publicDisclaimer || '', 300)).sanitized,
    drafterHandle: sanitizePlainLine(raw.drafterHandle, 24).toUpperCase(),
    custodianHandle: sanitizePlainLine(raw.custodianHandle || raw.drafterHandle, 24).toUpperCase(),
    source: {
      ...(raw.source || {}),
      label: redactSensitiveText(sanitizePlainLine(raw.source?.label || '', 120)).sanitized,
      url: sourceUrlCheck.valid ? sourceUrlCheck.normalized : '',
      publishedDate: sanitizePlainLine(raw.source?.publishedDate || '', 10),
      effectiveDate: sanitizePlainLine(raw.source?.effectiveDate || '', 10),
      lastVerifiedDate: sanitizePlainLine(raw.source?.lastVerifiedDate || '', 10),
      sourceUnavailable: Boolean(raw.source?.sourceUnavailable),
      sourceConflicting: Boolean(raw.source?.sourceConflicting),
      offlineFallbackNote: redactSensitiveText(
        sanitizePlainLine(raw.source?.offlineFallbackNote || '', 260),
      ).sanitized,
    },
    ambiguities: Array.isArray(raw.ambiguities)
      ? raw.ambiguities.slice(0, 20).map((item) => ({
          ...item,
          summary: redactSensitiveText(sanitizePlainLine(item.summary || '', 280)).sanitized,
          resolutionNote: redactSensitiveText(
            sanitizePlainLine(item.resolutionNote || '', 280),
          ).sanitized,
        }))
      : [],
    versionHistory: Array.isArray(raw.versionHistory) ? raw.versionHistory.slice(0, 30) : [],
    officiallyConfirmed: false,
  };

  return validateDirectoryRecordSchema(sanitized).valid ? sanitized : null;
}

function normalizeState(parsed) {
  if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
    return { state: createSeedState(), recovered: true };
  }
  const records = Array.isArray(parsed.records)
    ? parsed.records.map(sanitizeRecord).filter(Boolean).slice(0, MAX_RECORDS)
    : [];
  if (records.length === 0) {
    return { state: createSeedState(), recovered: true };
  }

  const defaults = createInitialJurisdictionConfigs();
  const jurisdictionConfigs = { ...defaults };
  if (parsed.jurisdictionConfigs && typeof parsed.jurisdictionConfigs === 'object') {
    for (const key of Object.keys(defaults)) {
      const candidate = parsed.jurisdictionConfigs[key];
      if (candidate && validateJurisdictionConfig(candidate).valid) {
        jurisdictionConfigs[key] = { ...defaults[key], ...candidate };
      }
    }
  }

  const auditLog = Array.isArray(parsed.auditLog)
    ? parsed.auditLog.map(sanitizeAuditEntry).filter(Boolean).slice(0, MAX_AUDIT_ENTRIES)
    : createInitialAuditLog();

  return {
    state: {
      schemaVersion: SCHEMA_VERSION,
      records,
      jurisdictionConfigs,
      auditLog,
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : null,
    },
    recovered: false,
  };
}

export function loadGovernanceState({ sessionOnly = false } = {}) {
  if (sessionOnly) {
    return {
      state: memoryFallback ? normalizeState(memoryFallback).state : createSeedState(),
      mode: 'session-only',
      recovered: false,
    };
  }
  const storage = getStorage();
  if (!storage) {
    return {
      state: memoryFallback ? normalizeState(memoryFallback).state : createSeedState(),
      mode: 'memory',
      recovered: false,
    };
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return { state: createSeedState(), mode: 'localStorage', recovered: false };
    }
    const parsed = JSON.parse(raw);
    const { state, recovered } = normalizeState(parsed);
    return { state, mode: 'localStorage', recovered };
  } catch {
    return { state: createSeedState(), mode: 'localStorage', recovered: true };
  }
}

export function saveGovernanceState(nextState, { sessionOnly = false } = {}) {
  const { state } = normalizeState({
    ...nextState,
    schemaVersion: SCHEMA_VERSION,
  });
  const payload = {
    ...state,
    savedAt: new Date().toISOString(),
  };

  if (sessionOnly) {
    memoryFallback = payload;
    return { persisted: false, mode: 'session-only', state: payload };
  }
  const storage = getStorage();
  if (!storage) {
    memoryFallback = payload;
    return { persisted: false, mode: 'memory', state: payload };
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { persisted: true, mode: 'localStorage', state: payload };
  } catch {
    memoryFallback = payload;
    return { persisted: false, mode: 'memory', state: payload };
  }
}

export function clearGovernanceState() {
  memoryFallback = null;
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage quota/privacy removal errors
    }
  }
  return createSeedState();
}
