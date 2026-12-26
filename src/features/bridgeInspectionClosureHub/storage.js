/**
 * Safe local-only storage for editorial review flags.
 * Works under SSR and restricted browser storage without throwing.
 * All saved notes pass through PII and structural-vulnerability redaction.
 */

import { sanitizePublicText } from './privacy.js';

export const EDITORIAL_FLAGS_STORAGE_KEY = 'civic_help_setu.bridge_closure_editorial_flags.v1';

function getSafeStorage(storage) {
  if (storage) return storage;
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadEditorialFlags(storage) {
  const store = getSafeStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(EDITORIAL_FLAGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        item &&
        typeof item.id === 'string' &&
        typeof item.noticeId === 'string' &&
        typeof item.reason === 'string',
    );
  } catch {
    return [];
  }
}

export function saveEditorialFlags(flags, storage) {
  const store = getSafeStorage(storage);
  if (!store) return false;
  try {
    store.setItem(EDITORIAL_FLAGS_STORAGE_KEY, JSON.stringify(flags));
    return true;
  } catch {
    return false;
  }
}

export function createEditorialFlag({ noticeId, bridgeName, reason, note, createdAt }) {
  const sanitized = sanitizePublicText(note || '', 320);
  const timestamp = createdAt || new Date().toISOString();
  return {
    flag: {
      id: `flag-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      noticeId: String(noticeId || '').trim(),
      bridgeName: sanitizePublicText(bridgeName || '', 120).text,
      reason: String(reason || 'contradictory_notice'),
      note: sanitized.text,
      createdAt: timestamp,
      localOnly: true,
    },
    wasRedacted: sanitized.piiRedacted || sanitized.structuralRedacted,
    redactedRules: sanitized.redactedRules,
  };
}
