/**
 * Consent-gated local draft storage for Fire Safety Certificate Verification and
 * Building Inspection Complaint Guide (#6960).
 *
 * Guarantees:
 * - Zero writes to localStorage until explicit opt-in consent is granted.
 * - Automatic redaction and disallowed-upload stripping before saving.
 * - One-click purge on consent withdrawal.
 * - Safe in-memory fallback when localStorage is unavailable or throws.
 */

import { stripUploadsAndRedactDraft } from './privacy.js';

export const STORAGE_KEY = 'chs_fire_safety_verification_complaint_guide_v1';

let memoryFallback = null;

function getSafeLocalStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadLocalDraft() {
  const store = getSafeLocalStorage();
  try {
    const raw = store ? store.getItem(STORAGE_KEY) : memoryFallback;
    if (!raw) return { found: false, consented: false, data: null, mode: store ? 'localStorage' : 'memory' };
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.consented !== true) {
      return { found: false, consented: false, data: null, mode: store ? 'localStorage' : 'memory' };
    }
    return {
      found: true,
      consented: true,
      data: stripUploadsAndRedactDraft(parsed.data || {}),
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : null,
      mode: store ? 'localStorage' : 'memory',
    };
  } catch {
    return { found: false, consented: false, data: null, mode: 'memory' };
  }
}

export function saveLocalDraft(draftData, { consented = false } = {}) {
  if (!consented) {
    return { saved: false, reason: 'consent_required', data: null };
  }
  const safeData = stripUploadsAndRedactDraft(draftData || {});
  const payload = {
    version: 1,
    consented: true,
    savedAt: new Date().toISOString(),
    data: safeData,
  };
  const serialized = JSON.stringify(payload);
  const store = getSafeLocalStorage();
  try {
    if (store) {
      store.setItem(STORAGE_KEY, serialized);
      return { saved: true, mode: 'localStorage', data: safeData, savedAt: payload.savedAt };
    }
    memoryFallback = serialized;
    return { saved: true, mode: 'memory', data: safeData, savedAt: payload.savedAt };
  } catch {
    memoryFallback = serialized;
    return { saved: true, mode: 'memory', data: safeData, savedAt: payload.savedAt };
  }
}

export function purgeLocalDraft() {
  memoryFallback = null;
  const store = getSafeLocalStorage();
  try {
    if (store) store.removeItem(STORAGE_KEY);
    return { purged: true, mode: store ? 'localStorage' : 'memory' };
  } catch {
    return { purged: true, mode: 'memory' };
  }
}
