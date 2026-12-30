/**
 * @file storage.js
 * @description Consent-gated, schema-versioned localStorage persistence for the
 * Emergency Electricity & Water Outage Impact Reporting Hub (#8041).
 *
 * Defaults to OFF. Saves only non-sensitive locality preferences and redacted
 * local impact report drafts. Revoking consent wipes stored data immediately.
 */

import { cleanText, detectSensitiveContent, redactSensitiveText } from './privacy.js';

export const STORAGE_KEY = 'chs_emergency_elec_water_outage_hub_v1';
export const STORAGE_SCHEMA_VERSION = 1;
const MAX_SAVED_REPORTS = 20;

function getSafeStorage(explicitStorage) {
  if (explicitStorage !== undefined) return explicitStorage;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage || null;
  } catch {
    return null;
  }
}

export function createDefaultState() {
  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    consentToSave: false,
    jurisdictionId: 'IN-DL',
    utility: 'ALL',
    lowBandwidthMode: false,
    localReports: [],
    savedAt: null,
  };
}

function sanitizeReports(rawReports) {
  if (!Array.isArray(rawReports)) return [];
  return rawReports
    .slice(0, MAX_SAVED_REPORTS)
    .filter((item) => item && typeof item === 'object')
    .map((item) => ({
      id: cleanText(item.id || '', { max: 64, multiline: false }),
      utility: item.utility === 'water' ? 'water' : 'electricity',
      jurisdictionId: cleanText(item.jurisdictionId || '', { max: 32, multiline: false }),
      locality: redactSensitiveText(item.locality || '').slice(0, 140),
      category: cleanText(item.category || '', { max: 40, multiline: false }),
      impactScope: cleanText(item.impactScope || '', { max: 40, multiline: false }),
      observedAt: cleanText(item.observedAt || '', { max: 40, multiline: false }),
      summary: redactSensitiveText(item.summary || '').slice(0, 400),
      createdAt: cleanText(item.createdAt || '', { max: 40, multiline: false }),
      verificationStatus: 'unverified',
      storageStatus: 'local_draft_only',
    }))
    .filter(
      (item) =>
        item.id &&
        item.locality &&
        item.summary &&
        !detectSensitiveContent(`${item.locality}\n${item.summary}`).hasSensitive
    );
}

export function loadHubState(explicitStorage) {
  const storage = getSafeStorage(explicitStorage);
  const defaults = createDefaultState();
  if (!storage) return defaults;

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== STORAGE_SCHEMA_VERSION) {
      return defaults;
    }
    if (parsed.consentToSave !== true) {
      return defaults;
    }

    return {
      schemaVersion: STORAGE_SCHEMA_VERSION,
      consentToSave: true,
      jurisdictionId: cleanText(parsed.jurisdictionId || 'IN-DL', { max: 32, multiline: false }),
      utility: ['ALL', 'electricity', 'water'].includes(parsed.utility) ? parsed.utility : 'ALL',
      lowBandwidthMode: Boolean(parsed.lowBandwidthMode),
      localReports: sanitizeReports(parsed.localReports),
      savedAt: cleanText(parsed.savedAt || '', { max: 40, multiline: false }) || null,
    };
  } catch {
    return defaults;
  }
}

export function saveHubState(state, explicitStorage) {
  const storage = getSafeStorage(explicitStorage);
  if (!storage) return { saved: false, reason: 'storage_unavailable' };

  if (!state || state.consentToSave !== true) {
    clearHubState(storage);
    return { saved: false, reason: 'consent_not_granted' };
  }

  try {
    const payload = {
      schemaVersion: STORAGE_SCHEMA_VERSION,
      consentToSave: true,
      jurisdictionId: cleanText(state.jurisdictionId || 'IN-DL', { max: 32, multiline: false }),
      utility: ['ALL', 'electricity', 'water'].includes(state.utility) ? state.utility : 'ALL',
      lowBandwidthMode: Boolean(state.lowBandwidthMode),
      localReports: sanitizeReports(state.localReports),
      savedAt: new Date().toISOString(),
    };
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { saved: true, savedAt: payload.savedAt };
  } catch {
    return { saved: false, reason: 'storage_write_failed' };
  }
}

export function clearHubState(explicitStorage) {
  const storage = getSafeStorage(explicitStorage);
  if (!storage) return false;
  try {
    storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
