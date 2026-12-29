import { redactDraftObject } from './privacy.js';
import {
  ALLOWED_DISPUTE_TYPES,
  isValidIsoDate,
  parsePositiveAmount,
} from './schema.js';

export const STORAGE_KEY = 'chs_consumer_commission_efiling_guide_v1';

const EMPTY_DRAFT = Object.freeze({
  consentGiven: false,
  stateId: 'IN',
  disputeType: 'defective_goods',
  territorialBasisId: 'complainant_residence',
  considerationPaid: '',
  compensationClaimed: '',
  requiresTesting: false,
  causeOfActionDate: '',
  admissionDate: '',
  noticeReceivedDate: '',
  orderDate: '',
  checkedIds: [],
  personalNote: '',
});

let memoryDraft = null;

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

function normalizeAmountField(raw) {
  const parsed = parsePositiveAmount(raw);
  if (!parsed.ok || parsed.empty) return '';
  return String(parsed.value);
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
    disputeType: ALLOWED_DISPUTE_TYPES.includes(safe.disputeType) ? safe.disputeType : 'defective_goods',
    territorialBasisId:
      typeof safe.territorialBasisId === 'string' ? safe.territorialBasisId : 'complainant_residence',
    considerationPaid: normalizeAmountField(safe.considerationPaid),
    compensationClaimed: normalizeAmountField(safe.compensationClaimed),
    requiresTesting: Boolean(safe.requiresTesting),
    causeOfActionDate: isValidIsoDate(safe.causeOfActionDate) ? safe.causeOfActionDate : '',
    admissionDate: isValidIsoDate(safe.admissionDate) ? safe.admissionDate : '',
    noticeReceivedDate: isValidIsoDate(safe.noticeReceivedDate) ? safe.noticeReceivedDate : '',
    orderDate: isValidIsoDate(safe.orderDate) ? safe.orderDate : '',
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
      // Ignore deletion errors in restricted environments
    }
  }
  return {
    ok: true,
    storageMode: storage ? 'localStorage' : 'memory',
    draft: getInitialDraftState(),
  };
}
