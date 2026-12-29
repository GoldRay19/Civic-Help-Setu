/**
 * @file storage.js
 * @description Consent-gated, versioned browser localStorage persistence with
 * pre-save redaction, schema validation, corrupt-payload recovery, and
 * SSR/memory fallback (#7507). Writes ZERO data prior to explicit opt-in.
 */

import { redactCalculatorDraft } from './privacy.js';
import { REFERENCE_DATE, SCHEMA_VERSION, isValidIsoDate } from './schema.js';

export const STORAGE_KEY = 'chs.rti_response_delay_timeline_calculator.v1';
const memoryFallback = new Map();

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

function normalizeDateField(value) {
  const text = typeof value === 'string' ? value.trim() : '';
  return isValidIsoDate(text) ? text : '';
}

export function saveCalculatorState(rawState, { consentGiven = false } = {}) {
  if (!consentGiven) {
    return {
      saved: false,
      reason: 'consent_required',
      storageMode: 'none',
      redactedFields: [],
      strippedUploadKeys: [],
    };
  }

  const { draft, redactedFields, strippedUploadKeys } = redactCalculatorDraft({
    ...(rawState || {}),
    jurisdictionId: typeof rawState?.jurisdictionId === 'string' ? rawState.jurisdictionId : 'central_dopt',
    clockType: typeof rawState?.clockType === 'string' ? rawState.clockType : 'standard_30',
    receiptDate: normalizeDateField(rawState?.receiptDate),
    evaluationDate: normalizeDateField(rawState?.evaluationDate) || REFERENCE_DATE,
    transferNoticeDate: normalizeDateField(rawState?.transferNoticeDate),
    transferReceiptDate: normalizeDateField(rawState?.transferReceiptDate),
    feeIntimationDate: normalizeDateField(rawState?.feeIntimationDate),
    feePaymentDate: normalizeDateField(rawState?.feePaymentDate),
    pioResponseDate: normalizeDateField(rawState?.pioResponseDate),
    firstAppealFiledDate: normalizeDateField(rawState?.firstAppealFiledDate),
    firstAppealReceiptDate: normalizeDateField(rawState?.firstAppealReceiptDate),
    publicHolidayNote: Boolean(rawState?.publicHolidayNote),
    urgencySubstantiated: Boolean(rawState?.urgencySubstantiated),
    notes: typeof rawState?.notes === 'string' ? rawState.notes : '',
  });

  const payload = {
    schemaVersion: SCHEMA_VERSION,
    consentGiven: true,
    officialStatus: 'local_draft_not_submitted',
    savedAt: REFERENCE_DATE,
    data: draft,
  };

  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(payload));
      return {
        saved: true,
        storageMode: 'localStorage',
        redactedFields,
        strippedUploadKeys,
        payload,
      };
    } catch {
      memoryFallback.set(STORAGE_KEY, payload);
      return {
        saved: true,
        storageMode: 'memory',
        redactedFields,
        strippedUploadKeys,
        payload,
      };
    }
  }

  memoryFallback.set(STORAGE_KEY, payload);
  return {
    saved: true,
    storageMode: 'memory',
    redactedFields,
    strippedUploadKeys,
    payload,
  };
}

export function loadCalculatorState() {
  const storage = getStorage();
  if (storage) {
    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (
          parsed &&
          parsed.consentGiven === true &&
          parsed.schemaVersion === SCHEMA_VERSION &&
          parsed.data &&
          typeof parsed.data === 'object'
        ) {
          return {
            ...parsed,
            data: redactCalculatorDraft(parsed.data).draft,
          };
        }
        return null;
      }
    } catch {
      return null;
    }
  }
  return memoryFallback.get(STORAGE_KEY) || null;
}

export function clearCalculatorState() {
  memoryFallback.delete(STORAGE_KEY);
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors in restricted browsers.
    }
  }
}
