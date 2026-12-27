/**
 * Safe browser-local persistence for proposed audit corrections, human-review acknowledgements,
 * and checklist selections.
 *
 * Source records in catalog.js are immutable; local state is strictly non-authoritative
 * and stored only in this browser.
 */

import { sanitizePlainText } from '../../utils/safeContent.js';

const STORAGE_KEY = 'civic_help_setu_geospatial_licence_guide_v1';
const MAX_LOCAL_AUDIT_ENTRIES = 50;

const EMPTY_STATE = {
  localAuditTrail: [],
  humanReviews: {},
  checklistStates: {},
};

function getSafeStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadGuideState() {
  const storage = getSafeStorage();
  if (!storage) return { ...EMPTY_STATE, humanReviews: {}, checklistStates: {}, localAuditTrail: [] };
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { ...EMPTY_STATE, humanReviews: {}, checklistStates: {}, localAuditTrail: [] };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { ...EMPTY_STATE, humanReviews: {}, checklistStates: {}, localAuditTrail: [] };
    }
    const localAuditTrail = Array.isArray(parsed.localAuditTrail)
      ? parsed.localAuditTrail.slice(0, MAX_LOCAL_AUDIT_ENTRIES).map((item) => ({
          ...item,
          reason: sanitizePlainText(item?.reason || '', { max: 600 }),
          actorRole: sanitizePlainText(item?.actorRole || 'Local Draft', { max: 120, multiline: false }),
          origin: 'local_draft',
        }))
      : [];
    const humanReviews =
      parsed.humanReviews && typeof parsed.humanReviews === 'object' ? parsed.humanReviews : {};
    const checklistStates =
      parsed.checklistStates && typeof parsed.checklistStates === 'object' ? parsed.checklistStates : {};
    return { localAuditTrail, humanReviews, checklistStates };
  } catch {
    return { ...EMPTY_STATE, humanReviews: {}, checklistStates: {}, localAuditTrail: [] };
  }
}

export function saveGuideState(state) {
  const storage = getSafeStorage();
  if (!storage) return false;
  try {
    const safePayload = {
      localAuditTrail: Array.isArray(state?.localAuditTrail)
        ? state.localAuditTrail.slice(0, MAX_LOCAL_AUDIT_ENTRIES)
        : [],
      humanReviews: state?.humanReviews && typeof state.humanReviews === 'object' ? state.humanReviews : {},
      checklistStates:
        state?.checklistStates && typeof state.checklistStates === 'object' ? state.checklistStates : {},
    };
    storage.setItem(STORAGE_KEY, JSON.stringify(safePayload));
    return true;
  } catch {
    return false;
  }
}

export function clearGuideState() {
  const storage = getSafeStorage();
  if (!storage) return false;
  try {
    storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
