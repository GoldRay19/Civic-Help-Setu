/**
 * Consent-Gated Local Storage for the City Bus Depot Vehicle Fitness
 * and Preventive Maintenance Disclosure Portal (#6232).
 *
 * Guarantees:
 * - Registered in `STORAGE_INVENTORY_ALLOWLIST` under `chs_bus_depot_fitness_v1` with `consentRequired: true`.
 * - Zero writes occur until the user explicitly opts in to local saving on this device.
 * - All writes pass through `detectProhibitedDepotPortalData` and `safeStorageWrite`.
 * - Supports full clear / purge on consent withdrawal and redacted JSON export.
 */

import { PORTAL_SCHEMA_VERSION } from '../data/busDepotFitnessModels.js';
import { safeStorageWrite } from './sensitiveStorageGuardService.js';
import { detectProhibitedDepotPortalData } from './busDepotFitnessService.js';

export const BUS_DEPOT_FITNESS_STORAGE_KEY = 'chs_bus_depot_fitness_v1';

function getDefaultStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function createEmptyDepotFitnessEnvelope(consent = false) {
  return {
    schemaVersion: PORTAL_SCHEMA_VERSION,
    consent: Boolean(consent),
    updatedAt: null,
    citizenReports: [],
  };
}

export function loadDepotFitnessEnvelope(storage = getDefaultStorage()) {
  if (!storage) return createEmptyDepotFitnessEnvelope(false);
  try {
    const raw = storage.getItem(BUS_DEPOT_FITNESS_STORAGE_KEY);
    if (!raw) return createEmptyDepotFitnessEnvelope(false);
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.consent !== true) {
      return createEmptyDepotFitnessEnvelope(false);
    }

    const reports = Array.isArray(parsed.citizenReports)
      ? parsed.citizenReports.filter((rpt) => {
          if (!rpt || typeof rpt !== 'object') return false;
          const scan = detectProhibitedDepotPortalData({
            routeLabel: rpt.routeLabel || '',
            description: rpt.description || '',
          });
          return !scan.hasProhibited;
        })
      : [];

    return {
      schemaVersion: PORTAL_SCHEMA_VERSION,
      consent: true,
      updatedAt: parsed.updatedAt || null,
      citizenReports: reports,
    };
  } catch {
    return createEmptyDepotFitnessEnvelope(false);
  }
}

export function grantDepotFitnessStorageConsent(citizenReports = [], storage = getDefaultStorage()) {
  if (!storage) return { ok: false, reason: 'Local storage unavailable.' };
  const payload = {
    schemaVersion: PORTAL_SCHEMA_VERSION,
    consent: true,
    updatedAt: new Date().toISOString(),
    citizenReports: Array.isArray(citizenReports) ? citizenReports : [],
  };

  for (const rpt of payload.citizenReports) {
    const scan = detectProhibitedDepotPortalData({
      routeLabel: rpt?.routeLabel || '',
      description: rpt?.description || '',
    });
    if (scan.hasProhibited) {
      return { ok: false, reason: scan.messages[0] || 'Blocked unsafe content from local storage.' };
    }
  }

  try {
    const saved = safeStorageWrite(BUS_DEPOT_FITNESS_STORAGE_KEY, payload, storage);
    return saved
      ? { ok: true, envelope: payload }
      : { ok: false, reason: 'Storage guard refused write.' };
  } catch {
    return { ok: false, reason: 'Could not save preferences on this device.' };
  }
}

export function saveDepotFitnessReports(citizenReports = [], storage = getDefaultStorage()) {
  const existing = loadDepotFitnessEnvelope(storage);
  if (!existing.consent) {
    return { ok: false, reason: 'Local saving is disabled until you allow it.' };
  }
  return grantDepotFitnessStorageConsent(citizenReports, storage);
}

export function withdrawDepotFitnessStorageConsent(storage = getDefaultStorage()) {
  if (!storage) return { ok: true };
  try {
    storage.removeItem(BUS_DEPOT_FITNESS_STORAGE_KEY);
    return { ok: true };
  } catch {
    return { ok: false, reason: 'Could not clear saved local data.' };
  }
}

export function exportSanitizedDepotReportsJson(citizenReports = []) {
  const safeReports = (citizenReports || []).filter(
    (rpt) =>
      !detectProhibitedDepotPortalData({
        routeLabel: rpt?.routeLabel || '',
        description: rpt?.description || '',
      }).hasProhibited
  );
  return JSON.stringify(
    {
      schemaVersion: PORTAL_SCHEMA_VERSION,
      recordKind: 'unverified_citizen_defect_report_drafts',
      exportedAt: new Date().toISOString(),
      reports: safeReports,
    },
    null,
    2
  );
}
