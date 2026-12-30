/**
 * Consent-gated, personal-data-free local browser storage for the Road Crash
 * Victim Assistance and Emergency Response Information Hub (#8038).
 *
 * Only non-identifying UI selections (audience, state/UT code, checked
 * preparation checklist IDs) are persisted, and only after explicit user
 * consent. Free-text notes are NEVER persisted.
 */

import { AUDIENCES, JURISDICTIONS, READINESS_CHECKLIST } from './catalog.js';

export const STORAGE_KEY = 'chs_road_crash_victim_hub_v1';

const VALID_AUDIENCES = new Set(AUDIENCES.map((a) => a.id));
const VALID_JURISDICTIONS = new Set(JURISDICTIONS.map((j) => j.code));
const VALID_CHECKLIST_IDS = new Set(READINESS_CHECKLIST.map((c) => c.id));

let memoryFallback = null;

function canUseLocalStorage() {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function sanitizeDraft(input) {
  if (!input || typeof input !== 'object') return null;
  const audience = VALID_AUDIENCES.has(input.audience) ? input.audience : 'witness';
  const jurisdiction = VALID_JURISDICTIONS.has(input.jurisdiction) ? input.jurisdiction : 'ALL';
  const checkedIds = Array.isArray(input.checkedIds)
    ? Array.from(new Set(input.checkedIds.filter((id) => typeof id === 'string' && VALID_CHECKLIST_IDS.has(id))))
    : [];
  return { audience, jurisdiction, checkedIds };
}

export function loadLocalPreferences() {
  if (canUseLocalStorage()) {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return sanitizeDraft(parsed);
      }
    } catch {
      // Fall through to in-memory fallback.
    }
  }
  return memoryFallback ? sanitizeDraft(memoryFallback) : null;
}

export function saveLocalPreferences(draft, consentGranted) {
  if (!consentGranted) {
    return { saved: false, storage: 'none', reason: 'consent_required' };
  }
  const clean = sanitizeDraft(draft);
  if (!clean) {
    return { saved: false, storage: 'none', reason: 'invalid_draft' };
  }

  if (canUseLocalStorage()) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
      memoryFallback = null;
      return { saved: true, storage: 'localStorage' };
    } catch {
      // Fall through to session memory fallback.
    }
  }

  memoryFallback = clean;
  return { saved: true, storage: 'memory' };
}

export function clearLocalPreferences() {
  memoryFallback = null;
  if (canUseLocalStorage()) {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage access errors when clearing.
    }
  }
}
