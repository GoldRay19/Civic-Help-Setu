/**
 * @file storage.js
 * @description Offline browser persistence for the Public Hospital Medical Record Copy
 * Request and Delay Escalation Guide (#5493). Safely degrades when storage is unavailable
 * and strips any prohibited credential or file-upload keys before saving.
 */

import { FORBIDDEN_UPLOAD_AND_CREDENTIAL_KEYS } from './privacy.js';

export const STORAGE_KEY = 'chs_public_hospital_medical_record_guide_v1';

function getStorage() {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  return window.localStorage;
}

function stripForbiddenKeys(value) {
  if (Array.isArray(value)) return value.map(stripForbiddenKeys);
  if (value && typeof value === 'object') {
    const clean = {};
    for (const [k, v] of Object.entries(value)) {
      if (FORBIDDEN_UPLOAD_AND_CREDENTIAL_KEYS.has(k.toLowerCase())) continue;
      clean[k] = stripForbiddenKeys(v);
    }
    return clean;
  }
  return value;
}

export function loadSavedRequestCases() {
  const storage = getStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(stripForbiddenKeys) : [];
  } catch {
    return [];
  }
}

export function saveRequestCases(cases) {
  const storage = getStorage();
  if (!storage) return false;
  try {
    const sanitized = (Array.isArray(cases) ? cases : []).map(stripForbiddenKeys);
    storage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    return true;
  } catch {
    return false;
  }
}

export function clearSavedRequestCases() {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
