/**
 * @file storage.js
 * @description Offline-first localStorage persistence with pre-save redaction and safe in-memory
 * fallback for SSR or restricted browser storage contexts (#7301).
 */

import { redactExamText } from './privacy.js';
import { isValidIsoDate, DATA_STATUSES, GAP_REPORT_REVIEW_STATES, FOLLOW_UP_OUTCOMES } from './schema.js';

export const STORAGE_KEY = 'chs_university_exam_revaluation_workflow_v1';

const memoryFallback = new Map();

export function createEmptyState() {
  return {
    checkedDocs: {},
    followUpLog: [],
    gapReports: [],
    adminOverrides: {},
    auditLog: [],
    lastSavedAt: '',
  };
}

function resolveStorage(providedStorage) {
  if (providedStorage && typeof providedStorage.getItem === 'function') {
    return { storage: providedStorage, persistent: true };
  }
  if (typeof window !== 'undefined') {
    try {
      if (window.localStorage) {
        return { storage: window.localStorage, persistent: true };
      }
    } catch {
      return { storage: null, persistent: false };
    }
  }
  return { storage: null, persistent: false };
}

function sanitizeFollowUpItem(item) {
  if (!item || typeof item !== 'object') return null;
  if (!isValidIsoDate(item.date)) return null;
  return {
    id: redactExamText(item.id || `log-${Date.now()}`, { max: 60, multiline: false }),
    date: item.date.trim(),
    channel: redactExamText(item.channel || '', { max: 80, multiline: false }),
    outcome: FOLLOW_UP_OUTCOMES.includes(item.outcome) ? item.outcome : 'planned',
    summary: redactExamText(item.summary || '', { max: 500, multiline: true }),
    createdAt: typeof item.createdAt === 'string' ? item.createdAt : '',
  };
}

function sanitizeGapReport(item) {
  if (!item || typeof item !== 'object') return null;
  return {
    id: redactExamText(item.id || `gap-${Date.now()}`, { max: 60, multiline: false }),
    jurisdiction: redactExamText(item.jurisdiction || 'OTHER', { max: 32, multiline: false }),
    category: redactExamText(item.category || 'calendar_update', { max: 40, multiline: false }),
    note: redactExamText(item.note || '', { max: 600, multiline: true }),
    suggestedUrl: typeof item.suggestedUrl === 'string' ? item.suggestedUrl.trim().slice(0, 500) : '',
    reviewState: GAP_REPORT_REVIEW_STATES.includes(item.reviewState) ? item.reviewState : 'pending',
    reviewNote: redactExamText(item.reviewNote || '', { max: 300, multiline: true }),
    createdAt: typeof item.createdAt === 'string' ? item.createdAt : '',
  };
}

function sanitizeOverride(override) {
  if (!override || typeof override !== 'object') return null;
  return {
    sourceId: redactExamText(override.sourceId || '', { max: 80, multiline: false }),
    dataStatus: DATA_STATUSES.includes(override.dataStatus) ? override.dataStatus : 'missing',
    url: typeof override.url === 'string' ? override.url.trim().slice(0, 500) : '',
    cycleLabel: redactExamText(override.cycleLabel || '', { max: 100, multiline: false }),
    feePolicyNote: redactExamText(override.feePolicyNote || '', { max: 320, multiline: true }),
    deadlineNote: redactExamText(override.deadlineNote || '', { max: 320, multiline: true }),
    lastVerifiedDate: isValidIsoDate(override.lastVerifiedDate) ? override.lastVerifiedDate.trim() : '',
    expiresOn: isValidIsoDate(override.expiresOn) ? override.expiresOn.trim() : '',
    changeNote: redactExamText(override.changeNote || '', { max: 240, multiline: true }),
    updatedAt: typeof override.updatedAt === 'string' ? override.updatedAt : '',
  };
}

export function sanitizeState(raw) {
  const base = createEmptyState();
  if (!raw || typeof raw !== 'object') return base;

  if (raw.checkedDocs && typeof raw.checkedDocs === 'object') {
    for (const [key, value] of Object.entries(raw.checkedDocs)) {
      const safeKey = redactExamText(key, { max: 80, multiline: false });
      if (safeKey) base.checkedDocs[safeKey] = Boolean(value);
    }
  }

  if (Array.isArray(raw.followUpLog)) {
    base.followUpLog = raw.followUpLog.map(sanitizeFollowUpItem).filter(Boolean).slice(0, 100);
  }

  if (Array.isArray(raw.gapReports)) {
    base.gapReports = raw.gapReports.map(sanitizeGapReport).filter(Boolean).slice(0, 100);
  }

  if (raw.adminOverrides && typeof raw.adminOverrides === 'object') {
    for (const [key, value] of Object.entries(raw.adminOverrides)) {
      const cleaned = sanitizeOverride(value);
      if (cleaned && cleaned.sourceId === key) {
        base.adminOverrides[key] = cleaned;
      }
    }
  }

  if (Array.isArray(raw.auditLog)) {
    base.auditLog = raw.auditLog
      .filter((entry) => entry && typeof entry === 'object')
      .map((entry) => ({
        id: redactExamText(entry.id || '', { max: 60, multiline: false }),
        at: typeof entry.at === 'string' ? entry.at : '',
        action: redactExamText(entry.action || '', { max: 60, multiline: false }),
        targetId: redactExamText(entry.targetId || '', { max: 80, multiline: false }),
        detail: redactExamText(entry.detail || '', { max: 300, multiline: true }),
      }))
      .slice(0, 150);
  }

  if (typeof raw.lastSavedAt === 'string') {
    base.lastSavedAt = raw.lastSavedAt;
  }

  return base;
}

export function loadWorkflowState(providedStorage) {
  const { storage, persistent } = resolveStorage(providedStorage);
  try {
    const raw = storage ? storage.getItem(STORAGE_KEY) : memoryFallback.get(STORAGE_KEY);
    if (!raw) {
      return { state: createEmptyState(), persistent, degraded: !persistent, error: '' };
    }
    const parsed = JSON.parse(raw);
    return { state: sanitizeState(parsed), persistent, degraded: !persistent, error: '' };
  } catch {
    return {
      state: createEmptyState(),
      persistent: false,
      degraded: true,
      error: 'Saved browser data could not be read; starting with a clean local session.',
    };
  }
}

export function saveWorkflowState(state, providedStorage) {
  const clean = sanitizeState({
    ...state,
    lastSavedAt: new Date().toISOString(),
  });
  const serialized = JSON.stringify(clean);
  const { storage, persistent } = resolveStorage(providedStorage);
  try {
    if (storage) {
      storage.setItem(STORAGE_KEY, serialized);
      return { ok: true, persistent, degraded: false, state: clean, error: '' };
    }
    memoryFallback.set(STORAGE_KEY, serialized);
    return {
      ok: true,
      persistent: false,
      degraded: true,
      state: clean,
      error: 'Browser storage unavailable; changes are held in memory for this session only.',
    };
  } catch {
    memoryFallback.set(STORAGE_KEY, serialized);
    return {
      ok: false,
      persistent: false,
      degraded: true,
      state: clean,
      error: 'Could not write to browser storage (quota or privacy mode). Export your notes before closing.',
    };
  }
}
