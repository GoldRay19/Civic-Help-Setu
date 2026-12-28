/**
 * @file storage.js
 * @description Versioned, privacy-safe on-device `localStorage` persistence for
 * masked safeguarding follow-up references (Issue #6462).
 *
 * Includes corrupt-payload recovery and automatic SSR/private-mode memory
 * fallback. Never transmits anything remotely and enforces redaction before save.
 */

import { redactChildSensitiveText, validateMaskedReference } from './privacy.js';
import { DATA_LAYERS, LOCAL_REFERENCE_STAGES } from './schema.js';

export const STORAGE_KEY = 'chs_cci_safeguarding_portal_v1';
export const STORAGE_VERSION = 1;

const VALID_STAGE_IDS = new Set(LOCAL_REFERENCE_STAGES.map((s) => s.id));
const memoryFallback = new Map();

function getBrowserStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probeKey = `${STORAGE_KEY}__probe`;
      window.localStorage.setItem(probeKey, '1');
      window.localStorage.removeItem(probeKey);
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function sanitizeStoredReference(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const refCheck = validateMaskedReference(raw.maskedReference);
  if (!refCheck.valid) return null;

  const noteResult = redactChildSensitiveText(typeof raw.sanitizedNote === 'string' ? raw.sanitizedNote : '');
  const stageId = VALID_STAGE_IDS.has(raw.stageId) ? raw.stageId : 'draft_note';

  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 64) : `ref-${Date.now()}`,
    maskedReference: refCheck.value,
    stateCode: typeof raw.stateCode === 'string' ? raw.stateCode.slice(0, 10) : 'MH',
    channelId: typeof raw.channelId === 'string' ? raw.channelId.slice(0, 32) : 'ch_1098',
    stageId,
    loggedDate:
      typeof raw.loggedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.loggedDate)
        ? raw.loggedDate
        : new Date().toISOString().slice(0, 10),
    sanitizedNote: noteResult.sanitized.slice(0, 400),
    dataLayer: DATA_LAYERS.LOCAL_NOTE,
    officiallyConfirmed: false,
  };
}

export function loadLocalReferences() {
  const storage = getBrowserStorage();
  const raw = storage ? storage.getItem(STORAGE_KEY) : memoryFallback.get(STORAGE_KEY) || null;

  if (!raw) {
    return {
      references: [],
      recoveredFromCorruption: false,
      usedFallbackStorage: !storage,
    };
  }

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.version !== STORAGE_VERSION) {
      return {
        references: [],
        recoveredFromCorruption: true,
        usedFallbackStorage: !storage,
      };
    }

    const references = Array.isArray(parsed.references)
      ? parsed.references.map(sanitizeStoredReference).filter(Boolean)
      : [];

    return {
      references,
      recoveredFromCorruption: false,
      usedFallbackStorage: !storage,
    };
  } catch {
    return {
      references: [],
      recoveredFromCorruption: true,
      usedFallbackStorage: !storage,
    };
  }
}

export function saveLocalReferences(references) {
  const clean = Array.isArray(references)
    ? references.map(sanitizeStoredReference).filter(Boolean)
    : [];
  const payload = JSON.stringify({
    version: STORAGE_VERSION,
    references: clean,
  });

  const storage = getBrowserStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, payload);
      return { saved: true, usedFallbackStorage: false };
    } catch {
      memoryFallback.set(STORAGE_KEY, payload);
      return { saved: true, usedFallbackStorage: true };
    }
  }

  memoryFallback.set(STORAGE_KEY, payload);
  return { saved: true, usedFallbackStorage: true };
}

export function clearLocalReferences() {
  const storage = getBrowserStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage access errors in restricted environments.
    }
  }
  memoryFallback.delete(STORAGE_KEY);
}
