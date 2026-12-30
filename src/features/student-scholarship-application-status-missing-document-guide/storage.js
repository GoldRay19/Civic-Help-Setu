/**
 * @file storage.js
 * @description Session-only browser persistence helper with graceful degradation when
 * sessionStorage is blocked, unavailable (SSR), or contains corrupted JSON.
 */

export const STORAGE_KEY = 'civic-help-setu:scholarship-status-guide:v1';

export function createEmptyDraft() {
  return {
    stateCode: 'CENTRAL',
    stageId: '',
    submissionDate: '',
    portalCutoffDate: '',
    maskedRef: '',
    notes: '',
    docStatuses: {},
    customSources: [],
  };
}

function getSessionStorage(storageOverride) {
  if (storageOverride !== undefined) return storageOverride;
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function normalizeDraft(raw) {
  const base = createEmptyDraft();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;

  const docStatuses = {};
  if (raw.docStatuses && typeof raw.docStatuses === 'object' && !Array.isArray(raw.docStatuses)) {
    for (const [key, value] of Object.entries(raw.docStatuses)) {
      if (typeof value === 'string') docStatuses[key] = value;
    }
  }

  const customSources = Array.isArray(raw.customSources)
    ? raw.customSources.filter((item) => item && typeof item === 'object' && typeof item.url === 'string')
    : [];

  return {
    stateCode: typeof raw.stateCode === 'string' && raw.stateCode ? raw.stateCode : base.stateCode,
    stageId: typeof raw.stageId === 'string' ? raw.stageId : '',
    submissionDate: typeof raw.submissionDate === 'string' ? raw.submissionDate : '',
    portalCutoffDate: typeof raw.portalCutoffDate === 'string' ? raw.portalCutoffDate : '',
    maskedRef: typeof raw.maskedRef === 'string' ? raw.maskedRef : '',
    notes: typeof raw.notes === 'string' ? raw.notes : '',
    docStatuses,
    customSources,
  };
}

export function loadSessionDraft(storageOverride) {
  const store = getSessionStorage(storageOverride);
  if (!store) {
    return { draft: createEmptyDraft(), storageAvailable: false, warning: '' };
  }
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return { draft: createEmptyDraft(), storageAvailable: true, warning: '' };
    const parsed = JSON.parse(raw);
    return { draft: normalizeDraft(parsed), storageAvailable: true, warning: '' };
  } catch {
    return {
      draft: createEmptyDraft(),
      storageAvailable: false,
      warning: 'Saved session draft could not be read. Continuing with a fresh session.',
    };
  }
}

export function saveSessionDraft(draft, storageOverride) {
  const store = getSessionStorage(storageOverride);
  if (!store) {
    return { saved: false, warning: 'Browser session storage is unavailable. Export your summary before leaving.' };
  }
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(normalizeDraft(draft)));
    return { saved: true, warning: '' };
  } catch {
    return { saved: false, warning: 'Could not save session draft in this browser. Export your summary before leaving.' };
  }
}

export function clearSessionDraft(storageOverride) {
  const store = getSessionStorage(storageOverride);
  if (!store) return { cleared: false };
  try {
    store.removeItem(STORAGE_KEY);
    return { cleared: true };
  } catch {
    return { cleared: false };
  }
}
