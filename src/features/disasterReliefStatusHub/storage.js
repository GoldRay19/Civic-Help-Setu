import { DRAFT_SCHEMA_VERSION, createBlankDraft, validateDraft } from './engine';

export const STORAGE_KEY = 'civic.disasterReliefStatusHub.v1';

function safeStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof localStorage !== 'undefined') {
      return localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadDraftStore() {
  const store = safeStorage();
  if (!store) {
    return { drafts: [], activeId: null, warning: 'Offline browser storage is unavailable on this device.' };
  }
  const raw = store.getItem(STORAGE_KEY);
  if (!raw) {
    return { drafts: [], activeId: null, warning: '' };
  }
  try {
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      parsed.schemaVersion !== DRAFT_SCHEMA_VERSION ||
      !Array.isArray(parsed.drafts)
    ) {
      return {
        drafts: [],
        activeId: null,
        warning: 'Saved offline data used an outdated format and was ignored. Your other browser data was not changed.',
      };
    }
    const validDrafts = parsed.drafts.filter(
      (item) => item && typeof item.id === 'string' && validateDraft(item).length === 0,
    );
    const activeId = validDrafts.some((d) => d.id === parsed.activeId)
      ? parsed.activeId
      : validDrafts[0]?.id || null;
    const droppedCount = parsed.drafts.length - validDrafts.length;
    return {
      drafts: validDrafts,
      activeId,
      warning:
        droppedCount > 0
          ? `${droppedCount} unreadable or invalid draft(s) were skipped during offline load.`
          : '',
    };
  } catch {
    return {
      drafts: [],
      activeId: null,
      warning: 'Could not read saved offline drafts. Starting with a fresh workspace.',
    };
  }
}

export function saveDraftStore(drafts, activeId) {
  const store = safeStorage();
  if (!store) {
    return { ok: false, message: 'Offline browser storage is unavailable.' };
  }
  try {
    store.setItem(
      STORAGE_KEY,
      JSON.stringify({
        schemaVersion: DRAFT_SCHEMA_VERSION,
        activeId,
        savedAt: new Date().toISOString(),
        drafts,
      }),
    );
    return { ok: true, message: 'Saved offline on this device.' };
  } catch {
    return { ok: false, message: 'Device storage is full or blocked. Download a JSON backup instead.' };
  }
}

export function clearDraftStore() {
  const store = safeStorage();
  if (!store) return;
  try {
    store.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in restricted environments.
  }
}

export function parseImportedDraft(jsonText) {
  if (typeof jsonText !== 'string' || jsonText.length > 65536) {
    return { ok: false, error: 'Backup file is empty or exceeds the 64 KB safety limit.' };
  }
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: 'Backup file is not valid JSON.' };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Backup file must contain a single draft object.' };
  }

  const allowedKeys = Object.keys(createBlankDraft());
  const unknownKeys = Object.keys(parsed).filter((k) => !allowedKeys.includes(k));
  if (unknownKeys.length > 0) {
    return { ok: false, error: `Unsupported fields in backup: ${unknownKeys.join(', ')}.` };
  }

  const candidate = {
    ...createBlankDraft(),
    ...parsed,
    updatedAt: new Date().toISOString(),
  };
  const errors = validateDraft(candidate);
  if (errors.length > 0) {
    return { ok: false, error: errors[0] };
  }
  return { ok: true, draft: candidate };
}

export function downloadTextFile(content, filename, mimeType = 'text/plain') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
