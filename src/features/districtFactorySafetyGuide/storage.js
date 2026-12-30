/**
 * @file storage.js
 * @description SSR-safe, local-only reference note persistence for Issue #6457.
 * Never transmits user-entered references over the network and fails gracefully when
 * localStorage is unavailable or full.
 */

export const STORAGE_KEY = 'chs_district_factory_safety_refs_v1';

/**
 * Safely reads saved local reference notes from localStorage.
 * @returns {{ notes: object[], error: string }}
 */
export function loadLocalNotes(storage = typeof window !== 'undefined' ? window.localStorage : null) {
  if (!storage || typeof storage.getItem !== 'function') {
    return { notes: [], error: '' };
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { notes: [], error: '' };
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return { notes: [], error: 'Saved local notes were unreadable and have been ignored.' };
    }
    const clean = parsed.filter(
      (item) => item && typeof item === 'object' && typeof item.referenceId === 'string',
    );
    return { notes: clean, error: '' };
  } catch {
    return {
      notes: [],
      error: 'Could not read local browser storage. Your guide still works without saving notes.',
    };
  }
}

/**
 * Safely saves local reference notes to localStorage.
 * @returns {{ ok: boolean, error: string }}
 */
export function saveLocalNotes(
  notes,
  storage = typeof window !== 'undefined' ? window.localStorage : null,
) {
  if (!storage || typeof storage.setItem !== 'function') {
    return {
      ok: false,
      error: 'Browser storage is unavailable in this environment; notes are kept for this session only.',
    };
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(Array.isArray(notes) ? notes : []));
    return { ok: true, error: '' };
  } catch {
    return {
      ok: false,
      error: 'Could not save to browser storage (quota or privacy mode). Export CSV to keep a private copy.',
    };
  }
}

/**
 * Safely clears local reference notes from localStorage.
 */
export function clearLocalNotes(
  storage = typeof window !== 'undefined' ? window.localStorage : null,
) {
  if (!storage || typeof storage.removeItem !== 'function') return { ok: true, error: '' };
  try {
    storage.removeItem(STORAGE_KEY);
    return { ok: true, error: '' };
  } catch {
    return { ok: false, error: 'Could not clear browser storage automatically.' };
  }
}
