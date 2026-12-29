import { redactDraftObject } from './privacy.js';
import { isValidClockTime, isValidIsoDate } from './schema.js';

export const STORAGE_KEY = 'chs_noise_pollution_complaint_navigator_v1';

const EMPTY_DRAFT = Object.freeze({
  consentGiven: false,
  stateId: 'IN',
  tierId: 'local_body',
  pathwayId: 'loudspeaker_pa',
  zoneId: 'residential',
  silenceNotified: 'unknown',
  eventDate: '',
  startTime: '',
  endTime: '',
  observationDate: '',
  checkedIds: [],
  personalNote: '',
});

let memoryDraft = null;

function getSafeStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const testKey = `${STORAGE_KEY}__probe`;
    window.localStorage.setItem(testKey, '1');
    window.localStorage.removeItem(testKey);
    return window.localStorage;
  } catch {
    return null;
  }
}

function normalizeDraft(raw) {
  if (!raw || typeof raw !== 'object') return { ...EMPTY_DRAFT, checkedIds: [] };
  const safe = redactDraftObject(raw);
  const checkedIds = Array.isArray(safe.checkedIds)
    ? safe.checkedIds.filter((id) => typeof id === 'string' && id.length <= 64).slice(0, 30)
    : [];
  return {
    consentGiven: Boolean(safe.consentGiven),
    stateId: typeof safe.stateId === 'string' ? safe.stateId : 'IN',
    tierId: typeof safe.tierId === 'string' ? safe.tierId : 'local_body',
    pathwayId: typeof safe.pathwayId === 'string' ? safe.pathwayId : 'loudspeaker_pa',
    zoneId: typeof safe.zoneId === 'string' ? safe.zoneId : 'residential',
    silenceNotified: ['unknown', 'yes', 'no'].includes(safe.silenceNotified)
      ? safe.silenceNotified
      : 'unknown',
    eventDate: isValidIsoDate(safe.eventDate) ? safe.eventDate : '',
    startTime: isValidClockTime(safe.startTime, false) ? safe.startTime : '',
    endTime: isValidClockTime(safe.endTime, true) ? safe.endTime : '',
    observationDate: isValidIsoDate(safe.observationDate) ? safe.observationDate : '',
    checkedIds,
    personalNote: typeof safe.personalNote === 'string' ? safe.personalNote.slice(0, 500) : '',
  };
}

export function getInitialDraftState() {
  return { ...EMPTY_DRAFT, checkedIds: [] };
}

export function loadDraftState() {
  const storage = getSafeStorage();
  if (!storage) {
    return {
      draft: memoryDraft ? normalizeDraft(memoryDraft) : getInitialDraftState(),
      storageMode: 'memory',
      persisted: Boolean(memoryDraft?.consentGiven),
    };
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return { draft: getInitialDraftState(), storageMode: 'localStorage', persisted: false };
    }
    const parsed = JSON.parse(raw);
    const normalized = normalizeDraft(parsed);
    if (!normalized.consentGiven) {
      storage.removeItem(STORAGE_KEY);
      return { draft: getInitialDraftState(), storageMode: 'localStorage', persisted: false };
    }
    return { draft: normalized, storageMode: 'localStorage', persisted: true };
  } catch {
    return { draft: getInitialDraftState(), storageMode: 'memory', persisted: false };
  }
}

export function saveDraftState(nextDraft) {
  const normalized = normalizeDraft(nextDraft);
  if (!normalized.consentGiven) {
    return {
      ok: false,
      saved: false,
      reason: 'Consent required before saving any draft to browser storage.',
      storageMode: getSafeStorage() ? 'localStorage' : 'memory',
      draft: getInitialDraftState(),
    };
  }
  const storage = getSafeStorage();
  if (!storage) {
    memoryDraft = normalized;
    return {
      ok: true,
      saved: true,
      storageMode: 'memory',
      draft: normalized,
    };
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    memoryDraft = null;
    return {
      ok: true,
      saved: true,
      storageMode: 'localStorage',
      draft: normalized,
    };
  } catch {
    memoryDraft = normalized;
    return {
      ok: true,
      saved: true,
      storageMode: 'memory',
      draft: normalized,
    };
  }
}

export function withdrawConsentAndClearStorage() {
  memoryDraft = null;
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage deletion failure in restricted environments
    }
  }
  return {
    ok: true,
    storageMode: storage ? 'localStorage' : 'memory',
    draft: getInitialDraftState(),
  };
}
