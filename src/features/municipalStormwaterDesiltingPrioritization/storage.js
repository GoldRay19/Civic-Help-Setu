/**
 * @file storage.js
 * @description Versioned, privacy-safe localStorage persistence with corrupt-payload
 * recovery, session-only memory mode, SSR/memory fallback, and two-step purge (#5794).
 */

import { redactSensitiveText, sanitizeAssetCode, sanitizeText } from './privacy.js';
import { MODULE_SCHEMA_VERSION, PACKET_STATUSES, WORKFLOW_STEPS } from './schema.js';

export const STORAGE_KEY = 'chs.municipal_stormwater_desilting_prioritization.v1';

let memoryStore = null;

export function createEmptyDraft() {
  return {
    activeStep: 1,
    journeyType: 'catchment_desilting_enquiry',
    stateCode: '',
    district: '',
    municipality: '',
    authorityId: '',
    catchmentId: '',
    assetCode: '',
    networkType: 'unconfirmed_stormwater_vs_sewer',
    linkedDocumentIds: [],
    observationCategory: 'chronic_silt_accumulation',
    observedDate: '',
    publishedFloodRecurrence: '',
    publishedSiltationRatioPct: '',
    publishedOutfallBottleneck: '',
    publishedFacilityExposure: '',
    lastDesiltedDate: '',
    standingWaterAfterHours: '',
    notes: '',
    redactionsApplied: [],
    checklistDone: [],
    updatedAt: null,
  };
}

