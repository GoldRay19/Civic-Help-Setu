/**
 * @file storage.js
 * @description Offline-first localStorage persistence with automatic pre-save
 * redaction, schema guards, and safe in-memory fallback for SSR / private
 * browsing (#7293).
 */

import { redactSafeText, safeHttpsUrl } from './privacy.js';
import {
  AGE_BANDS,
  DATA_STATUSES,
  DEFAULT_REFERENCE_DATE,
  FOLLOW_UP_STAGES,
  isValidIsoDate,
  MOBILITY_MODES,
  PROBLEM_AREAS,
} from './schema.js';

export const STORAGE_KEY = 'chs_old_age_pension_resolution_v1';

let memoryFallback = null;

export function createDefaultState() {
  return {
    schemeId: 'nsap_ignoaps',
    stateId: 'generic',
    problemArea: 'life_certificate_channel',
    ageBand: '60_79',
    mobilityMode: 'self_digital',
    authFailureId: 'face_auth_mismatch',
    paymentIssueId: 'life_cert_lapsed',
    monthsDelayed: '0',
    daysSinceBankComplaint: '',
    bankRejectedComplaint: false,
    checkedDocIds: [],
    followUpEntries: [],
    adminOverrides: {},
    adminAuditLog: [],
    referenceDate: DEFAULT_REFERENCE_DATE,
  };
}

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function sanitizeFollowUpEntries(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => item && typeof item === 'object' && FOLLOW_UP_STAGES.includes(item.stage))
    .slice(0, 100)
    .map((item) => ({
      id: redactSafeText(item.id || `fu-${Math.random().toString(36).slice(2, 7)}`, { max: 40, multiline: false }),
      actionDate: isValidIsoDate(item.actionDate) ? item.actionDate : DEFAULT_REFERENCE_DATE,
      stage: item.stage,
      stageLabel: redactSafeText(item.stageLabel || item.stage, { max: 80, multiline: false }),
      channelOrOffice: redactSafeText(item.channelOrOffice || '', { max: 140, multiline: false }),
      summary: redactSafeText(item.summary || '', { max: 500, multiline: true }),
      reminderDate: isValidIsoDate(item.reminderDate) ? item.reminderDate : '',
      createdLocallyAt: isValidIsoDate(item.createdLocallyAt) ? item.createdLocallyAt : DEFAULT_REFERENCE_DATE,
    }));
}

function sanitizeAdminOverrides(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean = {};
  for (const [id, patch] of Object.entries(raw)) {
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) continue;
    if (!DATA_STATUSES.includes(patch.dataStatus)) continue;
    clean[redactSafeText(id, { max: 60, multiline: false })] = {
      dataStatus: patch.dataStatus,
      lastVerifiedDate: isValidIsoDate(patch.lastVerifiedDate) ? patch.lastVerifiedDate : DEFAULT_REFERENCE_DATE,
      expiresOn: isValidIsoDate(patch.expiresOn) ? patch.expiresOn : '',
      url: patch.url ? safeHttpsUrl(patch.url) : '',
      conflictNote: redactSafeText(patch.conflictNote || '', { max: 300, multiline: false }),
      ...(patch.deadlineNote ? { deadlineNote: redactSafeText(patch.deadlineNote, { max: 240, multiline: false }) } : {}),
      ...(patch.feeNote ? { feeNote: redactSafeText(patch.feeNote, { max: 240, multiline: false }) } : {}),
    };
  }
  return clean;
}

function sanitizeAuditLog(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => item && typeof item === 'object' && item.sourceId)
    .slice(0, 50)
    .map((item) => ({
      id: redactSafeText(item.id || `adm-${Math.random().toString(36).slice(2, 6)}`, { max: 40, multiline: false }),
      sourceId: redactSafeText(item.sourceId, { max: 60, multiline: false }),
      sourceTitle: redactSafeText(item.sourceTitle || item.sourceId, { max: 160, multiline: false }),
      previousStatus: DATA_STATUSES.includes(item.previousStatus) ? item.previousStatus : 'unavailable',
      newStatus: DATA_STATUSES.includes(item.newStatus) ? item.newStatus : 'unavailable',
      lastVerifiedDate: isValidIsoDate(item.lastVerifiedDate) ? item.lastVerifiedDate : DEFAULT_REFERENCE_DATE,
      reviewNote: redactSafeText(item.reviewNote || '', { max: 300, multiline: false }),
      reviewerLabel: redactSafeText(item.reviewerLabel || 'Local reviewer', { max: 80, multiline: false }),
    }));
}

function sanitizeState(raw) {
  const defaults = createDefaultState();
  if (!raw || typeof raw !== 'object') return defaults;
  return {
    schemeId: typeof raw.schemeId === 'string' ? raw.schemeId : defaults.schemeId,
    stateId: typeof raw.stateId === 'string' ? raw.stateId : defaults.stateId,
    problemArea: PROBLEM_AREAS.includes(raw.problemArea) ? raw.problemArea : defaults.problemArea,
    ageBand: AGE_BANDS.includes(raw.ageBand) ? raw.ageBand : defaults.ageBand,
    mobilityMode: MOBILITY_MODES.includes(raw.mobilityMode) ? raw.mobilityMode : defaults.mobilityMode,
    authFailureId: typeof raw.authFailureId === 'string' ? raw.authFailureId : defaults.authFailureId,
    paymentIssueId: typeof raw.paymentIssueId === 'string' ? raw.paymentIssueId : defaults.paymentIssueId,
    monthsDelayed: raw.monthsDelayed !== undefined ? String(raw.monthsDelayed).slice(0, 4) : '0',
    daysSinceBankComplaint:
      raw.daysSinceBankComplaint !== undefined ? String(raw.daysSinceBankComplaint).slice(0, 4) : '',
    bankRejectedComplaint: Boolean(raw.bankRejectedComplaint),
    checkedDocIds: Array.isArray(raw.checkedDocIds)
      ? Array.from(new Set(raw.checkedDocIds.filter((id) => typeof id === 'string').slice(0, 30)))
      : [],
    followUpEntries: sanitizeFollowUpEntries(raw.followUpEntries),
    adminOverrides: sanitizeAdminOverrides(raw.adminOverrides),
    adminAuditLog: sanitizeAuditLog(raw.adminAuditLog),
    referenceDate: isValidIsoDate(raw.referenceDate) ? raw.referenceDate : DEFAULT_REFERENCE_DATE,
  };
}

export function loadWorkspaceState() {
  const storage = getStorage();
  if (!storage) return memoryFallback ? sanitizeState(memoryFallback) : createDefaultState();
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    return sanitizeState(JSON.parse(raw));
  } catch {
    return createDefaultState();
  }
}

export function saveWorkspaceState(nextState) {
  const sanitized = sanitizeState(nextState);
  memoryFallback = sanitized;
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    return true;
  } catch {
    return false;
  }
}

export function clearWorkspaceState() {
  memoryFallback = null;
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}
