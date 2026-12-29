/**
 * @file storage.js
 * @description Versioned, privacy-safe browser localStorage persistence for #7495.
 * Maintains strict separation between `officialRefEntries` and `communityReports`,
 * re-validates schemas and re-redacts PII on every load/save, recovers gracefully
 * from corrupt JSON, and falls back to memory in SSR / restricted modes.
 */

import {
  RECORD_PROVENANCE_TYPES,
  SCHEMA_VERSION,
  validateCommunityReportSchema,
  validateOfficialWorkEntrySchema,
  validateWorkflowConfig,
} from './schema.js';
import { redactSensitiveText, sanitizePlainLine } from './privacy.js';

export const STORAGE_KEY = 'chs.panchayat_resolution_transparency_guide.v1';

let memoryFallback = null;

export function createDefaultWorkflowConfig() {
  return {
    showUncertainRules: true,
    requireOfflineFallback: true,
    sourceFilterMode: 'all',
  };
}

function createDefaultState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    officialRefEntries: [],
    communityReports: [],
    checkedDocs: [],
    workflowConfig: createDefaultWorkflowConfig(),
    savedAt: null,
  };
}

function getStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    return window.localStorage;
  } catch {
    return null;
  }
}

function sanitizeOfficialEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.provenance === RECORD_PROVENANCE_TYPES.UNVERIFIED_COMMUNITY_REPORT) {
    return null;
  }
  const candidate = {
    id: sanitizePlainLine(raw.id, 64),
    maskedWorkRef: sanitizePlainLine(raw.maskedWorkRef, 40).toUpperCase(),
    stateCode: sanitizePlainLine(raw.stateCode, 8).toUpperCase(),
    localTier: sanitizePlainLine(raw.localTier, 32) || 'gram_panchayat',
    workCategoryId: sanitizePlainLine(raw.workCategoryId, 48),
    resolutionType: sanitizePlainLine(raw.resolutionType, 40) || 'general_gram_sabha',
    stageId: sanitizePlainLine(raw.stageId, 40),
    statusId: sanitizePlainLine(raw.statusId, 40),
    responsibleTier: sanitizePlainLine(raw.responsibleTier, 24) || 'gram_panchayat',
    resolutionDate: sanitizePlainLine(raw.resolutionDate, 10) || '',
    portalUpdatedDate: sanitizePlainLine(raw.portalUpdatedDate, 10) || '',
    sanctionedAmountInr:
      typeof raw.sanctionedAmountInr === 'number' && Number.isFinite(raw.sanctionedAmountInr)
        ? Math.max(0, raw.sanctionedAmountInr)
        : null,
    reportedSourceLabel: redactSensitiveText(sanitizePlainLine(raw.reportedSourceLabel, 120))
      .sanitized,
    shortTitle: redactSensitiveText(sanitizePlainLine(raw.shortTitle, 140)).sanitized,
    officialSummaryNote: redactSensitiveText(sanitizePlainLine(raw.officialSummaryNote, 600))
      .sanitized,
    provenance:
      raw.provenance === RECORD_PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE
        ? RECORD_PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE
        : RECORD_PROVENANCE_TYPES.USER_LOGGED_REFERENCE,
    isIllustrativeSample: Boolean(raw.isIllustrativeSample),
    officiallyConfirmed: false,
  };
  return validateOfficialWorkEntrySchema(candidate).valid ? candidate : null;
}

function sanitizeCommunityReport(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = {
    id: sanitizePlainLine(raw.id, 64),
    reportRef: sanitizePlainLine(raw.reportRef, 40).toUpperCase(),
    linkedWorkRef: sanitizePlainLine(raw.linkedWorkRef, 40).toUpperCase(),
    stateCode: sanitizePlainLine(raw.stateCode, 8).toUpperCase(),
    observationType: sanitizePlainLine(raw.observationType, 48),
    observedDate: sanitizePlainLine(raw.observedDate, 10),
    reporterTag: redactSensitiveText(sanitizePlainLine(raw.reporterTag, 40)).sanitized || 'Anonymous resident',
    reportedAmountInr:
      typeof raw.reportedAmountInr === 'number' && Number.isFinite(raw.reportedAmountInr)
        ? Math.max(0, raw.reportedAmountInr)
        : null,
    observationSummary: redactSensitiveText(sanitizePlainLine(raw.observationSummary, 500))
      .sanitized,
    provenance: RECORD_PROVENANCE_TYPES.UNVERIFIED_COMMUNITY_REPORT,
    reviewState: 'unverified_pending_official_check',
    isIllustrativeSample: Boolean(raw.isIllustrativeSample),
    officiallyConfirmed: false,
  };
  return validateCommunityReportSchema(candidate).valid ? candidate : null;
}

function normalizeState(parsed) {
  if (!parsed || typeof parsed !== 'object') {
    return createDefaultState();
  }
  const officialRefEntries = Array.isArray(parsed.officialRefEntries)
    ? parsed.officialRefEntries.map(sanitizeOfficialEntry).filter(Boolean).slice(0, 100)
    : [];
  const communityReports = Array.isArray(parsed.communityReports)
    ? parsed.communityReports.map(sanitizeCommunityReport).filter(Boolean).slice(0, 100)
    : [];
  const checkedDocs = Array.isArray(parsed.checkedDocs)
    ? [...new Set(parsed.checkedDocs.map((item) => sanitizePlainLine(item, 80)).filter(Boolean))]
    : [];
  const workflowConfig =
    parsed.workflowConfig && validateWorkflowConfig(parsed.workflowConfig).valid
      ? { ...parsed.workflowConfig }
      : createDefaultWorkflowConfig();

  return {
    schemaVersion: SCHEMA_VERSION,
    officialRefEntries,
    communityReports,
    checkedDocs,
    workflowConfig,
    savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : null,
  };
}

export function loadTransparencyState() {
  const storage = getStorage();
  if (!storage) {
    return memoryFallback ? normalizeState(memoryFallback) : createDefaultState();
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    return normalizeState(JSON.parse(raw));
  } catch {
    return createDefaultState();
  }
}

export function saveTransparencyState(nextState) {
  const payload = {
    ...normalizeState(nextState),
    savedAt: new Date().toISOString(),
  };
  const storage = getStorage();
  if (!storage) {
    memoryFallback = payload;
    return { persisted: false, mode: 'memory', state: payload };
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { persisted: true, mode: 'localStorage', state: payload };
  } catch {
    memoryFallback = payload;
    return { persisted: false, mode: 'memory', state: payload };
  }
}

export function clearTransparencyState() {
  memoryFallback = null;
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors in restricted browser contexts.
    }
  }
  return createDefaultState();
}

export function resetMemoryFallbackForTests() {
  memoryFallback = null;
}
