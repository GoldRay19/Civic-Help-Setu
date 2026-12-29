/**
 * @file storage.js
 * @description Consent-gated `localStorage` persistence for the Public Event
 * Crowd Safety Permission and Complaint Guide (#7325).
 *
 * Guarantees:
 * - Zero writes prior to explicit opt-in consent.
 * - Automatic pre-save redaction and stripping of disallowed upload keys.
 * - One-click withdrawal purges stored state completely.
 * - Safe in-memory fallback when `localStorage` is unavailable or blocked.
 */

import { redactDraftObject } from './privacy.js';

export const STORAGE_KEY = 'chs_public_event_crowd_safety_guide_v1';

let memoryFallback = null;

function getSafeStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadGuideState() {
  const store = getSafeStorage();
  try {
    const raw = store ? store.getItem(STORAGE_KEY) : memoryFallback;
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.consentGiven !== true) {
      return null;
    }
    return redactDraftObject(parsed);
  } catch {
    return null;
  }
}

export function saveGuideState(state) {
  if (!state || state.consentGiven !== true) {
    clearGuideState();
    return { saved: false, reason: 'consent_required' };
  }

  const redacted = redactDraftObject({
    consentGiven: true,
    savedAt: new Date().toISOString().slice(0, 10),
    jurisdictionId: state.jurisdictionId || 'national_central',
    tierId: state.tierId || 'district',
    pathwayId: state.pathwayId || 'permission_planning',
    venueTypeId: state.venueTypeId || 'open_ground',
    crowdCount: state.crowdCount || '',
    eventDate: state.eventDate || '',
    endTime24h: state.endTime24h || '',
    hasTemporaryStructure: Boolean(state.hasTemporaryStructure),
    usesLoudspeaker: Boolean(state.usesLoudspeaker),
    concernTypeId: state.concernTypeId || 'blocked_exits_pre_event',
    checkedDocIds: Array.isArray(state.checkedDocIds) ? state.checkedDocIds : [],
    checkedSafetyIds: Array.isArray(state.checkedSafetyIds) ? state.checkedSafetyIds : [],
    notes: typeof state.notes === 'string' ? state.notes : '',
  });

  const serialized = JSON.stringify(redacted);
  const store = getSafeStorage();
  try {
    if (store) {
      store.setItem(STORAGE_KEY, serialized);
    } else {
      memoryFallback = serialized;
    }
    return { saved: true, sanitized: redacted };
  } catch {
    memoryFallback = serialized;
    return { saved: true, sanitized: redacted, fallback: true };
  }
}

export function clearGuideState() {
  memoryFallback = null;
  const store = getSafeStorage();
  try {
    if (store) {
      store.removeItem(STORAGE_KEY);
    }
    return { cleared: true };
  } catch {
    return { cleared: true, fallback: true };
  }
}
