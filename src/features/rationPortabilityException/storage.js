/**
 * Consent-gated local draft storage for the Migrant Worker Ration Portability
 * Exception Resolution Guide (#6101).
 *
 * - Registered in STORAGE_INVENTORY_ALLOWLIST under `chs_ration_portability_exception_v1`
 *   with `consentRequired: true`.
 * - Enforces sensitive-data leak checks via `inspectStorageWrite` and `detectSensitiveData`.
 * - Gracefully recovers from corrupt or outdated JSON drafts.
 */

import { inspectStorageWrite } from '../../services/sensitiveStorageGuardService.js';
import { GUIDE_SCHEMA_VERSION } from './catalog.js';
import { detectSensitiveData, redactSensitiveText } from './privacy.js';

export const RATION_EXCEPTION_STORAGE_KEY = 'chs_ration_portability_exception_v1';

const EMPTY_DRAFT = Object.freeze({
  schemaVersion: GUIDE_SCHEMA_VERSION,
  consentGranted: false,
  selectedCategoryId: 'biometric_ekyc_mismatch',
  homeState: '',
  destinationState: '',
  evidenceNotes: {},
  checkedEvidence: {},
  timeline: [],
  savedAt: null,
});

function defaultStorage() {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function sanitizeDraft(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...EMPTY_DRAFT };
  }
  const cleanNotes = {};
  if (raw.evidenceNotes && typeof raw.evidenceNotes === 'object' && !Array.isArray(raw.evidenceNotes)) {
    for (const [k, v] of Object.entries(raw.evidenceNotes)) {
      if (typeof v === 'string') {
        cleanNotes[k] = redactSensitiveText(v, { max: 240, multiline: false }).text;
      }
    }
  }
  const cleanChecked = {};
  if (raw.checkedEvidence && typeof raw.checkedEvidence === 'object' && !Array.isArray(raw.checkedEvidence)) {
    for (const [k, v] of Object.entries(raw.checkedEvidence)) {
      cleanChecked[k] = Boolean(v);
    }
  }
  const cleanTimeline = Array.isArray(raw.timeline)
    ? raw.timeline
        .filter((item) => item && typeof item === 'object' && typeof item.text === 'string')
        .slice(0, 50)
        .map((item, idx) => ({
          id: typeof item.id === 'string' ? item.id.slice(0, 64) : `user-restored-${idx}`,
          date: typeof item.date === 'string' ? item.date.slice(0, 10) : '',
          text: redactSensitiveText(item.text, { max: 240, multiline: false }).text,
          origin: 'user_entered',
          label: 'User-entered note (NOT officially confirmed status)',
          redacted: Boolean(item.redacted),
        }))
    : [];

  return {
    schemaVersion: GUIDE_SCHEMA_VERSION,
    consentGranted: Boolean(raw.consentGranted),
    selectedCategoryId:
      typeof raw.selectedCategoryId === 'string' && raw.selectedCategoryId.trim()
        ? raw.selectedCategoryId.trim()
        : EMPTY_DRAFT.selectedCategoryId,
    homeState: redactSensitiveText(raw.homeState || '', { max: 80, multiline: false }).text,
    destinationState: redactSensitiveText(raw.destinationState || '', { max: 80, multiline: false }).text,
    evidenceNotes: cleanNotes,
    checkedEvidence: cleanChecked,
    timeline: cleanTimeline,
    savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : null,
  };
}

export function loadDraft(storage = defaultStorage()) {
  if (!storage) return { ok: false, recovered: false, draft: null };
  try {
    const raw = storage.getItem(RATION_EXCEPTION_STORAGE_KEY);
    if (!raw) return { ok: true, recovered: false, draft: null };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.consentGranted) {
      return { ok: true, recovered: false, draft: null };
    }
    const sanitized = sanitizeDraft(parsed);
    return {
      ok: true,
      recovered: true,
      draft: sanitized,
    };
  } catch {
    return {
      ok: false,
      recovered: false,
      corrupt: true,
      draft: null,
      error: 'Saved local draft was unreadable and was skipped. You can clear it below.',
    };
  }
}

export function saveDraft(draft, storage = defaultStorage()) {
  if (!storage) {
    return { ok: false, error: 'Browser storage is unavailable in this session.' };
  }
  if (!draft?.consentGranted) {
    return { ok: false, error: 'Enable local draft consent before saving to this browser.' };
  }
  const pii = detectSensitiveData({
    homeState: draft.homeState,
    destinationState: draft.destinationState,
    evidenceNotes: draft.evidenceNotes,
    timeline: (draft.timeline || []).map((t) => t.text),
  });
  if (!pii.safe) {
    return {
      ok: false,
      blockedCodes: pii.codes,
      error: `Draft not saved: remove or redact sensitive values (${pii.labels.join(', ')}).`,
    };
  }

  const sanitized = sanitizeDraft({
    ...draft,
    savedAt: new Date().toISOString(),
  });
  const serialized = JSON.stringify(sanitized);
  const guardCheck = inspectStorageWrite(RATION_EXCEPTION_STORAGE_KEY, serialized, 'localStorage');
  if (!guardCheck.allowed) {
    return {
      ok: false,
      error: `Draft blocked by privacy leak guard: ${guardCheck.reason}`,
    };
  }

  try {
    storage.setItem(RATION_EXCEPTION_STORAGE_KEY, serialized);
    return { ok: true, draft: sanitized };
  } catch {
    return { ok: false, error: 'Could not write draft to local storage.' };
  }
}

export function clearDraft(storage = defaultStorage()) {
  if (!storage) return { ok: false };
  try {
    storage.removeItem(RATION_EXCEPTION_STORAGE_KEY);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}
