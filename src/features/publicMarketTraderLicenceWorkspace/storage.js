/**
 * @file storage.js
 * @description SSR-safe offline browser persistence for the Public Market Trader
 * Licence Fee Revision & Renewal Objection Evidence Workspace (#5509).
 */

export const STORAGE_KEY = 'chs_public_market_trader_licence_workspace_v1';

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

export function loadSavedWorkspaceState() {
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

export function saveWorkspaceState(state) {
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

export function clearWorkspaceState() {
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
