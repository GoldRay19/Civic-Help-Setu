/**
 * @file storage.js
 * @description Offline-first localStorage persistence for locally logged
 * suspicious-message reports (#8031) with mandatory pre-save redaction,
 * schema validation, corruption recovery, and in-memory fallback.
 *
 * Nothing is transmitted to a remote server or published publicly.
 */

import { SCHEMA_VERSION, STORAGE_KEY } from './schema.js';
import { INITIAL_SUSPICIOUS_REPORTS } from './catalog.js';
import { defangUrlForDisplay, redactUserText } from './privacy.js';
import { sanitizePlainText } from '../../utils/safeContent.js';

let memoryFallbackState = null;

function canUseLocalStorage() {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

function createDefaultState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    reports: INITIAL_SUSPICIOUS_REPORTS.map((r) => ({ ...r })),
    updatedAt: null,
  };
}

function sanitizeStoredReport(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = sanitizePlainText(raw.id || '', { max: 120, multiline: false });
  const summary = redactUserText(raw.summary || '', { max: 1000, multiline: true });
  if (!id || !summary) return null;

  return {
    id,
    summary,
    claimedAuthority: redactUserText(raw.claimedAuthority || 'Not specified', {
      max: 160,
      multiline: false,
    }),
    jurisdiction: redactUserText(raw.jurisdiction || 'Unknown', { max: 120, multiline: false }),
    channel: sanitizePlainText(raw.channel || 'other', { max: 40, multiline: false }),
    observedDate: sanitizePlainText(raw.observedDate || '', { max: 20, multiline: false }),
    reasons: Array.isArray(raw.reasons)
      ? raw.reasons.slice(0, 8).map((r) => sanitizePlainText(r, { max: 40, multiline: false }))
      : ['other'],
    defangedUrl: raw.defangedUrl ? defangUrlForDisplay(String(raw.defangedUrl).replace(/\[\.\]/g, '.').replace(/\[at\]/g, '@').replace(/^hxxps\[:\/\/\]/i, 'https://').replace(/^hxxp\[:\/\/\]/i, 'http://')) : '',
    urlRiskStatus: sanitizePlainText(raw.urlRiskStatus || 'none', { max: 30, multiline: false }),
    redactedCount: Number.isFinite(raw.redactedCount) ? Math.max(0, Math.floor(raw.redactedCount)) : 0,
    duplicateOfId: raw.duplicateOfId ? sanitizePlainText(raw.duplicateOfId, { max: 120, multiline: false }) : null,
    duplicateCount: Number.isFinite(raw.duplicateCount) ? Math.max(1, Math.floor(raw.duplicateCount)) : 1,
    normalizedKey: sanitizePlainText(raw.normalizedKey || '', { max: 1000, multiline: false }),
    fingerprint: sanitizePlainText(raw.fingerprint || '', { max: 24, multiline: false }),
    dataKind: raw.dataKind === 'illustrative_demo' ? 'illustrative_demo' : 'local_user_report',
    storageScope: 'NOT_PUBLISHED_LOCAL_ONLY',
  };
}

/**
 * Loads locally stored suspicious reports. Falls back safely to defaults on
 * missing, corrupted, or inaccessible storage.
 */
export function loadLocalReportsState() {
  let raw = null;
  if (canUseLocalStorage()) {
    try {
      raw = window.localStorage.getItem(STORAGE_KEY);
    } catch {
      raw = null;
    }
  } else if (memoryFallbackState) {
    return {
      ...memoryFallbackState,
      reports: memoryFallbackState.reports.map((r) => ({ ...r })),
      recoveredFromError: false,
      usedMemoryFallback: true,
    };
  }

  if (!raw) {
    return {
      ...createDefaultState(),
      recoveredFromError: false,
      usedMemoryFallback: !canUseLocalStorage(),
    };
  }

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
      return {
        ...createDefaultState(),
        recoveredFromError: true,
        usedMemoryFallback: !canUseLocalStorage(),
      };
    }
    const reports = Array.isArray(parsed.reports)
      ? parsed.reports.map(sanitizeStoredReport).filter(Boolean)
      : [];
    return {
      schemaVersion: SCHEMA_VERSION,
      reports,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
      recoveredFromError: false,
      usedMemoryFallback: !canUseLocalStorage(),
    };
  } catch {
    return {
      ...createDefaultState(),
      recoveredFromError: true,
      usedMemoryFallback: !canUseLocalStorage(),
    };
  }
}

/**
 * Persists redacted suspicious reports locally, returning `{ saved, usedMemoryFallback }`.
 */
export function saveLocalReportsState(reports = []) {
  const sanitizedReports = Array.isArray(reports)
    ? reports.map(sanitizeStoredReport).filter(Boolean)
    : [];
  const payload = {
    schemaVersion: SCHEMA_VERSION,
    reports: sanitizedReports,
    updatedAt: new Date().toISOString(),
  };

  if (canUseLocalStorage()) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      memoryFallbackState = payload;
      return { saved: true, usedMemoryFallback: false };
    } catch {
      memoryFallbackState = payload;
      return { saved: false, usedMemoryFallback: true };
    }
  }

  memoryFallbackState = payload;
  return { saved: true, usedMemoryFallback: true };
}

/**
 * Clears all locally stored reports and resets memory fallback (e.g. for user
 * privacy reset or tests).
 */
export function clearLocalReportsState() {
  memoryFallbackState = null;
  if (canUseLocalStorage()) {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors in restricted environments.
    }
  }
}
