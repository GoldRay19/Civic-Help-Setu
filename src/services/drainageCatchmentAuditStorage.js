/**
 * @file drainageCatchmentAuditStorage.js
 * @description Consent-gated local storage for Drainage Catchment Maintenance Contract
 * and Desilting Measurement Audit (#6231).
 *
 * Only persists non-identifying checklist selections and anonymized blocked-drain drafts
 * under STORAGE_INVENTORY_ALLOWLIST key `chs_drainage_catchment_audit_v1`.
 */

import {
  DRAINAGE_SCHEMA_VERSION,
  DRAINAGE_STORAGE_KEY,
} from '../data/drainageCatchmentAuditData.js';
import { detectProhibitedReporterPII } from './drainageCatchmentAuditService.js';
import { inspectStorageWrite, safeStorageWrite } from './sensitiveStorageGuardService.js';

export { DRAINAGE_STORAGE_KEY };

function resolveStorage(customStorage) {
  if (customStorage) return customStorage;
  if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  return null;
}

export function createDefaultPersistedState() {
  return {
    schemaVersion: DRAINAGE_SCHEMA_VERSION,
    consentGranted: false,
    checkedChecklistIds: [],
    localReports: [],
    updatedAt: null,
  };
}

export function loadDrainageAuditState({ storage: customStorage } = {}) {
  const storage = resolveStorage(customStorage);
  if (!storage) return createDefaultPersistedState();
  try {
    const raw = storage.getItem(DRAINAGE_STORAGE_KEY);
    if (!raw) return createDefaultPersistedState();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return createDefaultPersistedState();
    return {
      schemaVersion: DRAINAGE_SCHEMA_VERSION,
      consentGranted: Boolean(parsed.consentGranted),
      checkedChecklistIds: Array.isArray(parsed.checkedChecklistIds)
        ? parsed.checkedChecklistIds.filter((id) => typeof id === 'string')
        : [],
      localReports: Array.isArray(parsed.localReports)
        ? parsed.localReports.filter((rpt) => rpt && typeof rpt === 'object' && detectProhibitedReporterPII(rpt).length === 0)
        : [],
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
    };
  } catch {
    return createDefaultPersistedState();
  }
}

export function saveDrainageAuditState(state, { storage: customStorage } = {}) {
  const storage = resolveStorage(customStorage);
  if (!storage) return { ok: false, reason: 'STORAGE_UNAVAILABLE' };
  if (!state?.consentGranted) return { ok: false, reason: 'CONSENT_REQUIRED' };

  const localReports = Array.isArray(state.localReports) ? state.localReports : [];
  for (const rpt of localReports) {
    const findings = detectProhibitedReporterPII(rpt);
    if (findings.length > 0) {
      return { ok: false, reason: 'PII_BLOCKED', findings };
    }
  }

  const sanitized = {
    schemaVersion: DRAINAGE_SCHEMA_VERSION,
    consentGranted: true,
    checkedChecklistIds: Array.isArray(state.checkedChecklistIds)
      ? [...new Set(state.checkedChecklistIds.filter((id) => typeof id === 'string'))]
      : [],
    localReports,
    updatedAt: new Date().toISOString(),
  };

  const check = inspectStorageWrite(DRAINAGE_STORAGE_KEY, sanitized, 'localStorage');
  if (!check.allowed) {
    return { ok: false, reason: check.violationType || 'BLOCKED_BY_GUARD', detail: check.reason };
  }

  const wrote = safeStorageWrite(DRAINAGE_STORAGE_KEY, sanitized, storage);
  return wrote ? { ok: true, state: sanitized } : { ok: false, reason: 'WRITE_FAILED' };
}

export function clearDrainageAuditState({ storage: customStorage } = {}) {
  const storage = resolveStorage(customStorage);
  if (!storage) return false;
  try {
    storage.removeItem(DRAINAGE_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
