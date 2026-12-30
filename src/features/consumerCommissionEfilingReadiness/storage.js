/**
 * @file storage.js
 * @description Offline-first localStorage persistence with automatic pre-save
 * redaction, corrupt-JSON recovery, and safe in-memory fallback when browser
 * storage is blocked or unavailable (#6900).
 */

import { redactConsumerNote, sanitizeProgressEntryForStorage } from './privacy.js';
import {
  DISPUTE_TYPES,
  FILING_MODES,
  MAX_LOCAL_RECORDS,
  SCHEMA_VERSION,
} from './schema.js';

const ALLOWED_PLANNED_FORUMS = ['unsure', 'district', 'state', 'national'];

function sanitizeChoice(value, allowlist, fallback) {
  return typeof value === 'string' && allowlist.includes(value) ? value : fallback;
}

export const STORAGE_KEY = 'chs_consumer_efiling_readiness_v1';

let memoryFallback = null;

function getSafeLocalStorage() {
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

export function isPersistentStorageAvailable() {
  return Boolean(getSafeLocalStorage());
}

export function getDefaultWorkspaceState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    stateId: 'maharashtra',
    disputeType: 'goods_defect',
    filingMode: 'efiling_ejagriti',
    considerationRupees: '150000',
    amountUnsure: false,
    compensationMixedIn: false,
    plannedForum: 'unsure',
    complainantLivesHere: true,
    causeAroseHere: false,
    opBusinessHere: false,
    multipleOppositeParties: false,
    onlySomeOpInDistrict: false,
    causeDate: '',
    secondaryCauseDate: '',
    plannedFilingDate: '',
    urgentSafetyOrLoss: false,
    useCustomRule: false,
    customRuleTitle: '',
    customRuleDate: '',
    customDistrictUpToRupees: '',
    customStateUpToRupees: '',
    checkedChecklistIds: [],
    progressEntries: [],
    privateDraftNote: '',
  };
}

export function loadWorkspaceState() {
  const defaults = getDefaultWorkspaceState();
  const storage = getSafeLocalStorage();
  try {
    const raw = storage ? storage.getItem(STORAGE_KEY) : memoryFallback;
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaults;

    const checkedIds = Array.isArray(parsed.checkedChecklistIds)
      ? parsed.checkedChecklistIds.filter((id) => typeof id === 'string').slice(0, 50)
      : [];

    const progressEntries = Array.isArray(parsed.progressEntries)
      ? parsed.progressEntries
          .filter((entry) => entry && typeof entry === 'object')
          .slice(0, MAX_LOCAL_RECORDS)
          .map(sanitizeProgressEntryForStorage)
      : [];

    return {
      ...defaults,
      stateId: typeof parsed.stateId === 'string' ? parsed.stateId.slice(0, 40) : defaults.stateId,
      disputeType: sanitizeChoice(parsed.disputeType, DISPUTE_TYPES, defaults.disputeType),
      filingMode: sanitizeChoice(parsed.filingMode, FILING_MODES, defaults.filingMode),
      considerationRupees:
        typeof parsed.considerationRupees === 'string'
          ? parsed.considerationRupees.slice(0, 20)
          : defaults.considerationRupees,
      amountUnsure: Boolean(parsed.amountUnsure),
      compensationMixedIn: Boolean(parsed.compensationMixedIn),
      plannedForum: sanitizeChoice(
        parsed.plannedForum,
        ALLOWED_PLANNED_FORUMS,
        defaults.plannedForum
      ),
      complainantLivesHere:
        typeof parsed.complainantLivesHere === 'boolean'
          ? parsed.complainantLivesHere
          : defaults.complainantLivesHere,
      causeAroseHere: Boolean(parsed.causeAroseHere),
      opBusinessHere: Boolean(parsed.opBusinessHere),
      multipleOppositeParties: Boolean(parsed.multipleOppositeParties),
      onlySomeOpInDistrict: Boolean(parsed.onlySomeOpInDistrict),
      causeDate: typeof parsed.causeDate === 'string' ? parsed.causeDate.slice(0, 10) : '',
      secondaryCauseDate:
        typeof parsed.secondaryCauseDate === 'string' ? parsed.secondaryCauseDate.slice(0, 10) : '',
      plannedFilingDate:
        typeof parsed.plannedFilingDate === 'string' ? parsed.plannedFilingDate.slice(0, 10) : '',
      urgentSafetyOrLoss: Boolean(parsed.urgentSafetyOrLoss),
      useCustomRule: Boolean(parsed.useCustomRule),
      customRuleTitle:
        typeof parsed.customRuleTitle === 'string'
          ? redactConsumerNote(parsed.customRuleTitle, { max: 120, multiline: false })
          : '',
      customRuleDate: typeof parsed.customRuleDate === 'string' ? parsed.customRuleDate.slice(0, 10) : '',
      customDistrictUpToRupees:
        typeof parsed.customDistrictUpToRupees === 'string'
          ? parsed.customDistrictUpToRupees.slice(0, 20)
          : '',
      customStateUpToRupees:
        typeof parsed.customStateUpToRupees === 'string'
          ? parsed.customStateUpToRupees.slice(0, 20)
          : '',
      checkedChecklistIds: checkedIds,
      progressEntries,
      privateDraftNote:
        typeof parsed.privateDraftNote === 'string'
          ? sanitizeProgressEntryForStorage({ notes: parsed.privateDraftNote }).notes
          : '',
    };
  } catch {
    return defaults;
  }
}

