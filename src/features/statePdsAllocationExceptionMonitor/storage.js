/**
 * @file storage.js
 * @description Versioned, privacy-safe localStorage persistence with corrupt-payload
 * recovery, session-only mode, SSR/memory fallback, and one-click purge for (#5801).
 */

import { EXCEPTION_STATUSES, MODULE_SCHEMA_VERSION, WORKFLOW_STEPS } from './schema.js';

export const STORAGE_KEY = 'chs.state_pds_allocation_monitor.v1';

let memoryStore = null;

export function createEmptyDraft() {
  return {
    activeStep: 1,
    journeyType: 'exception_preparation',
    stateCode: '',
    district: '',
    municipalityOrBlock: '',
    authorityId: '',
    cardCategory: 'UNKNOWN',
    shopId: '',
    maskedFpsCode: '',
    allocationMonth: '',
    linkedDocumentIds: [],
    commodity: 'combined_foodgrain',
    exceptionCategory: 'stock_out_vs_ledger',
    visitDate: '',
    openingStockKg: '',
    receivedStockKg: '',
    distributedStockKg: '',
    displayedClosingStockKg: '',
    printedSlipIssued: 'unknown',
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
    savedExceptions: [],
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
      draft.maskedFpsCode ||
      draft.allocationMonth ||
      draft.notes ||
      draft.openingStockKg !== '' ||
      draft.receivedStockKg !== '' ||
      draft.distributedStockKg !== '' ||
      draft.displayedClosingStockKg !== '' ||
      (Array.isArray(draft.checklistDone) && draft.checklistDone.length > 0) ||
      Number(draft.activeStep) > 1,
  );
}

function normalizeDraft(raw) {
  const base = createEmptyDraft();
  if (!raw || typeof raw !== 'object') return base;
  const maxStep = WORKFLOW_STEPS.length;
  const parsedStep = Number(raw.activeStep);
  return {
    ...base,
    activeStep: Number.isInteger(parsedStep) && parsedStep >= 1 && parsedStep <= maxStep ? parsedStep : 1,
    journeyType: typeof raw.journeyType === 'string' ? raw.journeyType : base.journeyType,
    stateCode: typeof raw.stateCode === 'string' ? raw.stateCode : '',
    district: typeof raw.district === 'string' ? raw.district : '',
    municipalityOrBlock: typeof raw.municipalityOrBlock === 'string' ? raw.municipalityOrBlock : '',
    authorityId: typeof raw.authorityId === 'string' ? raw.authorityId : '',
    cardCategory: typeof raw.cardCategory === 'string' ? raw.cardCategory : 'UNKNOWN',
    shopId: typeof raw.shopId === 'string' ? raw.shopId : '',
    maskedFpsCode: typeof raw.maskedFpsCode === 'string' ? raw.maskedFpsCode : '',
    allocationMonth: typeof raw.allocationMonth === 'string' ? raw.allocationMonth : '',
    linkedDocumentIds: Array.isArray(raw.linkedDocumentIds)
      ? raw.linkedDocumentIds.filter((id) => typeof id === 'string')
      : [],
    commodity: typeof raw.commodity === 'string' ? raw.commodity : base.commodity,
    exceptionCategory: typeof raw.exceptionCategory === 'string' ? raw.exceptionCategory : base.exceptionCategory,
    visitDate: typeof raw.visitDate === 'string' ? raw.visitDate : '',
    openingStockKg: typeof raw.openingStockKg === 'string' ? raw.openingStockKg : '',
    receivedStockKg: typeof raw.receivedStockKg === 'string' ? raw.receivedStockKg : '',
    distributedStockKg: typeof raw.distributedStockKg === 'string' ? raw.distributedStockKg : '',
    displayedClosingStockKg: typeof raw.displayedClosingStockKg === 'string' ? raw.displayedClosingStockKg : '',
    printedSlipIssued: ['yes', 'no', 'unknown'].includes(raw.printedSlipIssued)
      ? raw.printedSlipIssued
      : 'unknown',
    notes: typeof raw.notes === 'string' ? raw.notes : '',
    redactionsApplied: Array.isArray(raw.redactionsApplied)
      ? raw.redactionsApplied.filter((r) => typeof r === 'string')
      : [],
    checklistDone: Array.isArray(raw.checklistDone)
      ? raw.checklistDone.filter((id) => typeof id === 'string')
      : [],
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
  };
}

function normalizeWorkspaceState(parsed) {
  if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== MODULE_SCHEMA_VERSION) {
    return null;
  }
  const savedExceptions = Array.isArray(parsed.savedExceptions)
    ? parsed.savedExceptions.filter(
        (rec) =>
          rec &&
          typeof rec === 'object' &&
          typeof rec.id === 'string' &&
          Object.values(EXCEPTION_STATUSES).includes(rec.status),
      )
    : [];
  const publicSubmissions = Array.isArray(parsed.publicSubmissions)
    ? parsed.publicSubmissions.filter((sub) => sub && typeof sub === 'object' && typeof sub.submissionId === 'string')
    : [];
  const adminAuditEvents = Array.isArray(parsed.adminAuditEvents)
    ? parsed.adminAuditEvents.filter((evt) => evt && typeof evt === 'object' && typeof evt.eventId === 'string')
    : [];

  return {
    schemaVersion: MODULE_SCHEMA_VERSION,
    draft: normalizeDraft(parsed.draft),
    savedExceptions,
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
      state: memoryStore ? normalizeWorkspaceState(memoryStore) || createEmptyWorkspaceState() : createEmptyWorkspaceState(),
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
      // Ignore cleanup error in restricted storage environments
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
    savedExceptions: Array.isArray(nextState?.savedExceptions) ? nextState.savedExceptions : [],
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
      // Ignore restricted storage removal error
    }
  }
  return createEmptyWorkspaceState();
}
