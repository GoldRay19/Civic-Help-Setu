/**
 * @file storage.js
 * @description SSR-safe, privacy-guarded localStorage persistence with an
 * in-memory fallback for issue #5796. Supports interrupted workflow session
 * recovery, corrupt-JSON resilience, quota-error warnings, and explicit clear.
 *
 * ZERO data is transmitted to any backend server.
 */

import { redactSensitiveText } from '../publicEmploymentGuaranteeGuide/privacy.js';
import {
  LIFECYCLE_STATES,
  RECORD_TYPES,
  SUBMISSION_STATUSES,
  USER_ROLES,
  validateOfficialUrl,
} from './schemas.js';
import { INITIAL_ADMIN_SUBMISSIONS } from './catalog.js';

export const STORAGE_KEY = 'chs_rural_employment_reconciliation_portal_v1';

const SUPPORTED_LANGS = new Set(['en', 'hi', 'mr']);
const RECORD_TYPE_SET = new Set(RECORD_TYPES.map((t) => t.id));
const ROLE_SET = new Set(USER_ROLES.map((r) => r.id));
const STATUS_SET = new Set(SUBMISSION_STATUSES);
const LIFECYCLE_SET = new Set(LIFECYCLE_STATES);

export const DEFAULT_WORKFLOW_VALUES = Object.freeze({
  stateId: 'kerala',
  district: '',
  block: '',
  gramPanchayat: '',
  recordType: 'wage_delay',
  demandDate: '',
  allocationDate: '',
  daysDemanded: '',
  demandRefLabel: '',
  musterClosureDate: '',
  wageCheckDate: '',
  daysWorkedRecorded: '',
  daysWorkedClaimed: '',
  musterRefLabel: '',
  wageStatusObserved: 'unknown',
  notes: '',
});

export const DEFAULT_PORTAL_STATE = Object.freeze({
  language: 'en',
  activeRole: 'citizen',
  draft: Object.freeze({
    draftId: null,
    currentStep: 1,
    completedSteps: [],
    lastSavedAt: null,
    inProgress: false,
    values: DEFAULT_WORKFLOW_VALUES,
  }),
  submissions: INITIAL_ADMIN_SUBMISSIONS,
  localRecordOverrides: {},
});

const memoryFallback = new Map();

function resolveStorage(customStorage) {
  if (customStorage) return customStorage;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

function sanitizeText(val, max = 200, multiline = false) {
  if (typeof val !== 'string') return '';
  return redactSensitiveText(val, { max, multiline });
}

function sanitizeDraft(rawDraft) {
  const src = rawDraft && typeof rawDraft === 'object' ? rawDraft : {};
  const rawValues = src.values && typeof src.values === 'object' ? src.values : {};
  const stepNum = Number(src.currentStep);
  const currentStep = Number.isInteger(stepNum) && stepNum >= 1 && stepNum <= 4 ? stepNum : 1;
  const completedSteps = Array.isArray(src.completedSteps)
    ? [...new Set(src.completedSteps.filter((n) => Number.isInteger(n) && n >= 1 && n <= 4))]
    : [];

  const values = {
    stateId: sanitizeText(rawValues.stateId || DEFAULT_WORKFLOW_VALUES.stateId, 48) || 'kerala',
    district: sanitizeText(rawValues.district, 80),
    block: sanitizeText(rawValues.block, 80),
    gramPanchayat: sanitizeText(rawValues.gramPanchayat, 100),
    recordType: RECORD_TYPE_SET.has(rawValues.recordType)
      ? rawValues.recordType
      : DEFAULT_WORKFLOW_VALUES.recordType,
    demandDate: typeof rawValues.demandDate === 'string' ? rawValues.demandDate.trim().slice(0, 10) : '',
    allocationDate: typeof rawValues.allocationDate === 'string' ? rawValues.allocationDate.trim().slice(0, 10) : '',
    daysDemanded: sanitizeText(String(rawValues.daysDemanded ?? ''), 8),
    demandRefLabel: sanitizeText(rawValues.demandRefLabel, 60),
    musterClosureDate: typeof rawValues.musterClosureDate === 'string' ? rawValues.musterClosureDate.trim().slice(0, 10) : '',
    wageCheckDate: typeof rawValues.wageCheckDate === 'string' ? rawValues.wageCheckDate.trim().slice(0, 10) : '',
    daysWorkedRecorded: sanitizeText(String(rawValues.daysWorkedRecorded ?? ''), 8),
    daysWorkedClaimed: sanitizeText(String(rawValues.daysWorkedClaimed ?? ''), 8),
    musterRefLabel: sanitizeText(rawValues.musterRefLabel, 60),
    wageStatusObserved: ['unknown', 'unpaid', 'partial', 'paid_late', 'paid_on_time'].includes(
      rawValues.wageStatusObserved
    )
      ? rawValues.wageStatusObserved
      : 'unknown',
    notes: sanitizeText(rawValues.notes, 1200, true),
  };

  const hasMeaningfulData = Boolean(
    values.district ||
      values.block ||
      values.demandDate ||
      values.musterClosureDate ||
      values.notes ||
      values.demandRefLabel ||
      values.musterRefLabel
  );

  return {
    draftId: typeof src.draftId === 'string' && src.draftId.trim() ? src.draftId.trim().slice(0, 64) : null,
    currentStep,
    completedSteps,
    lastSavedAt: typeof src.lastSavedAt === 'string' ? src.lastSavedAt.slice(0, 32) : null,
    inProgress: Boolean(src.inProgress && hasMeaningfulData),
    values,
  };
}

function sanitizeSubmissions(rawList) {
  if (!Array.isArray(rawList)) return [...INITIAL_ADMIN_SUBMISSIONS];
  const cleaned = [];
  for (const item of rawList.slice(0, 100)) {
    if (!item || typeof item !== 'object' || typeof item.id !== 'string') continue;
    const safeUrl = item.sourceUrl ? validateOfficialUrl(item.sourceUrl) : null;
    const events = Array.isArray(item.events)
      ? item.events.slice(0, 30).map((ev) => ({
          eventId: sanitizeText(ev?.eventId || 'ev-local', 64),
          timestamp: typeof ev?.timestamp === 'string' ? ev.timestamp.slice(0, 32) : new Date().toISOString(),
          sourceType: ['official_notice', 'citizen_entered_draft', 'reviewer_action', 'editorial_correction'].includes(
            ev?.sourceType
          )
            ? ev.sourceType
            : 'citizen_entered_draft',
          sourceRef: sanitizeText(ev?.sourceRef || 'Local review entry', 120),
          actorRole: sanitizeText(ev?.actorRole || 'Local User', 60),
          statusLabel: sanitizeText(ev?.statusLabel || 'Updated', 80),
          summary: sanitizeText(ev?.summary || '', 400, true),
          isLiveGovStatus: false,
        }))
      : [];

    cleaned.push({
      id: sanitizeText(item.id, 64),
      title: sanitizeText(item.title, 180),
      authorityId: sanitizeText(item.authorityId, 64),
      stateId: sanitizeText(item.stateId, 48),
      district: sanitizeText(item.district, 80),
      recordType: RECORD_TYPE_SET.has(item.recordType) ? item.recordType : 'work_demand',
      referenceCode: sanitizeText(item.referenceCode, 60),
      sourceUrl: safeUrl,
      publicationDate:
        typeof item.publicationDate === 'string' ? item.publicationDate.trim().slice(0, 10) : null,
      summary: sanitizeText(item.summary, 600, true),
      status: STATUS_SET.has(item.status) ? item.status : 'submitted',
      submittedByRole: ROLE_SET.has(item.submittedByRole) ? item.submittedByRole : 'citizen',
      submittedAt: typeof item.submittedAt === 'string' ? item.submittedAt.slice(0, 32) : new Date().toISOString(),
      events,
    });
  }
  return cleaned;
}

function sanitizeOverrides(rawOverrides) {
  if (!rawOverrides || typeof rawOverrides !== 'object' || Array.isArray(rawOverrides)) return {};
  const out = new Map();
  for (const [id, value] of Object.entries(rawOverrides).slice(0, 50)) {
    if (typeof id !== 'string' || !id.trim() || id.length > 80) continue;
    if (!value || typeof value !== 'object') continue;
    out.set(id.trim(), {
      lifecycleState: LIFECYCLE_SET.has(value.lifecycleState) ? value.lifecycleState : 'active',
      note: sanitizeText(value.note || '', 300, true),
      updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt.slice(0, 32) : '',
    });
  }
  return Object.fromEntries(out.entries());
}

/**
 * Sanitizes and normalizes persisted state before rendering or exporting.
 */
export function sanitizePortalState(raw = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    language: SUPPORTED_LANGS.has(src.language) ? src.language : 'en',
    activeRole: ROLE_SET.has(src.activeRole) ? src.activeRole : 'citizen',
    draft: sanitizeDraft(src.draft),
    submissions: sanitizeSubmissions(src.submissions),
    localRecordOverrides: sanitizeOverrides(src.localRecordOverrides),
  };
}

