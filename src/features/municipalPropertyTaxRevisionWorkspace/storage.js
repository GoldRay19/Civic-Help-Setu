import { redactSensitiveText, sanitizePlainText } from './privacy.js';
import { SCHEMA_VERSION } from './schema.js';

export const STORAGE_KEY = 'chs_property_tax_revision_workspace_v1';

export function createEmptyWorkflowDraft() {
  return {
    stateCode: 'ALL',
    districtCode: 'ALL',
    authorityId: '',
    journeyId: 'notice-revision',
    selectedRecordId: '',
    noticeUnavailable: false,
    boundaryAcknowledged: false,
    noticeCategory: 'general_revision',
    noticeIssueDate: '',
    assessmentPeriod: '2026-27',
    revisionTrigger: 'area_or_usage_mismatch',
    checkedEvidenceIds: [],
    objectionGrounds: '',
    requestedCorrection: '',
    representativeMode: false,
    activeStep: 0,
    lastCompletedStep: -1,
    lastSavedAt: null,
    draftRevision: 0,
  };
}

export function createDefaultPersistedState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    language: 'en',
    saveLocallyOptIn: false,
    savedAt: null,
    draft: createEmptyWorkflowDraft(),
    reviewSubmissions: null,
  };
}

export function sanitizeDraftForLocalStorage(draft) {
  const base = createEmptyWorkflowDraft();
  if (!draft || typeof draft !== 'object') return base;
  return {
    stateCode: sanitizePlainText(String(draft.stateCode || 'ALL'), { max: 16, multiline: false }),
    districtCode: sanitizePlainText(String(draft.districtCode || 'ALL'), { max: 32, multiline: false }),
    authorityId: sanitizePlainText(String(draft.authorityId || ''), { max: 60, multiline: false }),
    journeyId: sanitizePlainText(String(draft.journeyId || 'notice-revision'), { max: 60, multiline: false }),
    selectedRecordId: sanitizePlainText(String(draft.selectedRecordId || ''), { max: 80, multiline: false }),
    noticeUnavailable: Boolean(draft.noticeUnavailable),
    boundaryAcknowledged: Boolean(draft.boundaryAcknowledged),
    noticeCategory: sanitizePlainText(String(draft.noticeCategory || 'general_revision'), { max: 60, multiline: false }),
    noticeIssueDate: /^\d{4}-\d{2}-\d{2}$/.test(String(draft.noticeIssueDate || '')) ? String(draft.noticeIssueDate) : '',
    assessmentPeriod: sanitizePlainText(String(draft.assessmentPeriod || '2026-27'), { max: 20, multiline: false }),
    revisionTrigger: sanitizePlainText(String(draft.revisionTrigger || 'area_or_usage_mismatch'), { max: 60, multiline: false }),
    checkedEvidenceIds: Array.isArray(draft.checkedEvidenceIds)
      ? Array.from(new Set(draft.checkedEvidenceIds.map((id) => sanitizePlainText(String(id), { max: 60, multiline: false })).filter(Boolean))).slice(0, 30)
      : [],
    objectionGrounds: redactSensitiveText(draft.objectionGrounds || '', { max: 1800, multiline: true }),
    requestedCorrection: redactSensitiveText(draft.requestedCorrection || '', { max: 800, multiline: true }),
    representativeMode: Boolean(draft.representativeMode),
    activeStep: Number.isInteger(draft.activeStep) ? Math.min(4, Math.max(0, draft.activeStep)) : 0,
    lastCompletedStep: Number.isInteger(draft.lastCompletedStep) ? Math.min(4, Math.max(-1, draft.lastCompletedStep)) : -1,
    lastSavedAt: typeof draft.lastSavedAt === 'string' ? sanitizePlainText(draft.lastSavedAt, { max: 40, multiline: false }) : null,
    draftRevision: Number.isInteger(draft.draftRevision) && draft.draftRevision >= 0 ? draft.draftRevision : 0,
  };
}

function getSafeStorage(storageOverride) {
  if (storageOverride) return storageOverride;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadWorkspaceState(storageOverride = null) {
  const storage = getSafeStorage(storageOverride);
  if (!storage) {
    return { state: createDefaultPersistedState(), recoveredFromError: false, hasRecoverableDraft: false };
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return { state: createDefaultPersistedState(), recoveredFromError: false, hasRecoverableDraft: false };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
      storage.removeItem(STORAGE_KEY);
      return {
        state: createDefaultPersistedState(),
        recoveredFromError: true,
        errorReason: 'Saved local draft used an incompatible version and was safely reset.',
        hasRecoverableDraft: false,
      };
    }
    const draft = sanitizeDraftForLocalStorage(parsed.draft);
    const hasRecoverableDraft = Boolean(
      parsed.saveLocallyOptIn
      && (draft.authorityId || draft.objectionGrounds || draft.checkedEvidenceIds.length > 0 || draft.activeStep > 0),
    );
    return {
      state: {
        schemaVersion: SCHEMA_VERSION,
        language: parsed.language === 'hi' ? 'hi' : 'en',
        saveLocallyOptIn: Boolean(parsed.saveLocallyOptIn),
        savedAt: typeof parsed.savedAt === 'string' ? sanitizePlainText(parsed.savedAt, { max: 40, multiline: false }) : null,
        draft,
        reviewSubmissions: null,
      },
      recoveredFromError: false,
      hasRecoverableDraft,
    };
  } catch {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage cleanup failures.
    }
    return {
      state: createDefaultPersistedState(),
      recoveredFromError: true,
      errorReason: 'Saved local draft could not be parsed and was safely reset.',
      hasRecoverableDraft: false,
    };
  }
}

export function saveWorkspaceState(persisted, storageOverride = null) {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return { saved: false, reason: 'no_storage' };
  try {
    if (!persisted?.saveLocallyOptIn) {
      storage.removeItem(STORAGE_KEY);
      return { saved: false, reason: 'opt_in_disabled' };
    }
    const payload = {
      schemaVersion: SCHEMA_VERSION,
      language: persisted.language === 'hi' ? 'hi' : 'en',
      saveLocallyOptIn: true,
      savedAt: persisted.savedAt || new Date().toISOString(),
      draft: sanitizeDraftForLocalStorage(persisted.draft),
    };
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { saved: true, savedAt: payload.savedAt };
  } catch {
    return { saved: false, reason: 'storage_write_failed' };
  }
}

export function clearWorkspaceStorage(storageOverride = null) {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return false;
  try {
    storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
