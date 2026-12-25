/**
 * @file storage.js
 * @description Offline browser persistence for the Public Cremation and Burial Fee Receipt
 * Audit and Refund Request Organizer (#5474). Safely degrades when storage is unavailable.
 */

export const STORAGE_KEY = 'chs_cremation_burial_fee_audit_organizer_v1';

function getStorage() {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  return window.localStorage;
}

export function loadSavedAuditCases() {
  const storage = getStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAuditCases(cases) {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(Array.isArray(cases) ? cases : []));
    return true;
  } catch {
    return false;
  }
}

export function clearSavedAuditCases() {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
