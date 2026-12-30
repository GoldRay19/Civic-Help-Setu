/**
 * Offline-first local draft storage with safe in-memory fallback and mandatory
 * pre-save redaction (#8047). Nothing saved here leaves the browser.
 * Never persists payment credentials (OTP, PIN, CVV, card, bank account, password).
 */

import {
  detectCredentialRisk,
  maskPaymentReference,
  redactCitizenText,
  safeOfficialUrl,
} from './privacy.js';
import { sanitizePlainText } from '../../utils/safeContent.js';

export const STORAGE_KEY = 'chs_emergency_donation_verify_v1';

let memoryFallback = null;

function canUseLocalStorage() {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function sanitizeDraftForStorage(draft = {}) {
  const safeNotes = redactCitizenText(draft.notes || '', { max: 800, multiline: true });
  const rawInst = sanitizePlainText(draft.institution || '', { max: 200, multiline: false });
  const safeInst = detectCredentialRisk(rawInst).hasCredentialRisk
    ? '[REDACTED_CREDENTIAL_DO_NOT_ENTER]'
    : redactCitizenText(rawInst, { max: 200, multiline: false });

  return {
    institution: safeInst,
    receivedUrl: safeOfficialUrl(draft.receivedUrl || ''),
    notificationDate: sanitizePlainText(draft.notificationDate || '', { max: 20, multiline: false }),
    paymentDetailLabel: maskPaymentReference(draft.paymentDetailLabel || ''),
    arrivedViaForward: Boolean(draft.arrivedViaForward),
    notes: safeNotes,
    savedAt: new Date().toISOString(),
  };
}

export function loadLocalDraft() {
  try {
    if (canUseLocalStorage()) {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    }
  } catch {
    // Fall back safely to in-memory copy
  }
  return memoryFallback;
}

export function saveLocalDraft(draft) {
  const safe = sanitizeDraftForStorage(draft);
  memoryFallback = safe;
  try {
    if (canUseLocalStorage()) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(safe));
    }
  } catch {
    // Ignore storage quota / privacy mode failures
  }
  return safe;
}

export function clearLocalDraft() {
  memoryFallback = null;
  try {
    if (canUseLocalStorage()) {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ignore cleanup errors
  }
}
