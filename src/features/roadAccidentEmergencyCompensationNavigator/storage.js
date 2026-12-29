/**
 * Consent-gated, redacted local-only persistence for the Road Accident Victim
 * Emergency Support and Compensation Navigator (#7288).
 *
 * - Writes nothing to localStorage until the user explicitly opts in.
 * - Falls back safely to an in-memory store when storage is unavailable or blocked.
 * - Never persists free-text fields, case IDs, or personal identifiers.
 */

import {
  EMERGENCY_SIGNALS,
  HOSPITAL_TYPES,
  INCIDENT_TYPES,
  TRI_STATE_OPTIONS,
  VEHICLE_STATUSES,
  isValidIsoDate,
} from './schema.js';
import { JURISDICTIONS } from './catalog.js';

export const STORAGE_KEY = 'civic-help-setu:road-accident-navigator:v1';

const VALID_JURISDICTIONS = new Set(JURISDICTIONS.map((j) => j.code));
let memoryDraft = null;

function canUseLocalStorage() {
  try {
    return typeof window !== 'undefined' && Boolean(window.localStorage);
  } catch {
    return false;
  }
}

function sanitizeDraft(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const checkedIds = Array.isArray(raw.checkedIds)
    ? [...new Set(raw.checkedIds.filter((id) => typeof id === 'string' && /^doc-[a-z0-9-]+$/.test(id)))]
    : [];

  return {
    jurisdiction: VALID_JURISDICTIONS.has(raw.jurisdiction) ? raw.jurisdiction : 'ALL',
    emergencySignal: EMERGENCY_SIGNALS.includes(raw.emergencySignal) ? raw.emergencySignal : 'stable_post_care',
    incidentType: INCIDENT_TYPES.includes(raw.incidentType) ? raw.incidentType : 'grievous_hurt',
    vehicleStatus: VEHICLE_STATUSES.includes(raw.vehicleStatus) ? raw.vehicleStatus : 'unknown',
    employmentNexus: TRI_STATE_OPTIONS.includes(raw.employmentNexus) ? raw.employmentNexus : 'unknown',
    hospitalType: HOSPITAL_TYPES.includes(raw.hospitalType) ? raw.hospitalType : 'unknown',
    admittedWithin24h: TRI_STATE_OPTIONS.includes(raw.admittedWithin24h) ? raw.admittedWithin24h : 'unknown',
    accidentDate: isValidIsoDate(raw.accidentDate) ? raw.accidentDate : '',
    checkedIds,
    savedAt: typeof raw.savedAt === 'string' ? raw.savedAt.slice(0, 32) : '',
  };
}

/**
 * Loads a previously consented local draft, or returns null.
 */
export function loadLocalDraft() {
  if (canUseLocalStorage()) {
    try {
      const serialized = window.localStorage.getItem(STORAGE_KEY);
      if (serialized) {
        const parsed = JSON.parse(serialized);
        return sanitizeDraft(parsed);
      }
    } catch {
      return memoryDraft ? sanitizeDraft(memoryDraft) : null;
    }
  }
  return memoryDraft ? sanitizeDraft(memoryDraft) : null;
}

/**
 * Saves a sanitized, non-identifying draft ONLY when consentGranted === true.
 * @returns {{ saved: boolean, storage: 'localStorage' | 'memory' | 'blocked' }}
 */
export function saveLocalDraft(rawDraft, consentGranted) {
  if (!consentGranted) {
    return { saved: false, storage: 'blocked' };
  }
  const clean = sanitizeDraft({
    ...rawDraft,
    savedAt: new Date().toISOString().slice(0, 10),
  });
  if (!clean) {
    return { saved: false, storage: 'blocked' };
  }
  memoryDraft = clean;
  if (canUseLocalStorage()) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
      return { saved: true, storage: 'localStorage' };
    } catch {
      return { saved: true, storage: 'memory' };
    }
  }
  return { saved: true, storage: 'memory' };
}

/**
 * Withdraws consent and immediately deletes both localStorage and in-memory drafts.
 */
export function withdrawConsentAndClearStorage() {
  memoryDraft = null;
  if (canUseLocalStorage()) {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors in restricted environments.
    }
  }
}