export function saveWorkspaceState(state) {
  const defaults = getDefaultWorkspaceState();
  const safePayload = {
    schemaVersion: SCHEMA_VERSION,
    stateId: typeof state?.stateId === 'string' ? state.stateId.slice(0, 40) : defaults.stateId,
    disputeType: sanitizeChoice(state?.disputeType, DISPUTE_TYPES, defaults.disputeType),
    filingMode: sanitizeChoice(state?.filingMode, FILING_MODES, defaults.filingMode),
    considerationRupees:
      typeof state?.considerationRupees === 'string' ? state.considerationRupees.slice(0, 20) : '',
    amountUnsure: Boolean(state?.amountUnsure),
    compensationMixedIn: Boolean(state?.compensationMixedIn),
    plannedForum: sanitizeChoice(state?.plannedForum, ALLOWED_PLANNED_FORUMS, 'unsure'),
    complainantLivesHere: Boolean(state?.complainantLivesHere),
    causeAroseHere: Boolean(state?.causeAroseHere),
    opBusinessHere: Boolean(state?.opBusinessHere),
    multipleOppositeParties: Boolean(state?.multipleOppositeParties),
    onlySomeOpInDistrict: Boolean(state?.onlySomeOpInDistrict),
    causeDate: typeof state?.causeDate === 'string' ? state.causeDate.slice(0, 10) : '',
    secondaryCauseDate:
      typeof state?.secondaryCauseDate === 'string' ? state.secondaryCauseDate.slice(0, 10) : '',
    plannedFilingDate:
      typeof state?.plannedFilingDate === 'string' ? state.plannedFilingDate.slice(0, 10) : '',
    urgentSafetyOrLoss: Boolean(state?.urgentSafetyOrLoss),
    useCustomRule: Boolean(state?.useCustomRule),
    customRuleTitle:
      typeof state?.customRuleTitle === 'string'
        ? redactConsumerNote(state.customRuleTitle, { max: 120, multiline: false })
        : '',
    customRuleDate: typeof state?.customRuleDate === 'string' ? state.customRuleDate.slice(0, 10) : '',
    customDistrictUpToRupees:
      typeof state?.customDistrictUpToRupees === 'string'
        ? state.customDistrictUpToRupees.slice(0, 20)
        : '',
    customStateUpToRupees:
      typeof state?.customStateUpToRupees === 'string'
        ? state.customStateUpToRupees.slice(0, 20)
        : '',
    checkedChecklistIds: Array.isArray(state?.checkedChecklistIds)
      ? state.checkedChecklistIds.filter((id) => typeof id === 'string').slice(0, 50)
      : [],
    progressEntries: Array.isArray(state?.progressEntries)
      ? state.progressEntries
          .filter((entry) => entry && typeof entry === 'object')
          .slice(0, MAX_LOCAL_RECORDS)
          .map(sanitizeProgressEntryForStorage)
      : [],
    privateDraftNote:
      typeof state?.privateDraftNote === 'string'
        ? sanitizeProgressEntryForStorage({ notes: state.privateDraftNote }).notes
        : '',
  };

  const serialized = JSON.stringify(safePayload);
  const storage = getSafeLocalStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, serialized);
      return { persisted: true, backend: 'localStorage' };
    } catch {
      memoryFallback = serialized;
      return { persisted: false, backend: 'memory' };
    }
  }
  memoryFallback = serialized;
  return { persisted: false, backend: 'memory' };
}

export function clearWorkspaceState() {
  memoryFallback = null;
  const storage = getSafeLocalStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage cleanup errors in locked-down browser contexts.
    }
  }
}