export function createEmptyWorkspaceState() {
  return {
    schemaVersion: MODULE_SCHEMA_VERSION,
    draft: createEmptyDraft(),
    savedPackets: [],
    publicSubmissions: [],
    adminAuditEvents: [],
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

export function hasRecoverableDraft(draft) {
  if (!draft || typeof draft !== 'object') return false;
  return Boolean(
    draft.stateCode ||
      draft.assetCode ||
      draft.catchmentId ||
      draft.notes ||
      draft.publishedSiltationRatioPct !== '' ||
      draft.publishedFloodRecurrence !== '' ||
      (Array.isArray(draft.checklistDone) && draft.checklistDone.length > 0) ||
      Number(draft.activeStep) > 1,
  );
}

function normalizeDraft(raw) {
  const base = createEmptyDraft();
  if (!raw || typeof raw !== 'object') return base;
  const maxStep = WORKFLOW_STEPS.length;
  const parsedStep = Number(raw.activeStep);
  const redactedNotes = redactSensitiveText(typeof raw.notes === 'string' ? raw.notes : '', 600);
  const existingRedactions = Array.isArray(raw.redactionsApplied)
    ? raw.redactionsApplied.filter((r) => typeof r === 'string')
    : [];

  return {
    ...base,
    activeStep:
      Number.isInteger(parsedStep) && parsedStep >= 1 && parsedStep <= maxStep ? parsedStep : 1,
    journeyType: sanitizeText(raw.journeyType || base.journeyType, 60),
    stateCode: sanitizeText(raw.stateCode || '', 12),
    district: sanitizeText(raw.district || '', 80),
    municipality: sanitizeText(raw.municipality || '', 120),
    authorityId: sanitizeText(raw.authorityId || '', 60),
    catchmentId: sanitizeText(raw.catchmentId || '', 80),
    assetCode: sanitizeAssetCode(raw.assetCode || '', 36),
    networkType: ['stormwater_only', 'combined_drain', 'unconfirmed_stormwater_vs_sewer'].includes(
      raw.networkType,
    )
      ? raw.networkType
      : 'unconfirmed_stormwater_vs_sewer',
    linkedDocumentIds: Array.isArray(raw.linkedDocumentIds)
      ? raw.linkedDocumentIds.filter((id) => typeof id === 'string').slice(0, 20)
      : [],
    observationCategory: sanitizeText(raw.observationCategory || base.observationCategory, 60),
    observedDate: sanitizeText(raw.observedDate || '', 16),
    publishedFloodRecurrence: sanitizeText(String(raw.publishedFloodRecurrence ?? ''), 12),
    publishedSiltationRatioPct: sanitizeText(String(raw.publishedSiltationRatioPct ?? ''), 12),
    publishedOutfallBottleneck: sanitizeText(String(raw.publishedOutfallBottleneck ?? ''), 12),
    publishedFacilityExposure: sanitizeText(String(raw.publishedFacilityExposure ?? ''), 12),
    lastDesiltedDate: sanitizeText(raw.lastDesiltedDate || '', 16),
    standingWaterAfterHours: sanitizeText(String(raw.standingWaterAfterHours ?? ''), 12),
    notes: redactedNotes.sanitized,
    redactionsApplied: [...new Set([...existingRedactions, ...redactedNotes.redactions])],
    checklistDone: Array.isArray(raw.checklistDone)
      ? raw.checklistDone.filter((id) => typeof id === 'string').slice(0, 30)
      : [],
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
  };
}

function normalizeWorkspaceState(parsed) {
  if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== MODULE_SCHEMA_VERSION) {
    return null;
  }

  const savedPackets = Array.isArray(parsed.savedPackets)
    ? parsed.savedPackets.filter(
        (rec) =>
          rec &&
          typeof rec === 'object' &&
          typeof rec.id === 'string' &&
          Object.values(PACKET_STATUSES).includes(rec.status),
      )
    : [];
  const publicSubmissions = Array.isArray(parsed.publicSubmissions)
    ? parsed.publicSubmissions.filter(
        (sub) => sub && typeof sub === 'object' && typeof sub.submissionId === 'string',
      )
    : [];
  const adminAuditEvents = Array.isArray(parsed.adminAuditEvents)
    ? parsed.adminAuditEvents.filter(
        (evt) => evt && typeof evt === 'object' && typeof evt.eventId === 'string',
      )
    : [];

  return {
    schemaVersion: MODULE_SCHEMA_VERSION,
    draft: normalizeDraft(parsed.draft),
    savedPackets,
    publicSubmissions,
    adminAuditEvents,
    lastRecoveredFromCorrupt: false,
    updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
  };
}

export function loadWorkspaceState({ sessionOnly = false } = {}) {
  const storage = getStorage(sessionOnly);
  if (!storage) {
    return {
      state: memoryStore
        ? normalizeWorkspaceState(memoryStore) || createEmptyWorkspaceState()
        : createEmptyWorkspaceState(),
      mode: sessionOnly ? 'session' : 'memory',
      recovered: false,
    };
  }

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return { state: createEmptyWorkspaceState(), mode: 'localStorage', recovered: false };
    }
    const parsed = JSON.parse(raw);
    const normalized = normalizeWorkspaceState(parsed);
    if (!normalized) {
      storage.removeItem(STORAGE_KEY);
      return {
        state: { ...createEmptyWorkspaceState(), lastRecoveredFromCorrupt: true },
        mode: 'localStorage',
        recovered: true,
      };
    }
    return { state: normalized, mode: 'localStorage', recovered: false };
  } catch {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore cleanup errors in restricted storage contexts
    }
    return {
      state: { ...createEmptyWorkspaceState(), lastRecoveredFromCorrupt: true },
      mode: 'localStorage',
      recovered: true,
    };
  }
}

export function saveWorkspaceState(nextState, { sessionOnly = false } = {}) {
  const stamped = {
    schemaVersion: MODULE_SCHEMA_VERSION,
    draft: normalizeDraft(nextState?.draft),
    savedPackets: Array.isArray(nextState?.savedPackets) ? nextState.savedPackets : [],
    publicSubmissions: Array.isArray(nextState?.publicSubmissions) ? nextState.publicSubmissions : [],
    adminAuditEvents: Array.isArray(nextState?.adminAuditEvents) ? nextState.adminAuditEvents : [],
    lastRecoveredFromCorrupt: false,
    updatedAt: new Date().toISOString(),
  };

  const storage = getStorage(sessionOnly);
  if (!storage) {
    memoryStore = stamped;
    return { state: stamped, mode: sessionOnly ? 'session' : 'memory', saved: true };
  }

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(stamped));
    memoryStore = null;
    return { state: stamped, mode: 'localStorage', saved: true };
  } catch {
    memoryStore = stamped;
    return { state: stamped, mode: 'memory', saved: false };
  }
}

export function clearWorkspaceState() {
  memoryStore = null;
  const storage = getStorage(false);
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore restricted storage removal errors
    }
  }
  return createEmptyWorkspaceState();
}