/**
 * Loads local portal state safely; recovers gracefully if storage is unavailable or corrupted.
 */
export function loadPortalState(customStorage) {
  const storage = resolveStorage(customStorage);
  try {
    const raw = storage ? storage.getItem(STORAGE_KEY) : memoryFallback.get(STORAGE_KEY);
    if (!raw) {
      return {
        state: sanitizePortalState(DEFAULT_PORTAL_STATE),
        mode: storage ? 'local' : 'memory',
        recoveredSession: false,
        warning: null,
      };
    }
    const parsed = JSON.parse(raw);
    const state = sanitizePortalState(parsed);
    return {
      state,
      mode: storage ? 'local' : 'memory',
      recoveredSession: Boolean(state.draft.inProgress),
      warning: null,
    };
  } catch {
    return {
      state: sanitizePortalState(DEFAULT_PORTAL_STATE),
      mode: storage ? 'local' : 'memory',
      recoveredSession: false,
      warning: 'Saved local draft could not be read and was safely reset. No server data was affected.',
    };
  }
}

/**
 * Persists sanitized portal state locally; gracefully falls back to memory on quota/storage failure.
 */
export function savePortalState(nextState, customStorage) {
  const sanitized = sanitizePortalState(nextState);
  const serialized = JSON.stringify(sanitized);
  const storage = resolveStorage(customStorage);

  try {
    if (storage) {
      storage.setItem(STORAGE_KEY, serialized);
      return { ok: true, mode: 'local', warning: null, state: sanitized };
    }
    memoryFallback.set(STORAGE_KEY, serialized);
    return {
      ok: true,
      mode: 'memory',
      warning: 'Browser localStorage unavailable; progress is kept in memory for this session only.',
      state: sanitized,
    };
  } catch {
    memoryFallback.set(STORAGE_KEY, serialized);
    return {
      ok: false,
      mode: 'memory',
      warning: 'Device storage is full or blocked. Changes are kept in memory for this session only.',
      state: sanitized,
    };
  }
}

/**
 * Clears all locally persisted drafts, preferences, and staged submissions.
 */
export function clearPortalState(customStorage) {
  const storage = resolveStorage(customStorage);
  memoryFallback.delete(STORAGE_KEY);
  try {
    if (storage) storage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore clear failures on restricted storage implementations.
  }
  return sanitizePortalState(DEFAULT_PORTAL_STATE);
}
