/**
 * @file storage.js
 * @description Safe localStorage draft recovery with automatic in-memory fallback
 * for SSR, private browsing, and restricted contexts. Sensitive values are
 * redacted before persistence.
 */

import { redactSensitiveText, stripForbiddenKeys } from './privacy.js';

export const STORAGE_KEY = 'civic_skill_training_disclosure_draft_v1';
const memoryFallback = new Map();

function resolveStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probeKey = `${STORAGE_KEY}__probe__`;
      window.localStorage.setItem(probeKey, '1');
      window.localStorage.removeItem(probeKey);
      return { driver: window.localStorage, mode: 'localStorage' };
    }
  } catch {
    // Fall back to in-memory storage when localStorage is unavailable.
  }
  return { driver: null, mode: 'memory' };
}

export function sanitizeDraft(draft = {}) {
  const safeObj = stripForbiddenKeys(draft);
  const rawNotes = safeObj.userNotes || {};
  return {
    selectedRecordId: typeof safeObj.selectedRecordId === 'string' ? safeObj.selectedRecordId : '',
    checkedEvidenceIds: Array.isArray(safeObj.checkedEvidenceIds)
      ? safeObj.checkedEvidenceIds.filter((id) => typeof id === 'string')
      : [],
    locale: safeObj.locale === 'hi' ? 'hi' : 'en',
    userNotes: {
      deskVisitDate:
        typeof rawNotes.deskVisitDate === 'string' ? rawNotes.deskVisitDate.slice(0, 20) : '',
      nextStep: redactSensitiveText(
        typeof rawNotes.nextStep === 'string' ? rawNotes.nextStep.slice(0, 300) : ''
      ).text,
      general: redactSensitiveText(
        typeof rawNotes.general === 'string' ? rawNotes.general.slice(0, 1000) : ''
      ).text,
    },
    savedAt: typeof safeObj.savedAt === 'string' ? safeObj.savedAt : new Date().toISOString(),
  };
}

export function loadDraft() {
  const { driver, mode } = resolveStorage();
  try {
    const raw = driver ? driver.getItem(STORAGE_KEY) : memoryFallback.get(STORAGE_KEY) || null;
    if (!raw) return { draft: null, storageMode: mode };
    const parsed = JSON.parse(raw);
    return { draft: sanitizeDraft(parsed), storageMode: mode };
  } catch {
    return { draft: null, storageMode: mode };
  }
}

export function saveDraft(draft) {
  const { driver, mode } = resolveStorage();
  const clean = sanitizeDraft({ ...draft, savedAt: new Date().toISOString() });
  try {
    const serialized = JSON.stringify(clean);
    if (driver) {
      driver.setItem(STORAGE_KEY, serialized);
    } else {
      memoryFallback.set(STORAGE_KEY, serialized);
    }
    return { ok: true, draft: clean, storageMode: mode };
  } catch {
    try {
      memoryFallback.set(STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // Ignore non-serializable fallback errors.
    }
    return { ok: false, draft: clean, storageMode: 'memory' };
  }
}

export function clearDraft() {
  memoryFallback.delete(STORAGE_KEY);
  const { driver } = resolveStorage();
  if (driver) {
    try {
      driver.removeItem(STORAGE_KEY);
    } catch {
      // Ignore removal errors.
    }
  }
}
