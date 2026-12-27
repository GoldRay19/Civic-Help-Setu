import { redactSensitiveText } from './privacy.js';

export const STORAGE_KEY = 'civicbridge_renewable_land_lease_explorer_v1';

export const DEFAULT_LOCAL_STATE = Object.freeze({
  checkedQuestions: {},
  consultationNotes: {},
  reviewTriage: {},
  compareIds: [],
  capacityUnit: 'MW',
  areaUnit: 'ha',
  lowBandwidth: false,
});

function canUseStorage() {
  try {
    return typeof window !== 'undefined' && Boolean(window.localStorage);
  } catch {
    return false;
  }
}

export function sanitizeLocalState(raw) {
  if (!raw || typeof raw !== 'object') {
    return {
      ...DEFAULT_LOCAL_STATE,
      checkedQuestions: {},
      consultationNotes: {},
      reviewTriage: {},
      compareIds: [],
    };
  }

  const checkedQuestions = {};
  if (raw.checkedQuestions && typeof raw.checkedQuestions === 'object') {
    for (const [k, v] of Object.entries(raw.checkedQuestions)) {
      if (Array.isArray(v)) {
        checkedQuestions[String(k)] = [...new Set(v.map(String))];
      }
    }
  }

  const consultationNotes = {};
  if (raw.consultationNotes && typeof raw.consultationNotes === 'object') {
    for (const [k, v] of Object.entries(raw.consultationNotes)) {
      const scrubbed = redactSensitiveText(String(v || ''), { max: 1000 });
      if (scrubbed) consultationNotes[String(k)] = scrubbed;
    }
  }

  const reviewTriage = {};
  if (raw.reviewTriage && typeof raw.reviewTriage === 'object') {
    for (const [k, v] of Object.entries(raw.reviewTriage)) {
      if (v && typeof v === 'object') {
        reviewTriage[String(k)] = {
          status: ['open', 'flagged_for_hearing', 'verified_externally'].includes(v.status)
            ? v.status
            : 'open',
          note: redactSensitiveText(String(v.note || ''), { max: 600 }),
          updatedAt: typeof v.updatedAt === 'string' ? v.updatedAt : '',
        };
      }
    }
  }

  const compareIds = Array.isArray(raw.compareIds)
    ? [...new Set(raw.compareIds.map(String))].slice(0, 4)
    : [];

  return {
    checkedQuestions,
    consultationNotes,
    reviewTriage,
    compareIds,
    capacityUnit: raw.capacityUnit === 'kW' ? 'kW' : 'MW',
    areaUnit: ['ha', 'acres', 'km2'].includes(raw.areaUnit) ? raw.areaUnit : 'ha',
    lowBandwidth: Boolean(raw.lowBandwidth),
  };
}

export function loadLocalState() {
  if (!canUseStorage()) return sanitizeLocalState(null);
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return sanitizeLocalState(null);
    return sanitizeLocalState(JSON.parse(raw));
  } catch {
    return sanitizeLocalState(null);
  }
}

export function saveLocalState(state) {
  const safe = sanitizeLocalState(state);
  if (!canUseStorage()) return safe;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(safe));
  } catch {
    // Ignore storage quota or private-mode restrictions gracefully.
  }
  return safe;
}

export function clearLocalState() {
  if (!canUseStorage()) return sanitizeLocalState(null);
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors gracefully.
  }
  return sanitizeLocalState(null);
}
