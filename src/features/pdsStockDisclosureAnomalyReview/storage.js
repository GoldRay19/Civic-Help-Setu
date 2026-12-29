/**
 * @file storage.js
 * @description Versioned, privacy-safe browser localStorage persistence with
 * separate buckets for review records vs unverified community reports,
 * corrupt-payload recovery, and SSR/private-mode memory fallback (Issue #7489).
 */

import { redactSensitiveText, sanitizeMaskedShopCode, sanitizePlainLine } from './privacy.js';
import {
  ANOMALY_SEVERITIES,
  DEFAULT_CONFIG,
  PROVENANCE_TYPES,
  REVIEW_STATES,
  SCHEMA_VERSION,
  validateCommunityReportSchema,
  validateConfigOverrides,
  validateReviewRecordSchema,
} from './schema.js';

export const STORAGE_KEY = 'chs.pds_stock_anomaly_review.v1';

let memoryFallback = null;

function createDefaultState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    reviewRecords: [],
    communityReports: [],
    checkedDocs: [],
    configOverrides: { ...DEFAULT_CONFIG },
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

function sanitizeReviewRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = {
    id: sanitizePlainLine(raw.id, 64) || `rev-${Date.now()}`,
    maskedRef: sanitizePlainLine(raw.maskedRef, 40).toUpperCase(),
    maskedShopCode: sanitizeMaskedShopCode(raw.maskedShopCode),
    stateCode: sanitizePlainLine(raw.stateCode, 10).toUpperCase(),
    districtLabel: redactSensitiveText(sanitizePlainLine(raw.districtLabel, 80)).sanitized,
    commodityId: sanitizePlainLine(raw.commodityId, 40) || 'rice',
    cardCategory: sanitizePlainLine(raw.cardCategory, 24) || 'PHH',
    anomalyType: sanitizePlainLine(raw.anomalyType, 48) || 'stock_closing_mismatch',
    severity: Object.values(ANOMALY_SEVERITIES).includes(raw.severity)
      ? raw.severity
      : ANOMALY_SEVERITIES.MEDIUM,
    reviewState: Object.values(REVIEW_STATES).includes(raw.reviewState)
      ? raw.reviewState
      : REVIEW_STATES.INTAKE,
    observedDate: sanitizePlainLine(raw.observedDate, 10),
    summary: redactSensitiveText(sanitizePlainLine(raw.summary, 160)).sanitized,
    evidenceNotes: redactSensitiveText(sanitizePlainLine(raw.evidenceNotes, 600)).sanitized,
    assignedTier: sanitizePlainLine(raw.assignedTier, 32) || 'circle_block',
    sourceIds: Array.isArray(raw.sourceIds)
      ? raw.sourceIds.map((s) => sanitizePlainLine(s, 48)).filter(Boolean).slice(0, 8)
      : [],
    provenance:
      raw.provenance === PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE
        ? PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE
        : PROVENANCE_TYPES.USER_ENTERED_REVIEW,
    isIllustrativeSample: Boolean(raw.isIllustrativeSample),
    officiallyConfirmed: false,
  };
  return validateReviewRecordSchema(candidate).valid ? candidate : null;
}

function sanitizeCommunityReport(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = {
    id: sanitizePlainLine(raw.id, 64) || `comm-${Date.now()}`,
    maskedShopCode: sanitizeMaskedShopCode(raw.maskedShopCode),
    stateCode: sanitizePlainLine(raw.stateCode, 10).toUpperCase(),
    observationType: sanitizePlainLine(raw.observationType, 48),
    reportedAt: sanitizePlainLine(raw.reportedAt, 40),
    note: redactSensitiveText(sanitizePlainLine(raw.note, 400)).sanitized,
    provenance: PROVENANCE_TYPES.COMMUNITY_UNVERIFIED,
    isIllustrativeSample: Boolean(raw.isIllustrativeSample),
    officiallyConfirmed: false,
    altersOfficialRecord: false,
  };
  return validateCommunityReportSchema(candidate).valid ? candidate : null;
}

function normalizeState(parsed) {
  if (!parsed || typeof parsed !== 'object') return createDefaultState();
  const reviewRecords = Array.isArray(parsed.reviewRecords)
    ? parsed.reviewRecords.map(sanitizeReviewRecord).filter(Boolean).slice(0, 100)
    : [];
  const communityReports = Array.isArray(parsed.communityReports)
    ? parsed.communityReports.map(sanitizeCommunityReport).filter(Boolean).slice(0, 150)
    : [];
  const checkedDocs = Array.isArray(parsed.checkedDocs)
    ? [...new Set(parsed.checkedDocs.map((x) => sanitizePlainLine(x, 60)).filter(Boolean))]
    : [];
  const configValidation = validateConfigOverrides(parsed.configOverrides || {});
  return {
    schemaVersion: SCHEMA_VERSION,
    reviewRecords,
    communityReports,
    checkedDocs,
    configOverrides: configValidation.config,
    savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : null,
  };
}

export function loadWorkspaceState() {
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

export function saveWorkspaceState(nextState) {
  const normalized = {
    ...normalizeState(nextState),
    savedAt: new Date().toISOString(),
  };
  const storage = getStorage();
  if (!storage) {
    memoryFallback = normalized;
    return { state: normalized, mode: 'memory' };
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    return { state: normalized, mode: 'localStorage' };
  } catch {
    memoryFallback = normalized;
    return { state: normalized, mode: 'memory' };
  }
}

export function clearWorkspaceState() {
  memoryFallback = null;
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage access errors in private browsing modes.
    }
  }
  return createDefaultState();
}
