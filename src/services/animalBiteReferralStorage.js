/**
 * Consent-gated, offline-first local storage adapter for the
 * Animal Bite First-Response and Care Locator workspace.
 *
 * - Registered in STORAGE_INVENTORY_ALLOWLIST under `chs_animal_bite_referral_v1`.
 * - Redacts sensitive text patterns before writing to browser storage.
 * - Falls back safely to in-memory storage when localStorage is unavailable or throws.
 */

import { ANIMAL_BITE_REFERRAL_STORAGE_KEY } from '../data/animalBiteReferralData.js';
import { redactSensitiveText } from './animalBiteReferralService.js';

export { ANIMAL_BITE_REFERRAL_STORAGE_KEY };

let memoryFallback = null;

function getBrowserStorage(storageOverride) {
  if (storageOverride) return storageOverride;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

export function createEmptyWorkspaceState() {
  return {
    schemaVersion: 1,
    updatedAt: null,
    form: {
      stateOrUt: '',
      cityOrDistrict: '',
      localityOrLandmark: '',
      facilityKnown: '',
      facilityContactChecked: '',
      careDate: '',
      accessNeeds: '',
      followupContact: '',
    },
    checked: {},
    notes: '',
    chronology: [],
    language: 'en',
    reviewOverlay: null,
  };
}

function sanitizeDraftForStorage(state) {
  const safe = createEmptyWorkspaceState();
  safe.updatedAt = new Date().toISOString();
  safe.language = state?.language === 'hi' ? 'hi' : 'en';

  if (state?.form && typeof state.form === 'object') {
    for (const key of Object.keys(safe.form)) {
      safe.form[key] = redactSensitiveText(state.form[key] || '').text;
    }
  }

  if (state?.checked && typeof state.checked === 'object') {
    safe.checked = Object.fromEntries(
      Object.entries(state.checked).filter(([, value]) => typeof value === 'boolean')
    );
  }

  safe.notes = redactSensitiveText(state?.notes || '').text;

  if (Array.isArray(state?.chronology)) {
    safe.chronology = state.chronology.slice(0, 100).map((entry) => ({
      id: String(entry.id || ''),
      date: String(entry.date || ''),
      category: String(entry.category || 'general'),
      text: redactSensitiveText(entry.text || '').text,
      redactedTypes: Array.isArray(entry.redactedTypes) ? entry.redactedTypes : [],
      entryOrigin: 'user_entered',
      isOfficialStatus: false,
      officialStatusLabel: 'User-entered note — NOT an official case status',
      recordedByRole: entry.recordedByRole === 'reviewer_note' ? 'reviewer_note' : 'resident_note',
    }));
  }

  if (state?.reviewOverlay && typeof state.reviewOverlay === 'object') {
    safe.reviewOverlay = {
      records: Array.isArray(state.reviewOverlay.records) ? state.reviewOverlay.records : [],
      auditLog: Array.isArray(state.reviewOverlay.auditLog) ? state.reviewOverlay.auditLog : [],
      flags: Array.isArray(state.reviewOverlay.flags) ? state.reviewOverlay.flags : [],
    };
  }

  return safe;
}

export function loadWorkspaceDraft({ storage = null, consentGranted = true } = {}) {
  if (!consentGranted) {
    return { ok: true, state: createEmptyWorkspaceState(), restored: false, source: 'consent_disabled' };
  }

  const target = getBrowserStorage(storage);
  try {
    const raw = target ? target.getItem(ANIMAL_BITE_REFERRAL_STORAGE_KEY) : memoryFallback;
    if (!raw) {
      return { ok: true, state: createEmptyWorkspaceState(), restored: false, source: 'empty' };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, state: createEmptyWorkspaceState(), restored: false, error: 'Corrupt local draft.' };
    }
    return {
      ok: true,
      state: {
        ...createEmptyWorkspaceState(),
        ...parsed,
        form: {
          ...createEmptyWorkspaceState().form,
          ...(parsed.form || {}),
        },
      },
      restored: true,
      source: target ? 'localStorage' : 'memory',
    };
  } catch {
    return {
      ok: false,
      state: createEmptyWorkspaceState(),
      restored: false,
      error: 'Unable to read saved local draft.',
    };
  }
}

export function saveWorkspaceDraft(state, { storage = null, consentGranted = true } = {}) {
  if (!consentGranted) {
    return { ok: false, saved: false, reason: 'consent_required' };
  }

  const sanitized = sanitizeDraftForStorage(state);
  const serialized = JSON.stringify(sanitized);
  const target = getBrowserStorage(storage);

  if (target) {
    try {
      target.setItem(ANIMAL_BITE_REFERRAL_STORAGE_KEY, serialized);
      return { ok: true, saved: true, source: 'localStorage', state: sanitized };
    } catch {
      memoryFallback = serialized;
      return { ok: true, saved: true, source: 'memory_fallback', state: sanitized };
    }
  }

  memoryFallback = serialized;
  return { ok: true, saved: true, source: 'memory', state: sanitized };
}

export function clearWorkspaceDraft({ storage = null } = {}) {
  memoryFallback = null;
  const target = getBrowserStorage(storage);
  if (target) {
    try {
      target.removeItem(ANIMAL_BITE_REFERRAL_STORAGE_KEY);
    } catch {
      // ignore storage cleanup errors
    }
  }
  return { ok: true };
}
