/**
 * @file storage.js
 * @description Opt-in, privacy-minimized localStorage helper for Groundwater Extraction
 * Permission and Borewell Compliance Guide (#6876).
 *
 * Defaults to zero browser persistence (in-memory only). When the user explicitly
 * enables "Save non-sensitive draft on this device", data is sanitized and redacted
 * before writing, and safely falls back on SSR, quota errors, or blocked storage.
 */

import { GUIDE_META } from './catalog.js';
import { parseAndValidateDraftJson, buildDraftExportJson } from './engine.js';

export const STORAGE_KEY = 'chs.groundwaterGuide6876.v1';

function getStorage() {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage || null;
  } catch {
    return null;
  }
}

export function readOptInDraft() {
  const storage = getStorage();
  if (!storage) {
    return { ok: true, found: false, data: null, warning: null };
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { ok: true, found: false, data: null, warning: null };
    const parsed = parseAndValidateDraftJson(raw, GUIDE_META.guideVersion);
    if (!parsed.ok) {
      return { ok: false, found: true, data: null, error: parsed.error };
    }
    return {
      ok: true,
      found: true,
      data: parsed.data,
      warning: parsed.warning,
    };
  } catch {
    return {
      ok: false,
      found: false,
      data: null,
      error: 'Browser storage could not be read. Continuing in session-only mode.',
    };
  }
}

export function writeOptInDraft(state) {
  const storage = getStorage();
  if (!storage) {
    return {
      ok: false,
      error: 'Device storage is unavailable in this environment. Changes stay in this session only.',
    };
  }
  try {
    const serialized = buildDraftExportJson(state);
    storage.setItem(STORAGE_KEY, serialized);
    return { ok: true, error: null };
  } catch {
    return {
      ok: false,
      error: 'Could not save draft locally (storage full or blocked). Your work remains in this session.',
    };
  }
}

export function clearOptInDraft() {
  const storage = getStorage();
  if (!storage) return { ok: true, error: null };
  try {
    storage.removeItem(STORAGE_KEY);
    return { ok: true, error: null };
  } catch {
    return { ok: false, error: 'Could not clear browser storage entry.' };
  }
}
