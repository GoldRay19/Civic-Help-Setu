/**
 * Offline-first local persistence for #7320 (`chs_hwc_response_guide_v1`).
 * - Redacts sensitive text defensively before saving.
 * - Handles corrupt JSON gracefully with safe recovery.
 * - Falls back to in-memory state when localStorage is unavailable or throws.
 */
import { redactSensitiveText, sanitizeOfficialUrl } from './privacy.js';

export const STORAGE_KEY = 'chs_hwc_response_guide_v1';

let memoryFallbackState = null;

export function createEmptyState() {
  return {
    version: 1,
    checkedEvidence: [],
    notes: [],
    correctionDrafts: [],
  };
}

function normalizeState(raw) {
  if (!raw || typeof raw !== 'object') return createEmptyState();
  const checkedEvidence = Array.isArray(raw.checkedEvidence)
    ? [...new Set(raw.checkedEvidence.filter((id) => typeof id === 'string').slice(0, 50))]
    : [];

  const notes = Array.isArray(raw.notes)
    ? raw.notes
        .filter((n) => n && typeof n === 'object' && typeof n.id === 'string')
        .slice(0, 25)
        .map((n) => ({
          id: redactSensitiveText(n.id, { max: 80 }),
          recordType: 'local_draft_unverified',
          jurisdictionId: typeof n.jurisdictionId === 'string' ? n.jurisdictionId : 'other_unlisted',
          incidentType: typeof n.incidentType === 'string' ? n.incidentType : 'crop_damage',
          zoneContext: typeof n.zoneContext === 'string' ? n.zoneContext : 'revenue_private',
          urgencyId: typeof n.urgencyId === 'string' ? n.urgencyId : 'post_incident_damage',
          incidentDate: typeof n.incidentDate === 'string' ? n.incidentDate : '',
          summary: redactSensitiveText(n.summary || '', { max: 600 }),
          nextStep: redactSensitiveText(n.nextStep || '', { max: 300 }),
          redactedCount: Number.isFinite(n.redactedCount) ? n.redactedCount : 0,
          savedAt: typeof n.savedAt === 'string' ? n.savedAt : '',
        }))
    : [];

  const correctionDrafts = Array.isArray(raw.correctionDrafts)
    ? raw.correctionDrafts
        .filter((c) => c && typeof c === 'object' && typeof c.id === 'string')
        .slice(0, 15)
        .map((c) => ({
          id: redactSensitiveText(c.id, { max: 80 }),
          recordType: 'local_correction_draft_unsubmitted',
          category: typeof c.category === 'string' ? c.category : 'missing',
          jurisdictionId: typeof c.jurisdictionId === 'string' ? c.jurisdictionId : 'other_unlisted',
          notes: redactSensitiveText(c.notes || '', { max: 500 }),
          officialUrl: sanitizeOfficialUrl(c.officialUrl || '', { requireGovDomain: true }),
          createdAt: typeof c.createdAt === 'string' ? c.createdAt : '',
        }))
    : [];

  return {
    version: 1,
    checkedEvidence,
    notes,
    correctionDrafts,
  };
}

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

export function loadGuideState() {
  const storage = getStorage();
  if (!storage) {
    return {
      state: memoryFallbackState ? normalizeState(memoryFallbackState) : createEmptyState(),
      fallback: true,
      parseError: false,
    };
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return { state: createEmptyState(), fallback: false, parseError: false };
    }
    const parsed = JSON.parse(raw);
    return { state: normalizeState(parsed), fallback: false, parseError: false };
  } catch {
    return { state: createEmptyState(), fallback: false, parseError: true };
  }
}

export function saveGuideState(nextState) {
  const safeState = normalizeState(nextState);
  const storage = getStorage();
  if (!storage) {
    memoryFallbackState = safeState;
    return { state: safeState, fallback: true };
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(safeState));
    memoryFallbackState = null;
    return { state: safeState, fallback: false };
  } catch {
    memoryFallbackState = safeState;
    return { state: safeState, fallback: true };
  }
}

export function clearGuideState() {
  memoryFallbackState = null;
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors; memory state is already cleared.
    }
  }
  return createEmptyState();
}

export function resetMemoryFallbackForTests() {
  memoryFallbackState = null;
}
