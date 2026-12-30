/**
 * @file storage.js
 * @description Opt-in-only localStorage persistence for the Public Tap Water
 * Interruption Notice and Complaint Assistant (#7864). Disabled by default so
 * nothing is saved on a shared device without explicit user consent.
 */

import { SCHEMA_VERSION } from './schema.js';
import { maskReferenceId, scrubSensitiveText, stripForbiddenKeys } from './privacy.js';

export const STORAGE_KEY = 'chs_public_tap_water_interruption_assistant_v1';

function getSafeStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function sanitizeStateForStorage(raw) {
  const stripped = stripForbiddenKeys(raw || {});
  const selection = stripped.selection || {};
  const draft = stripped.draft || {};
  const logEntries = Array.isArray(stripped.logEntries) ? stripped.logEntries : [];

  return {
    schemaVersion: SCHEMA_VERSION,
    savedAt: new Date().toISOString().slice(0, 10),
    selection: {
      stateCode: String(selection.stateCode || ''),
      areaType: String(selection.areaType || ''),
      authorityId: String(selection.authorityId || ''),
      corridorHint: scrubSensitiveText(selection.corridorHint || '').text,
      boundaryOverrideConfirmed: Boolean(selection.boundaryOverrideConfirmed),
    },
    draft: {
      interruptionType: String(draft.interruptionType || 'intermittent_supply'),
      impactBand: String(draft.impactBand || 'unknown'),
      noticeStatus: String(draft.noticeStatus || 'not_checked_yet'),
      startDate: String(draft.startDate || ''),
      endDate: String(draft.endDate || ''),
      expectedSlot: scrubSensitiveText(draft.expectedSlot || '').text,
      notes: scrubSensitiveText(draft.notes || '').text,
      priorComplaintRef: maskReferenceId(draft.priorComplaintRef || ''),
      evidenceChecks:
        draft.evidenceChecks && typeof draft.evidenceChecks === 'object'
          ? { ...draft.evidenceChecks }
          : {},
    },
    logEntries: logEntries.slice(0, 100).map((entry) => ({
      id: String(entry.id || ''),
      date: String(entry.date || ''),
      startTime: String(entry.startTime || ''),
      endTime: String(entry.endTime || ''),
      interruptionType: String(entry.interruptionType || 'intermittent_supply'),
      observation: scrubSensitiveText(entry.observation || '').text,
    })),
  };
}

export function loadSavedState() {
  const storage = getSafeStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.schemaVersion !== SCHEMA_VERSION) return null;
    return sanitizeStateForStorage(parsed);
  } catch {
    return null;
  }
}

export function saveState(state) {
  const storage = getSafeStorage();
  if (!storage) return { ok: false, reason: 'unavailable' };
  try {
    const sanitized = sanitizeStateForStorage(state);
    storage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    return { ok: true };
  } catch {
    return { ok: false, reason: 'quota_or_blocked' };
  }
}

export function clearSavedState() {
  const storage = getSafeStorage();
  if (!storage) return { ok: false };
  try {
    storage.removeItem(STORAGE_KEY);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}
