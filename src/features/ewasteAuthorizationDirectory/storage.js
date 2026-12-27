/**
 * Safe client-side draft recovery storage for the
 * E-Waste Authorization & Handover Receipt Directory (#6112).
 *
 * - Keeps user handover drafts, chronology, and step progress strictly local.
 * - Redacts sensitive text before persistence and caps payload size (32 KB).
 * - Gracefully degrades to in-memory fallback when localStorage is blocked or offline.
 */

import { redactForLogs } from './privacy.js';

export const DRAFT_STORAGE_KEY = 'chs_ewaste_auth_directory_draft_v1';
export const MAX_STORAGE_BYTES = 32000;

let memoryFallback = null;

function resolveStorage(explicit) {
  if (explicit === null) return null;
  if (explicit) return explicit;
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function createEmptyDraft() {
  return {
    version: 1,
    savedAt: null,
    completedSteps: [],
    form: {
      channelName: '',
      jurisdictionLevel: 'district',
      eventDate: '',
      deviceCategory: 'phones_tablets',
      itemCount: '1',
      referenceNote: '',
      wipeConfirmed: false,
      summary: '',
    },
    chronology: [],
    reviewFlags: [],
  };
}

function sanitizeDraft(raw) {
  const base = createEmptyDraft();
  if (!raw || typeof raw !== 'object' || raw.version !== 1) return base;

  const form = raw.form && typeof raw.form === 'object' ? raw.form : {};
  const completedSteps = Array.isArray(raw.completedSteps)
    ? Array.from(new Set(raw.completedSteps.filter((s) => typeof s === 'string').slice(0, 20)))
    : [];
  const chronology = Array.isArray(raw.chronology)
    ? raw.chronology
        .filter((item) => item && typeof item === 'object' && item.eventDate && item.channelName)
        .slice(0, 50)
        .map((item) => ({
          id: redactForLogs(item.id || '', 60),
          channelName: redactForLogs(item.channelName || '', 140),
          jurisdictionLevel: redactForLogs(item.jurisdictionLevel || 'district', 40),
          eventDate: redactForLogs(item.eventDate || '', 20),
          deviceCategory: redactForLogs(item.deviceCategory || 'phones_tablets', 40),
          deviceCategoryLabel: redactForLogs(item.deviceCategoryLabel || '', 60),
          itemCount: Number.isInteger(Number(item.itemCount)) ? Math.min(50, Math.max(1, Number(item.itemCount))) : 1,
          referenceNote: redactForLogs(item.referenceNote || '', 60),
          wipeConfirmed: Boolean(item.wipeConfirmed),
          summary: redactForLogs(item.summary || '', 280),
          origin: 'user_entered',
          officialStatus: 'not_officially_confirmed',
          recordedAt: redactForLogs(item.recordedAt || '', 20),
        }))
    : [];
  const reviewFlags = Array.isArray(raw.reviewFlags)
    ? raw.reviewFlags.slice(0, 30).map((f) => ({
        id: redactForLogs(f.id || '', 80),
        recordId: redactForLogs(f.recordId || '', 80),
        jurisdictionCode: redactForLogs(f.jurisdictionCode || '', 60),
        reason: redactForLogs(f.reason || '', 40),
        note: redactForLogs(f.note || '', 260),
        origin: 'user_entered',
        status: 'pending_review',
        submittedAt: redactForLogs(f.submittedAt || '', 20),
      }))
    : [];

  return {
    version: 1,
    savedAt: typeof raw.savedAt === 'string' ? raw.savedAt.slice(0, 30) : null,
    completedSteps,
    form: {
      channelName: redactForLogs(form.channelName || '', 140),
      jurisdictionLevel: redactForLogs(form.jurisdictionLevel || 'district', 40),
      eventDate: redactForLogs(form.eventDate || '', 20),
      deviceCategory: redactForLogs(form.deviceCategory || 'phones_tablets', 40),
      itemCount: String(form.itemCount || '1').slice(0, 4),
      referenceNote: redactForLogs(form.referenceNote || '', 60),
      wipeConfirmed: Boolean(form.wipeConfirmed),
      summary: redactForLogs(form.summary || '', 280),
    },
    chronology,
    reviewFlags,
  };
}

export function loadDraft(storage) {
  const store = resolveStorage(storage);
  try {
    const rawText = store ? store.getItem(DRAFT_STORAGE_KEY) : memoryFallback;
    if (!rawText) return { ok: true, recovered: false, draft: createEmptyDraft() };
    if (rawText.length > MAX_STORAGE_BYTES) {
      return { ok: false, recovered: false, draft: createEmptyDraft(), error: 'Saved draft exceeded size limit.' };
    }
    const parsed = JSON.parse(rawText);
    const draft = sanitizeDraft(parsed);
    return { ok: true, recovered: Boolean(draft.savedAt || draft.chronology.length || draft.completedSteps.length), draft };
  } catch {
    return { ok: false, recovered: false, draft: createEmptyDraft(), error: 'Could not read saved draft.' };
  }
}

export function saveDraft(draft, storage) {
  const store = resolveStorage(storage);
  const safe = sanitizeDraft({ ...draft, savedAt: new Date().toISOString() });
  const serialized = JSON.stringify(safe);
  if (serialized.length > MAX_STORAGE_BYTES) {
    return { ok: false, error: 'Draft is too large to save locally.' };
  }
  try {
    if (store) {
      store.setItem(DRAFT_STORAGE_KEY, serialized);
    } else {
      memoryFallback = serialized;
    }
    return { ok: true, draft: safe };
  } catch {
    memoryFallback = serialized;
    return { ok: false, error: 'Browser storage unavailable; draft kept in memory only.', draft: safe };
  }
}

export function clearDraft(storage) {
  const store = resolveStorage(storage);
  memoryFallback = null;
  try {
    if (store) store.removeItem(DRAFT_STORAGE_KEY);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}
