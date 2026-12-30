/**
 * @file storage.js
 * @description Opt-in localStorage persistence for the Public Grievance Hearing
 * Preparation Checklist (#7897). Fails gracefully when storage is unavailable
 * or corrupted, and never saves anything unless the resident opts in.
 */

export const STORAGE_KEY = 'chs-public-grievance-hearing-prep-checklist:v1';

export function loadSavedChecklist(storage = defaultStorage()) {
  if (!storage) {
    return { ok: false, reason: 'unavailable', data: null };
  }
  let raw;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return { ok: false, reason: 'error', data: null };
  }
  if (!raw) return { ok: true, reason: 'empty', data: null };
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.version !== 1 || !parsed.data) {
      return { ok: false, reason: 'corrupt', data: null };
    }
    return { ok: true, reason: 'loaded', data: parsed.data };
  } catch {
    return { ok: false, reason: 'corrupt', data: null };
  }
}

export function saveChecklist(data, storage = defaultStorage()) {
  if (!storage) {
    return {
      ok: false,
      message: 'Browser storage is unavailable. Download or print your checklist instead.',
    };
  }
  try {
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        savedAt: new Date().toISOString(),
        data,
      }),
    );
    return {
      ok: true,
      message: 'Saved locally on this device only. Do not save on shared or public computers.',
    };
  } catch {
    return {
      ok: false,
      message:
        'Could not save to browser storage (quota full or blocked). Download or print your checklist instead.',
    };
  }
}

export function clearChecklist(storage = defaultStorage()) {
  if (!storage) {
    return { ok: false, message: 'Browser storage is unavailable.' };
  }
  try {
    storage.removeItem(STORAGE_KEY);
    return { ok: true, message: 'Saved local copy removed from this browser.' };
  } catch {
    return { ok: false, message: 'Could not clear browser storage.' };
  }
}

function defaultStorage() {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage || null;
  } catch {
    return null;
  }
}
