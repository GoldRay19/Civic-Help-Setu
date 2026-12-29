/**
 * @file storage.js
 * @description SSR-safe, privacy-guarded localStorage persistence with an in-memory
 * fallback for the Public Employment Guarantee Job Card and Wage Delay Resolution Guide (#7299).
 * No data is ever transmitted to a server.
 */

import { redactSensitiveText } from './privacy.js';
import {
  ADMIN_REVIEW_STATUSES,
  HOUSEHOLD_CATEGORIES,
  ISSUE_REASONS,
  LOCAL_BODY_TYPES,
  SUPPORTED_LANGUAGES,
  WORKFLOW_TRACKS,
} from './schema.js';

export const STORAGE_KEY = 'chs_public_employment_guarantee_v1';

const TRACK_SET = new Set(WORKFLOW_TRACKS.map((t) => t.id));
const LOCAL_BODY_SET = new Set(LOCAL_BODY_TYPES.map((l) => l.id));
const HOUSEHOLD_SET = new Set(HOUSEHOLD_CATEGORIES.map((h) => h.id));
const REASON_SET = new Set(ISSUE_REASONS);
const LANG_SET = new Set(SUPPORTED_LANGUAGES);
const ADMIN_STATUS_SET = new Set(ADMIN_REVIEW_STATUSES);

export const DEFAULT_LOCAL_STATE = Object.freeze({
  language: 'en',
  stateId: 'central_default',
  localBodyType: 'gram_panchayat',
  track: 'wage_delay',
  householdCategory: 'general_rural',
  issueReason: 'wage_unpaid_past_15_days',
  applicationDate: '',
  mrClosureDate: '',
  paymentDate: '',
  unpaidAmount: '',
  maskedRefInput: '',
  checkedDocIds: [],
  checkedVerifyIds: [],
  personalNotes: '',
  adminReviewMap: {},
});

const memoryFallback = new Map();

function getStorage(customStorage) {
  if (customStorage) return customStorage;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

function sanitizeAdminReviewMap(rawMap) {
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return {};
  const cleaned = {};
  for (const [sourceId, entry] of Object.entries(rawMap)) {
    if (typeof sourceId !== 'string' || !sourceId.trim() || sourceId.length > 80) continue;
    if (!entry || typeof entry !== 'object') continue;
    const status = ADMIN_STATUS_SET.has(entry.status) ? entry.status : 'needs_check';
    const note = redactSensitiveText(typeof entry.note === 'string' ? entry.note : '', {
      max: 400,
      multiline: false,
    });
    const updatedAt =
      typeof entry.updatedAt === 'string' ? entry.updatedAt.trim().slice(0, 10) : '';
    cleaned[sourceId.trim()] = { status, note, updatedAt };
  }
  return cleaned;
}

/**
 * Normalizes and privacy-guards any parsed payload before exposing it to the UI.
 */
export function sanitizeLocalState(raw = {}) {
  const obj = raw && typeof raw === 'object' ? raw : {};
  const checkedDocIds = Array.isArray(obj.checkedDocIds)
    ? [...new Set(obj.checkedDocIds.filter((id) => typeof id === 'string' && id.length <= 80))]
    : [];
  const checkedVerifyIds = Array.isArray(obj.checkedVerifyIds)
    ? [...new Set(obj.checkedVerifyIds.filter((id) => typeof id === 'string' && id.length <= 80))]
    : [];

  return {
    language: LANG_SET.has(obj.language) ? obj.language : DEFAULT_LOCAL_STATE.language,
    stateId:
      typeof obj.stateId === 'string' && obj.stateId.trim()
        ? obj.stateId.trim().slice(0, 48)
        : DEFAULT_LOCAL_STATE.stateId,
    localBodyType: LOCAL_BODY_SET.has(obj.localBodyType)
      ? obj.localBodyType
      : DEFAULT_LOCAL_STATE.localBodyType,
    track: TRACK_SET.has(obj.track) ? obj.track : DEFAULT_LOCAL_STATE.track,
    householdCategory: HOUSEHOLD_SET.has(obj.householdCategory)
      ? obj.householdCategory
      : DEFAULT_LOCAL_STATE.householdCategory,
    issueReason: REASON_SET.has(obj.issueReason)
      ? obj.issueReason
      : DEFAULT_LOCAL_STATE.issueReason,
    applicationDate:
      typeof obj.applicationDate === 'string' ? obj.applicationDate.trim().slice(0, 10) : '',
    mrClosureDate:
      typeof obj.mrClosureDate === 'string' ? obj.mrClosureDate.trim().slice(0, 10) : '',
    paymentDate:
      typeof obj.paymentDate === 'string' ? obj.paymentDate.trim().slice(0, 10) : '',
    unpaidAmount:
      typeof obj.unpaidAmount === 'string'
        ? obj.unpaidAmount.trim().slice(0, 12)
        : typeof obj.unpaidAmount === 'number' && Number.isFinite(obj.unpaidAmount)
          ? String(obj.unpaidAmount).slice(0, 12)
          : '',
    maskedRefInput:
      typeof obj.maskedRefInput === 'string' ? obj.maskedRefInput.trim().slice(0, 32) : '',
    checkedDocIds,
    checkedVerifyIds,
    personalNotes: redactSensitiveText(
      typeof obj.personalNotes === 'string' ? obj.personalNotes : '',
      { max: 1500, multiline: true }
    ),
    adminReviewMap: sanitizeAdminReviewMap(obj.adminReviewMap),
  };
}

/**
 * Loads locally stored state; falls back cleanly to memory or defaults if unavailable/corrupt.
 */
export function loadLocalState(customStorage) {
  const storage = getStorage(customStorage);
  try {
    const raw = storage ? storage.getItem(STORAGE_KEY) : memoryFallback.get(STORAGE_KEY);
    if (!raw) {
      return {
        state: { ...DEFAULT_LOCAL_STATE, adminReviewMap: {} },
        mode: storage ? 'local' : 'memory',
        warning: null,
      };
    }
    const parsed = JSON.parse(raw);
    return {
      state: sanitizeLocalState(parsed),
      mode: storage ? 'local' : 'memory',
      warning: null,
    };
  } catch {
    return {
      state: { ...DEFAULT_LOCAL_STATE, adminReviewMap: {} },
      mode: 'memory',
      warning: 'Local storage could not be read; using temporary in-memory notes for this session.',
    };
  }
}

/**
 * Persists sanitized state to localStorage or memory fallback when quota/privacy blocks storage.
 */
export function saveLocalState(nextState, customStorage) {
  const safe = sanitizeLocalState(nextState);
  const serialized = JSON.stringify(safe);
  const storage = getStorage(customStorage);

  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, serialized);
      return { saved: true, mode: 'local', warning: null };
    } catch {
      memoryFallback.set(STORAGE_KEY, serialized);
      return {
        saved: true,
        mode: 'memory',
        warning:
          'Browser storage is blocked or full; notes are kept only in memory until you close this tab.',
      };
    }
  }

  memoryFallback.set(STORAGE_KEY, serialized);
  return { saved: true, mode: 'memory', warning: null };
}

/**
 * Clears all locally persisted notes, checklist ticks, and staged admin review flags.
 */
export function clearLocalState(customStorage) {
  memoryFallback.delete(STORAGE_KEY);
  const storage = getStorage(customStorage);
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
      return { cleared: true, warning: null };
    } catch {
      return {
        cleared: false,
        warning:
          'Could not erase browser storage automatically; clear site data in browser settings if needed.',
      };
    }
  }
  return { cleared: true, warning: null };
}
