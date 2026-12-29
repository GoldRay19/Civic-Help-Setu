/**
 * @file storage.js
 * @description Consent-gated, privacy-scrubbed browser storage for the
 * Municipal Streetlight Asset Failure, Repair SLA and Repeat-Outage Tracker (#6445).
 *
 * Guarantees:
 *  - ZERO localStorage writes occur until the user explicitly opts in.
 *  - Every persisted record passes `scrubRecordForPublicShare`.
 *  - One-click withdrawal purges stored data immediately.
 *  - Graceful in-memory fallback for SSR, private browsing, or quota errors.
 */

import { redactFreeText, scrubRecordForPublicShare } from './privacy.js';

export const STORAGE_KEY = 'chs_municipal_streetlight_sla_tracker_v1';

let memoryFallback = null;

function getSafeStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadTrackerState() {
  const storage = getSafeStorage();
  try {
    const raw = storage ? storage.getItem(STORAGE_KEY) : memoryFallback;
    if (!raw) return null;
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!parsed || typeof parsed !== 'object' || parsed.consentAccepted !== true) {
      return null;
    }
    return {
      consentAccepted: true,
      jurisdictionId: typeof parsed.jurisdictionId === 'string' ? parsed.jurisdictionId : 'national_central',
      districtLabel: redactFreeText(parsed.districtLabel || '', { max: 80, multiline: false }),
      localityTierId: typeof parsed.localityTierId === 'string' ? parsed.localityTierId : 'metro_corporation',
      departmentTrackId: typeof parsed.departmentTrackId === 'string' ? parsed.departmentTrackId : 'municipal_ulb',
      serviceVariationId: typeof parsed.serviceVariationId === 'string' ? parsed.serviceVariationId : 'new_outage_report',
      localDrafts: Array.isArray(parsed.localDrafts)
        ? parsed.localDrafts
            .filter((r) => r && r.dataKind !== 'synthetic_sample')
            .map((r) => scrubRecordForPublicShare({ ...r, dataKind: 'local_draft' }))
            .filter(Boolean)
        : [],
    };
  } catch {
    return null;
  }
}

/**
 * Saves tracker state ONLY when `consentAccepted` is strictly true.
 * Returns `{ saved: boolean, storageMode: 'localStorage' | 'memory' | 'blocked' }`.
 */
export function saveTrackerState(state) {
  if (!state || state.consentAccepted !== true) {
    return { saved: false, storageMode: 'blocked' };
  }

  const sanitized = {
    version: 1,
    consentAccepted: true,
    jurisdictionId: String(state.jurisdictionId || 'national_central'),
    districtLabel: redactFreeText(state.districtLabel || '', { max: 80, multiline: false }),
    localityTierId: String(state.localityTierId || 'metro_corporation'),
    departmentTrackId: String(state.departmentTrackId || 'municipal_ulb'),
    serviceVariationId: String(state.serviceVariationId || 'new_outage_report'),
    localDrafts: Array.isArray(state.localDrafts)
      ? state.localDrafts
          .filter((r) => r && r.dataKind !== 'synthetic_sample')
          .map((r) => scrubRecordForPublicShare({ ...r, dataKind: 'local_draft' }))
          .filter(Boolean)
      : [],
  };

  const serialized = JSON.stringify(sanitized);
  const storage = getSafeStorage();
  if (!storage) {
    memoryFallback = serialized;
    return { saved: true, storageMode: 'memory' };
  }
  try {
    storage.setItem(STORAGE_KEY, serialized);
    return { saved: true, storageMode: 'localStorage' };
  } catch {
    memoryFallback = serialized;
    return { saved: true, storageMode: 'memory' };
  }
}

export function clearTrackerState() {
  memoryFallback = null;
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in restricted browser contexts.
  }
}
