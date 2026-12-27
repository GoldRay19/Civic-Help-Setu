/**
 * @file storage.js
 * @description Safe localStorage persistence (with in-memory fallback for SSR and
 * privacy-restricted browsers) for non-PII user preparation state:
 * - Pre-application document checklist ticks
 * - Post-allotment obligation checklist ticks
 * - Selected estate IDs for side-by-side comparison
 * - Preferred area display unit
 *
 * Nothing is transmitted over the network and zero personal/applicant data is stored.
 */

const STORAGE_KEY = 'chs_industrial_estate_plot_portal_v1';
const memoryFallback = new Map();

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probeKey = `${STORAGE_KEY}__probe`;
      window.localStorage.setItem(probeKey, '1');
      window.localStorage.removeItem(probeKey);
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function createDefaultPortalState() {
  return {
    checkedDocsByEstate: {},
    checkedObligationsByEstate: {},
    compareIds: ['ind-mh-supa-parner', 'ind-gj-saykha-corrigendum', 'ind-ka-harohalli-revised'],
    areaUnit: 'sqm',
  };
}

export function loadPortalState() {
  const defaults = createDefaultPortalState();
  const store = getStorage();
  let raw;
  try {
    raw = store ? store.getItem(STORAGE_KEY) : memoryFallback.get(STORAGE_KEY) || null;
  } catch {
    raw = memoryFallback.get(STORAGE_KEY) || null;
  }

  if (!raw) return defaults;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaults;
    return {
      checkedDocsByEstate:
        parsed.checkedDocsByEstate && typeof parsed.checkedDocsByEstate === 'object'
          ? parsed.checkedDocsByEstate
          : defaults.checkedDocsByEstate,
      checkedObligationsByEstate:
        parsed.checkedObligationsByEstate && typeof parsed.checkedObligationsByEstate === 'object'
          ? parsed.checkedObligationsByEstate
          : defaults.checkedObligationsByEstate,
      compareIds: Array.isArray(parsed.compareIds)
        ? parsed.compareIds.filter((id) => typeof id === 'string').slice(0, 4)
        : defaults.compareIds,
      areaUnit: ['sqm', 'sqft', 'acre', 'hectare'].includes(parsed.areaUnit)
        ? parsed.areaUnit
        : defaults.areaUnit,
    };
  } catch {
    return defaults;
  }
}

export function savePortalState(state) {
  const serialized = JSON.stringify(state);
  const store = getStorage();
  if (store) {
    try {
      store.setItem(STORAGE_KEY, serialized);
      return;
    } catch {
      // Fall through to memory fallback if quota exceeded
    }
  }
  memoryFallback.set(STORAGE_KEY, serialized);
}

export function clearPortalState() {
  const store = getStorage();
  if (store) {
    try {
      store.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors
    }
  }
  memoryFallback.delete(STORAGE_KEY);
}
