/**
 * Offline-first local storage for maintainer cleanup staging state (#8051).
 *
 * Stores ONLY archived-from-active notice IDs and privacy-redacted local update
 * audit rows. Falls back cleanly to in-memory storage during SSR or restricted
 * browsing modes.
 */

import { redactMaintainerText, safeOfficialSourceUrl } from './privacy.js';

export const STORAGE_KEY = 'chs_emergency_notice_cleanup_state_v1';
const MAX_UPDATES = 50;

let memoryState = {
  archivedIds: [],
  localUpdates: [],
};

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

function sanitizeUpdate(entry = {}) {
  return {
    id: String(entry.id || `local-${Date.now()}`).slice(0, 60),
    noticeId: redactMaintainerText(entry.noticeId || '', { max: 80, multiline: false }),
    action: redactMaintainerText(entry.action || '', { max: 40, multiline: false }),
    note: redactMaintainerText(entry.note || '', { max: 1000, multiline: true }),
    sourceCondition: redactMaintainerText(entry.sourceCondition || '', { max: 400, multiline: true }),
    sourceUrl: entry.sourceUrl ? safeOfficialSourceUrl(entry.sourceUrl) : '',
    supersededById: redactMaintainerText(entry.supersededById || '', { max: 80, multiline: false }),
    expiryTime: String(entry.expiryTime || '').slice(0, 60),
    createdAt: String(entry.createdAt || new Date().toISOString()).slice(0, 40),
    checksum: String(entry.checksum || '').slice(0, 16),
    submissionState: 'NOT_PUBLISHED_LOCAL_ONLY',
  };
}

export function loadCleanupState() {
  const store = getStorage();
  if (!store) {
    return {
      archivedIds: [...memoryState.archivedIds],
      localUpdates: [...memoryState.localUpdates],
    };
  }
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return { archivedIds: [], localUpdates: [] };
    const parsed = JSON.parse(raw);
    return {
      archivedIds: Array.isArray(parsed?.archivedIds)
        ? parsed.archivedIds.map((id) => String(id).slice(0, 80))
        : [],
      localUpdates: Array.isArray(parsed?.localUpdates)
        ? parsed.localUpdates.map(sanitizeUpdate).slice(0, MAX_UPDATES)
        : [],
    };
  } catch {
    return { archivedIds: [], localUpdates: [] };
  }
}

export function saveCleanupState(state = {}) {
  const next = {
    archivedIds: Array.from(new Set((state.archivedIds || []).map((id) => String(id).slice(0, 80)))),
    localUpdates: (state.localUpdates || []).map(sanitizeUpdate).slice(0, MAX_UPDATES),
  };
  const store = getStorage();
  if (!store) {
    memoryState = next;
    return { saved: true, persistedToDisk: false, state: next };
  }
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(next));
    return { saved: true, persistedToDisk: true, state: next };
  } catch {
    memoryState = next;
    return { saved: true, persistedToDisk: false, state: next };
  }
}

export function clearCleanupState() {
  memoryState = { archivedIds: [], localUpdates: [] };
  const store = getStorage();
  if (!store) return;
  try {
    store.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in restricted browser contexts
  }
}
