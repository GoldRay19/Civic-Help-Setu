// Resilient on-device draft persistence & recovery for #6096.
// Automatically redacts sensitive text before saving and handles blocked or
// corrupted localStorage without crashing.
import { redactSensitiveText } from './schemas.js';

export const DRAFT_STORAGE_KEY = 'civic-exam-revaluation-planner-v1';

export function createEmptyDraft() {
  return {
    selectedRecordId: '',
    selectedProcess: 'scrutiny',
    checkedEvidenceIds: [],
    examSessionLabel: '',
    userEnteredDeadline: '',
    userEnteredFeeAmount: '',
    feePaymentState: 'not_paid',
    receiptRefNote: '',
    applicationAckNote: '',
    userNotes: '',
    userRecords: [],
    auditEvents: [],
    savedAt: null,
  };
}

function sanitizeDraft(raw) {
  const base = createEmptyDraft();
  if (!raw || typeof raw !== 'object') return base;

  return {
    selectedRecordId: typeof raw.selectedRecordId === 'string' ? raw.selectedRecordId : base.selectedRecordId,
    selectedProcess: typeof raw.selectedProcess === 'string' ? raw.selectedProcess : base.selectedProcess,
    checkedEvidenceIds: Array.isArray(raw.checkedEvidenceIds)
      ? raw.checkedEvidenceIds.filter((item) => typeof item === 'string')
      : [],
    examSessionLabel: redactSensitiveText(typeof raw.examSessionLabel === 'string' ? raw.examSessionLabel.slice(0, 120) : ''),
    userEnteredDeadline: typeof raw.userEnteredDeadline === 'string' ? raw.userEnteredDeadline.slice(0, 10) : '',
    userEnteredFeeAmount: redactSensitiveText(typeof raw.userEnteredFeeAmount === 'string' ? raw.userEnteredFeeAmount.slice(0, 40) : ''),
    feePaymentState: ['not_paid', 'paid_confirmed', 'debited_pending_reconciliation', 'exempt_or_na'].includes(raw.feePaymentState)
      ? raw.feePaymentState
      : 'not_paid',
    receiptRefNote: redactSensitiveText(typeof raw.receiptRefNote === 'string' ? raw.receiptRefNote.slice(0, 100) : ''),
    applicationAckNote: redactSensitiveText(typeof raw.applicationAckNote === 'string' ? raw.applicationAckNote.slice(0, 120) : ''),
    userNotes: redactSensitiveText(typeof raw.userNotes === 'string' ? raw.userNotes.slice(0, 1500) : ''),
    userRecords: Array.isArray(raw.userRecords) ? raw.userRecords.filter((item) => item && typeof item === 'object' && item.id) : [],
    auditEvents: Array.isArray(raw.auditEvents) ? raw.auditEvents.filter((item) => item && typeof item === 'object' && item.id) : [],
    savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : null,
  };
}

export function loadDraft(storage) {
  const target = storage !== undefined ? storage : (typeof window !== 'undefined' ? window.localStorage : null);
  if (!target) {
    return { draft: createEmptyDraft(), recovered: false, warning: null };
  }
  try {
    const raw = target.getItem(DRAFT_STORAGE_KEY);
    if (!raw) {
      return { draft: createEmptyDraft(), recovered: false, warning: null };
    }
    const parsed = JSON.parse(raw);
    const sanitized = sanitizeDraft(parsed);
    return {
      draft: sanitized,
      recovered: Boolean(sanitized.savedAt || sanitized.selectedRecordId || sanitized.checkedEvidenceIds.length),
      warning: null,
    };
  } catch {
    return {
      draft: createEmptyDraft(),
      recovered: false,
      warning: 'Saved draft could not be read and was reset for this session.',
    };
  }
}

export function saveDraft(draft, storage) {
  const target = storage !== undefined ? storage : (typeof window !== 'undefined' ? window.localStorage : null);
  const sanitized = {
    ...sanitizeDraft(draft),
    savedAt: new Date().toISOString(),
  };
  if (!target) {
    return { ok: false, draft: sanitized, message: 'Browser storage is unavailable; changes stay in this session only.' };
  }
  try {
    target.setItem(DRAFT_STORAGE_KEY, JSON.stringify(sanitized));
    return { ok: true, draft: sanitized, message: 'Draft saved locally on this device (redacted for safety).' };
  } catch {
    return { ok: false, draft: sanitized, message: 'Browser storage is blocked or full; changes remain in memory only.' };
  }
}

export function clearDraft(storage) {
  const target = storage !== undefined ? storage : (typeof window !== 'undefined' ? window.localStorage : null);
  if (!target) return { ok: false };
  try {
    target.removeItem(DRAFT_STORAGE_KEY);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}
