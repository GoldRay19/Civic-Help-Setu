/**
 * @file storage.js
 * @description SSR-safe browser persistence with in-memory fallback for the School
 * Fee Receipt Dispute and Published Fee Order Comparison Workspace (#6094).
 */

export const STORAGE_KEY = 'chs_school_fee_receipt_dispute_workspace_v1';

let memoryFallback = null;

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadWorkspaceDraft() {
  const storage = getStorage();
  if (!storage) return memoryFallback;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return memoryFallback;
  }
}

export function saveWorkspaceDraft(state) {
  memoryFallback = state;
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearWorkspaceDraft() {
  memoryFallback = null;
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
