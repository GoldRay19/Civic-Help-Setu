import {
  DISTRICT_TRANSPORT_SCHEMA_VERSION,
  MAX_NOTICE_RECORDS,
  MAX_TIMELINE_EVENTS,
  scanSensitiveText,
  validateNoticeRecord,
  validateTimelineEvent,
} from './model.js';

export const DISTRICT_TRANSPORT_STORAGE_KEY = 'civic-help-setu:district-transport-consultation:v1';

function resolveStorage(storage) {
  if (storage !== undefined) return storage;
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

export function createEmptyTransportWorkspace() {
  return {
    schemaVersion: DISTRICT_TRANSPORT_SCHEMA_VERSION,
    records: [],
    events: [],
    checklist: {},
    draft: '',
  };
}

export function loadTransportWorkspace(storage) {
  storage = resolveStorage(storage);
  const empty = createEmptyTransportWorkspace();
  try {
    const raw = storage?.getItem(DISTRICT_TRANSPORT_STORAGE_KEY);
    if (!raw) return { workspace: empty, storageMode: storage ? 'local' : 'memory', error: '' };
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.schemaVersion !== DISTRICT_TRANSPORT_SCHEMA_VERSION || !Array.isArray(parsed.records) || !Array.isArray(parsed.events) || parsed.records.length > MAX_NOTICE_RECORDS || parsed.events.length > MAX_TIMELINE_EVENTS) {
      return { workspace: empty, storageMode: 'memory', error: 'Saved local draft was not recognized and was not loaded.' };
    }
    const records = [];
    for (const record of parsed.records) {
      const result = validateNoticeRecord(record);
      if (!result.valid || records.some((existing) => existing.id === result.value.id)) {
        return { workspace: empty, storageMode: 'memory', error: 'Saved local record data was invalid or duplicated and was not loaded.' };
      }
      records.push(result.value);
    }
    const events = [];
    for (const event of parsed.events) {
      const result = validateTimelineEvent(event, events);
      if (!result.valid || events.some((existing) => existing.id === result.value.id)) {
        return { workspace: empty, storageMode: 'memory', error: 'Saved local process history was invalid or duplicated and was not loaded.' };
      }
      if (!records.some((record) => record.id === result.value.noticeId)) {
        return { workspace: empty, storageMode: 'memory', error: 'Saved local process history referred to an unavailable record and was not loaded.' };
      }
      events.push(result.value);
    }
    const loadedDraft = typeof parsed.draft === 'string' ? parsed.draft : '';
    const draftIsSensitive = scanSensitiveText(loadedDraft).length > 0;
    return {
      workspace: {
        ...empty,
        records,
        events,
        checklist: parsed.checklist && typeof parsed.checklist === 'object' ? parsed.checklist : {},
        draft: draftIsSensitive ? '' : loadedDraft,
      },
      storageMode: 'local',
      error: draftIsSensitive ? 'A saved draft containing sensitive information was not loaded. Clear the private workspace to remove stored content from this device.' : '',
    };
  } catch {
    return { workspace: empty, storageMode: 'memory', error: 'Local storage is unavailable or unreadable. This session can continue in memory.' };
  }
}

export function saveTransportWorkspace(workspace, storage) {
  storage = resolveStorage(storage);
  try {
    if (!storage) throw new Error('Storage unavailable');
    storage.setItem(DISTRICT_TRANSPORT_STORAGE_KEY, JSON.stringify({
      schemaVersion: DISTRICT_TRANSPORT_SCHEMA_VERSION,
      records: Array.isArray(workspace.records) ? workspace.records : [],
      events: Array.isArray(workspace.events) ? workspace.events : [],
      checklist: workspace.checklist && typeof workspace.checklist === 'object' ? workspace.checklist : {},
      draft: typeof workspace.draft === 'string' ? workspace.draft : '',
    }));
    return { storageMode: 'local', error: '' };
  } catch {
    return { storageMode: 'memory', error: 'Could not save to this browser. Your current edits remain in memory until this page is closed; export a copy if needed.' };
  }
}

export function clearTransportWorkspace(storage) {
  storage = resolveStorage(storage);
  try {
    storage?.removeItem(DISTRICT_TRANSPORT_STORAGE_KEY);
    return { ok: true, error: '' };
  } catch {
    return { ok: false, error: 'Browser storage could not be cleared. Close this page to discard the in-memory copy.' };
  }
}
