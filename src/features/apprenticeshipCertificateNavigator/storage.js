import { STORAGE_KEY } from './catalog.js';
import {
  EMPTY_RECORD,
  sanitizeRecord,
  sanitizeTimelineEvent,
  sortTimelineEvents,
} from './navigatorEngine.js';
import { safeStorageWrite } from '../../services/sensitiveStorageGuardService.js';

export function getDefaultState() {
  return {
    consentEnabled: false,
    record: { ...EMPTY_RECORD },
    checkedIds: [],
    timeline: [],
    updatedAt: null,
  };
}

export function loadNavigatorState(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return getDefaultState();
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultState();
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.consentEnabled !== true) return getDefaultState();
    return {
      consentEnabled: true,
      record: sanitizeRecord(parsed.record),
      checkedIds: Array.isArray(parsed.checkedIds)
        ? parsed.checkedIds.filter((id) => typeof id === 'string').slice(0, 60)
        : [],
      timeline: sortTimelineEvents(
        Array.isArray(parsed.timeline) ? parsed.timeline.map(sanitizeTimelineEvent) : [],
        'asc'
      ),
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
    };
  } catch {
    return getDefaultState();
  }
}

export function saveNavigatorState(
  state,
  storage = typeof localStorage !== 'undefined' ? localStorage : null
) {
  if (!storage || !state || state.consentEnabled !== true) return false;
  const payload = {
    version: 1,
    consentEnabled: true,
    record: sanitizeRecord(state.record),
    checkedIds: Array.isArray(state.checkedIds)
      ? state.checkedIds.filter((id) => typeof id === 'string').slice(0, 60)
      : [],
    timeline: sortTimelineEvents(
      Array.isArray(state.timeline) ? state.timeline.map(sanitizeTimelineEvent) : [],
      'asc'
    ),
    updatedAt: new Date().toISOString(),
  };
  return safeStorageWrite(STORAGE_KEY, payload, storage);
}

export function clearNavigatorState(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return;
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in restricted environments
  }
}
