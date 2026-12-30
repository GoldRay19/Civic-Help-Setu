/**
 * @file storage.js
 * @description Versioned, privacy-safe localStorage persistence for Issue #5619.
 *
 * Strictly separates:
 *  - `userChronology` (user-maintained observations)
 *  - `editorialQueue` (local review flags/decisions; never overwrites static catalog)
 *  - `auditTrail` (append-only editorial review events)
 *
 * Supports session-only memory mode, corrupt-payload recovery, SSR fallback,
 * automatic PII redaction on load/save, and full local data purge.
 */

import { redactLandholderText, sanitizeParcelAlias, sanitizeText } from './privacy.js';
import {
  EDITORIAL_CATEGORIES,
  EDITORIAL_QUEUE_STATUSES,
  MODULE_SCHEMA_VERSION,
  OBSERVATION_TYPES,
  isValidIsoDay,
} from './schemas.js';

export const STORAGE_KEY = 'chs.district_pw_land_acq_nav.v1';

let memoryState = null;

export function createEmptyWorkspaceState(initialEditorialQueue = []) {
  return {
    schemaVersion: MODULE_SCHEMA_VERSION,
    userChronology: [],
    editorialQueue: initialEditorialQueue.map((item) => ({ ...item })),
    auditTrail: [],
    lastRecoveredFromCorrupt: false,
    updatedAt: null,
  };
}

function getStorage(sessionOnly = false) {
  if (sessionOnly || typeof window === 'undefined') return null;
  try {
    return window.localStorage || null;
  } catch {
    return null;
  }
}

function normalizeObservation(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!isValidIsoDay(raw.eventDate)) return null;
  const title = redactLandholderText(raw.title || '', 120);
  const note = redactLandholderText(raw.note || '', 500);
  if (!title.sanitized) return null;

  return {
    id: sanitizeText(raw.id || 'obs-recovered', 60),
    dataLayer: 'user_observation',
    observationType: OBSERVATION_TYPES.includes(raw.observationType)
      ? raw.observationType
      : 'notice_received',
    eventDate: raw.eventDate,
    jurisdictionKey: String(raw.jurisdictionKey || 'IN').toUpperCase(),
    stageId: raw.stageId ? sanitizeText(raw.stageId, 60) : null,
    linkedDocumentId: raw.linkedDocumentId ? sanitizeText(raw.linkedDocumentId, 81) : null,
    parcelAlias: raw.parcelAlias ? sanitizeParcelAlias(raw.parcelAlias, 12) : '',
    title: title.sanitized,
    note: note.sanitized,
    redactionsApplied: [
      ...new Set([
        ...(Array.isArray(raw.redactionsApplied) ? raw.redactionsApplied : []),
        ...title.redactions,
        ...note.redactions,
      ]),
    ],
    recordedAt: typeof raw.recordedAt === 'string' ? raw.recordedAt : new Date().toISOString(),
    verificationLabel: 'Unverified user-maintained note',
  };
}

function normalizeEditorialItem(raw) {
  if (!raw || typeof raw !== 'object' || !raw.id || !raw.linkedDocumentId) return null;
  const summary = redactLandholderText(raw.summary || '', 450);
  const note = raw.reviewerNote ? redactLandholderText(raw.reviewerNote, 300).sanitized : null;
  return {
    id: sanitizeText(raw.id, 60),
    dataLayer: 'editorial_review',
    category: EDITORIAL_CATEGORIES.includes(raw.category) ? raw.category : 'metadata_correction',
    linkedDocumentId: sanitizeText(raw.linkedDocumentId, 81),
    jurisdictionKey: String(raw.jurisdictionKey || 'IN').toUpperCase(),
    summary: summary.sanitized,
    submittedByRole: sanitizeText(raw.submittedByRole || 'guest', 32),
    submittedAt: typeof raw.submittedAt === 'string' ? raw.submittedAt : new Date().toISOString(),
    status: EDITORIAL_QUEUE_STATUSES.includes(raw.status) ? raw.status : 'open',
    decision: raw.decision ? sanitizeText(raw.decision, 40) : null,
    reviewerNote: note,
    reviewedAt: typeof raw.reviewedAt === 'string' ? raw.reviewedAt : null,
    reviewedByRole: raw.reviewedByRole ? sanitizeText(raw.reviewedByRole, 32) : null,
  };
}

export function loadWorkspaceState({ initialEditorialQueue = [], sessionOnly = false } = {}) {
  const fallback = createEmptyWorkspaceState(initialEditorialQueue);
  const store = getStorage(sessionOnly);
  if (!store) {
    return memoryState || fallback;
  }

  let raw;
  try {
    raw = store.getItem(STORAGE_KEY);
  } catch {
    return memoryState || fallback;
  }

  if (!raw) return fallback;

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ...fallback, lastRecoveredFromCorrupt: true };
    }

    const userChronology = Array.isArray(parsed.userChronology)
      ? parsed.userChronology.map(normalizeObservation).filter(Boolean).slice(0, 100)
      : [];

    const savedQueue = Array.isArray(parsed.editorialQueue)
      ? parsed.editorialQueue.map(normalizeEditorialItem).filter(Boolean)
      : [];
    const mergedById = new Map(initialEditorialQueue.map((i) => [i.id, { ...i }]));
    for (const item of savedQueue) {
      mergedById.set(item.id, item);
    }

    const auditTrail = Array.isArray(parsed.auditTrail)
      ? parsed.auditTrail.filter((e) => e && typeof e === 'object' && e.id && e.eventDigest).slice(-100)
      : [];

    return {
      schemaVersion: MODULE_SCHEMA_VERSION,
      userChronology,
      editorialQueue: [...mergedById.values()],
      auditTrail,
      lastRecoveredFromCorrupt: false,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
    };
  } catch {
    return { ...fallback, lastRecoveredFromCorrupt: true };
  }
}

export function saveWorkspaceState(state, { sessionOnly = false } = {}) {
  const payload = {
    schemaVersion: MODULE_SCHEMA_VERSION,
    userChronology: Array.isArray(state?.userChronology) ? state.userChronology.slice(0, 100) : [],
    editorialQueue: Array.isArray(state?.editorialQueue) ? state.editorialQueue.slice(0, 100) : [],
    auditTrail: Array.isArray(state?.auditTrail) ? state.auditTrail.slice(-100) : [],
    updatedAt: new Date().toISOString(),
  };

  memoryState = { ...payload, lastRecoveredFromCorrupt: false };

  const store = getStorage(sessionOnly);
  if (!store) return false;
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function clearWorkspaceState({ initialEditorialQueue = [], sessionOnly = false } = {}) {
  memoryState = createEmptyWorkspaceState(initialEditorialQueue);
  const store = getStorage(sessionOnly);
  if (store) {
    try {
      store.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage access errors in restricted browsers.
    }
  }
  return memoryState;
}
