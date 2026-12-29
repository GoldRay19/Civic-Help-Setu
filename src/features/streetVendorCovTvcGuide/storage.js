/**
 * @file storage.js
 * @description Versioned, offline-first browser localStorage persistence with
 * automatic PII redaction, corrupt-payload recovery, and SSR/private-mode
 * memory fallback. Nothing saved here leaves the user's device.
 */

import { redactSensitiveText, sanitizePlainLine } from './privacy.js';
import {
  SCHEMA_VERSION,
  validateAdminUpdateDraft,
  validateFollowUpEntry,
} from './schema.js';
import { isOfficialGovUrl } from './privacy.js';

export const STORAGE_KEY = 'chs.street_vendor_cov_tvc_guide.v1';

let memoryFallback = null;

function createDefaultState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    checkedEvidence: [],
    followUps: [],
    adminOverrides: [],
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

function sanitizeFollowUp(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = {
    id: sanitizePlainLine(raw.id, 64),
    title: redactSensitiveText(sanitizePlainLine(raw.title, 160)).sanitized,
    workflowStage: sanitizePlainLine(raw.workflowStage, 32),
    status: sanitizePlainLine(raw.status, 32),
    stateCode: sanitizePlainLine(raw.stateCode, 16).toUpperCase(),
    refLabel: sanitizePlainLine(raw.refLabel, 32),
    actionDate: sanitizePlainLine(raw.actionDate, 10),
    nextFollowUpDate: sanitizePlainLine(raw.nextFollowUpDate, 10),
    notes: redactSensitiveText(sanitizePlainLine(raw.notes, 800)).sanitized,
  };
  return validateFollowUpEntry(candidate).valid ? candidate : null;
}

function sanitizeAdminOverride(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = {
    id: sanitizePlainLine(raw.id, 64).toLowerCase(),
    title: sanitizePlainLine(raw.title, 180),
    authority: sanitizePlainLine(raw.authority, 160),
    jurisdiction: sanitizePlainLine(raw.jurisdiction, 180),
    url: sanitizePlainLine(raw.url, 300),
    isContactRecord: Boolean(raw.isContactRecord),
    lastVerifiedDate: sanitizePlainLine(raw.lastVerifiedDate, 10),
    expiryDate: sanitizePlainLine(raw.expiryDate, 10),
    effectiveStatus: sanitizePlainLine(raw.effectiveStatus, 24),
    verificationStatus: sanitizePlainLine(raw.verificationStatus, 24),
    notes: redactSensitiveText(sanitizePlainLine(raw.notes, 800)).sanitized,
    changeReason: redactSensitiveText(sanitizePlainLine(raw.changeReason, 300)).sanitized,
    updatedAt: sanitizePlainLine(raw.updatedAt, 10),
    dataKind: 'local_admin_draft',
    claimsLiveStatus: false,
  };
  return validateAdminUpdateDraft(candidate, { isOfficialUrlFn: isOfficialGovUrl }).valid
    ? candidate
    : null;
}

function normalizeState(parsed) {
  if (!parsed || typeof parsed !== 'object') return createDefaultState();
  const checkedEvidence = Array.isArray(parsed.checkedEvidence)
    ? [...new Set(parsed.checkedEvidence.map((id) => sanitizePlainLine(id, 64)).filter(Boolean))].slice(0, 200)
    : [];
  const followUps = Array.isArray(parsed.followUps)
    ? parsed.followUps.map(sanitizeFollowUp).filter(Boolean).slice(0, 100)
    : [];
  const adminOverrides = Array.isArray(parsed.adminOverrides)
    ? parsed.adminOverrides.map(sanitizeAdminOverride).filter(Boolean).slice(0, 100)
    : [];
  return {
    schemaVersion: SCHEMA_VERSION,
    checkedEvidence,
    followUps,
    adminOverrides,
    savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : null,
  };
}

export function loadGuideState() {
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

export function saveGuideState(nextState) {
  const normalized = normalizeState({
    ...nextState,
    savedAt: new Date().toISOString(),
  });
  const storage = getStorage();
  if (!storage) {
    memoryFallback = normalized;
    return { state: normalized, mode: 'memory', persisted: false };
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    return { state: normalized, mode: 'localStorage', persisted: true };
  } catch {
    memoryFallback = normalized;
    return { state: normalized, mode: 'memory', persisted: false };
  }
}

export function clearGuideState() {
  memoryFallback = null;
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors in restricted environments.
    }
  }
  return createDefaultState();
}
