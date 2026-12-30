import { redactDraftObject } from './privacy.js';
import {
  ALLOWED_DISRUPTION_TYPES,
  ALLOWED_LANGUAGES,
  ALLOWED_PASSENGER_GROUPS,
} from './schema.js';

export const STORAGE_KEY = 'chs_emergency_rail_station_guide_v1';

const EMPTY_DRAFT = Object.freeze({
  consentGiven: false,
  selectedStationId: 'stn-ndls',
  passengerGroup: 'stranded_passengers',
  disruptionType: 'major_delay',
  meetingPointNote: '',
  language: 'en',
  compactMode: false,
});

let memoryFallbackDraft = null;

function getSafeStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const probeKey = `${STORAGE_KEY}__probe`;
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return window.localStorage;
  } catch {
    return null;
  }
}

function normalizeDraft(raw) {
  if (!raw || typeof raw !== 'object') {
    return { ...EMPTY_DRAFT };
  }
  const safe = redactDraftObject(raw);
  return {
    consentGiven: Boolean(safe.consentGiven),
    selectedStationId:
      typeof safe.selectedStationId === 'string' && safe.selectedStationId.length <= 60
        ? safe.selectedStationId
        : 'stn-ndls',
    passengerGroup: ALLOWED_PASSENGER_GROUPS.includes(safe.passengerGroup)
      ? safe.passengerGroup
      : 'stranded_passengers',
    disruptionType: ALLOWED_DISRUPTION_TYPES.includes(safe.disruptionType)
      ? safe.disruptionType
      : 'major_delay',
    meetingPointNote:
      typeof safe.meetingPointNote === 'string' ? safe.meetingPointNote.slice(0, 240) : '',
    language: ALLOWED_LANGUAGES.includes(safe.language) ? safe.language : 'en',
    compactMode: Boolean(safe.compactMode),
  };
}

export function getInitialDraftState() {
  return { ...EMPTY_DRAFT };
}

export function loadDraftState() {
  const storage = getSafeStorage();
  if (!storage) {
    return {
      draft: memoryFallbackDraft ? normalizeDraft(memoryFallbackDraft) : getInitialDraftState(),
      storageMode: 'memory',
    };
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { draft: getInitialDraftState(), storageMode: 'localStorage' };
    return { draft: normalizeDraft(JSON.parse(raw)), storageMode: 'localStorage' };
  } catch {
    return { draft: getInitialDraftState(), storageMode: 'memory' };
  }
}

export function saveDraftState(rawDraft) {
  const normalized = normalizeDraft(rawDraft);
  if (!normalized.consentGiven) {
    return {
      ok: false,
      draft: normalized,
      storageMode: getSafeStorage() ? 'localStorage' : 'memory',
      reason: 'Tick consent first before saving preferences or notes on this device.',
    };
  }
  const storage = getSafeStorage();
  if (!storage) {
    memoryFallbackDraft = normalized;
    return { ok: true, draft: normalized, storageMode: 'memory' };
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    return { ok: true, draft: normalized, storageMode: 'localStorage' };
  } catch {
    memoryFallbackDraft = normalized;
    return { ok: true, draft: normalized, storageMode: 'memory' };
  }
}

export function withdrawConsentAndClearStorage() {
  memoryFallbackDraft = null;
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors in restricted browser modes.
    }
  }
  return {
    draft: getInitialDraftState(),
    storageMode: storage ? 'localStorage' : 'memory',
  };
}
