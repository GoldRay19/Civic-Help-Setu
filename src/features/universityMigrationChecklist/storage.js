/**
 * Safe, privacy-preserving draft persistence and recovery for the University
 * Migration Certificate Inter-State Recognition Checklist (#6097).
 *
 * All persisted values are explicitly marked as citizen-entered drafts and
 * automatically redacted before writing to localStorage.
 */

import { CHECKLIST_SCHEMA_VERSION, RECORD_LAYERS, redactSensitiveText } from './schemas.js';

export const DRAFT_STORAGE_KEY = 'chs_university_migration_checklist_draft_v1';

export function createEmptyDraft() {
  return {
    schemaVersion: CHECKLIST_SCHEMA_VERSION,
    layer: RECORD_LAYERS.CITIZEN,
    transitionType: 'inter_state_university',
    fromState: '',
    toState: '',
    checkedEvidenceIds: [],
    citizenNotes: '',
    evidenceChronology: [],
    updatedAt: null,
  };
}

function getSafeStorage(storageOverride) {
  if (storageOverride) return storageOverride;
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function sanitizeDraft(rawDraft) {
  const base = createEmptyDraft();
  if (!rawDraft || typeof rawDraft !== 'object') return base;

  const redactedNotes = redactSensitiveText(String(rawDraft.citizenNotes ?? '').slice(0, 1000));
  const chronology = Array.isArray(rawDraft.evidenceChronology)
    ? rawDraft.evidenceChronology
        .filter((item) => item && typeof item === 'object' && item.summary)
        .slice(0, 50)
        .map((item) => {
          const cleanSummary = redactSensitiveText(String(item.summary).slice(0, 400));
          return {
            id: String(item.id || `ev-${Date.now()}`),
            date: String(item.date || '').slice(0, 10),
            summary: cleanSummary.text,
            wasRedacted: Boolean(item.wasRedacted || cleanSummary.redacted),
            layer: RECORD_LAYERS.CITIZEN,
            isOfficialStatus: false,
          };
        })
    : [];

  return {
    schemaVersion: CHECKLIST_SCHEMA_VERSION,
    layer: RECORD_LAYERS.CITIZEN,
    transitionType: typeof rawDraft.transitionType === 'string' ? rawDraft.transitionType : base.transitionType,
    fromState: redactSensitiveText(String(rawDraft.fromState ?? '').slice(0, 80)).text,
    toState: redactSensitiveText(String(rawDraft.toState ?? '').slice(0, 80)).text,
    checkedEvidenceIds: Array.isArray(rawDraft.checkedEvidenceIds)
      ? Array.from(new Set(rawDraft.checkedEvidenceIds.map(String)))
      : [],
    citizenNotes: redactedNotes.text,
    evidenceChronology: chronology,
    updatedAt: typeof rawDraft.updatedAt === 'string' ? rawDraft.updatedAt : null,
  };
}

export function loadDraft(storageOverride) {
  const storage = getSafeStorage(storageOverride);
  if (!storage) {
    return { draft: createEmptyDraft(), recovered: false, warning: '' };
  }

  try {
    const raw = storage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) {
      return { draft: createEmptyDraft(), recovered: false, warning: '' };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return {
        draft: createEmptyDraft(),
        recovered: false,
        warning: 'Saved draft format could not be read and was reset.',
      };
    }
    const draft = sanitizeDraft(parsed);
    const hasContent =
      Boolean(draft.fromState) ||
      Boolean(draft.toState) ||
      Boolean(draft.citizenNotes) ||
      draft.checkedEvidenceIds.length > 0 ||
      draft.evidenceChronology.length > 0;
    return {
      draft,
      recovered: hasContent,
      warning: '',
    };
  } catch {
    return {
      draft: createEmptyDraft(),
      recovered: false,
      warning: 'Saved draft was corrupted or browser storage is restricted. Starting with a fresh draft.',
    };
  }
}

export function saveDraft(draft, storageOverride, now = new Date()) {
  const storage = getSafeStorage(storageOverride);
  const sanitized = sanitizeDraft({
    ...draft,
    updatedAt: now instanceof Date ? now.toISOString() : String(now),
  });

  if (!storage) {
    return { saved: false, draft: sanitized, warning: 'Browser storage unavailable; draft kept for this session only.' };
  }

  try {
    storage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(sanitized));
    return { saved: true, draft: sanitized, warning: '' };
  } catch {
    return { saved: false, draft: sanitized, warning: 'Could not persist draft (storage quota or privacy mode).' };
  }
}

export function clearDraft(storageOverride) {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return { cleared: true };
  try {
    storage.removeItem(DRAFT_STORAGE_KEY);
    return { cleared: true };
  } catch {
    return { cleared: false };
  }
}
