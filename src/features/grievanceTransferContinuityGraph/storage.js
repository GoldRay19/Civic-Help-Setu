/**
 * SSR-safe browser localStorage persistence for user-maintained grievance handoffs,
 * community notes, local editorial queue overrides, carryover checklist state,
 * and low-bandwidth display preference (#5598).
 *
 * Official department charters and baseline reference records are never mutated here.
 */

export const STORAGE_KEY = 'civicbridge_grievance_transfer_graph_v1';

export function createEmptyLocalState() {
  return {
    version: 1,
    userHandoffsByCase: {},
    communitySubmissions: [],
    localEditorialFlags: [],
    reviewOverrides: {},
    carryoverChecklist: {},
    lowBandwidthMode: false,
    updatedAt: null,
  };
}

function getStorage() {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage || null;
  } catch {
    return null;
  }
}

export function loadLocalState() {
  const storage = getStorage();
  if (!storage) return createEmptyLocalState();
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyLocalState();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return createEmptyLocalState();
    return {
      version: 1,
      userHandoffsByCase:
        parsed.userHandoffsByCase && typeof parsed.userHandoffsByCase === 'object'
          ? parsed.userHandoffsByCase
          : {},
      communitySubmissions: Array.isArray(parsed.communitySubmissions)
        ? parsed.communitySubmissions
        : [],
      localEditorialFlags: Array.isArray(parsed.localEditorialFlags)
        ? parsed.localEditorialFlags
        : [],
      reviewOverrides:
        parsed.reviewOverrides && typeof parsed.reviewOverrides === 'object'
          ? parsed.reviewOverrides
          : {},
      carryoverChecklist:
        parsed.carryoverChecklist && typeof parsed.carryoverChecklist === 'object'
          ? parsed.carryoverChecklist
          : {},
      lowBandwidthMode: Boolean(parsed.lowBandwidthMode),
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
    };
  } catch {
    return createEmptyLocalState();
  }
}

export function saveLocalState(state) {
  const storage = getStorage();
  const payload = {
    ...createEmptyLocalState(),
    ...state,
    version: 1,
    updatedAt: new Date().toISOString(),
  };
  if (!storage) return { saved: false, state: payload };
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { saved: true, state: payload };
  } catch {
    return { saved: false, state: payload };
  }
}

export function clearLocalState() {
  const storage = getStorage();
  if (!storage) return { cleared: false };
  try {
    storage.removeItem(STORAGE_KEY);
    return { cleared: true };
  } catch {
    return { cleared: false };
  }
}
