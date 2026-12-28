/**
 * @file storage.js
 * @description Consent-gated, versioned browser localStorage persistence with
 * PII redaction, corrupt-payload recovery, and SSR/private-mode memory fallback.
 * Nothing entered is transmitted off-device.
 */

import { SCHEMA_VERSION, validateDraftSchema } from './schema.js';
import { redactSensitiveText, sanitizePlainLine, validateOfficialUrl } from './privacy.js';

export const STORAGE_KEY = 'chs.official_notice_translation_verification.v1';

let memoryFallback = null;

function createDefaultState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    consentGiven: false,
    drafts: [],
    checkedDocs: [],
    customVersions: [],
    savedAt: null,
  };
}

function getStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function sanitizeDraft(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const urlCheck = validateOfficialUrl(raw.sourceUrl);
  const candidate = {
    id: sanitizePlainLine(raw.id, 64),
    noticeRefMasked: sanitizePlainLine(raw.noticeRefMasked, 40).toUpperCase(),
    stateCode: sanitizePlainLine(raw.stateCode, 10).toUpperCase() || 'IN',
    tier: sanitizePlainLine(raw.tier, 24) || 'central',
    reviewStatus: sanitizePlainLine(raw.reviewStatus, 32) || 'draft',
    sourceUrl: urlCheck.valid ? urlCheck.url : '',
    lastVerifiedDate: sanitizePlainLine(raw.lastVerifiedDate, 10),
    plainEn: redactSensitiveText(sanitizePlainLine(raw.plainEn, 1200)).sanitized,
    plainHi: redactSensitiveText(sanitizePlainLine(raw.plainHi, 1200)).sanitized,
    changeNote: redactSensitiveText(sanitizePlainLine(raw.changeNote, 280)).sanitized,
    precedenceAcknowledged: Boolean(raw.precedenceAcknowledged),
    savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : null,
  };
  if (!candidate.sourceUrl) return null;
  return validateDraftSchema(candidate).valid ? candidate : null;
}

function normalizeState(parsed) {
  if (!parsed || typeof parsed !== 'object') {
    return createDefaultState();
  }
  const drafts = Array.isArray(parsed.drafts)
    ? parsed.drafts.map(sanitizeDraft).filter(Boolean).slice(0, 50)
    : [];
  const checkedDocs = Array.isArray(parsed.checkedDocs)
    ? [...new Set(parsed.checkedDocs.map((item) => sanitizePlainLine(item, 64)).filter(Boolean))]
    : [];
  const customVersions = Array.isArray(parsed.customVersions)
    ? parsed.customVersions
        .filter((v) => v && typeof v === 'object' && v.version && v.summary)
        .slice(0, 100)
        .map((v) => ({
          version: sanitizePlainLine(v.version, 24),
          date: sanitizePlainLine(v.date, 10),
          role: sanitizePlainLine(v.role, 60),
          status: sanitizePlainLine(v.status, 32),
          sourceVersion: sanitizePlainLine(v.sourceVersion, 60),
          summary: redactSensitiveText(sanitizePlainLine(v.summary, 280)).sanitized,
        }))
    : [];

  return {
    schemaVersion: SCHEMA_VERSION,
    consentGiven: Boolean(parsed.consentGiven),
    drafts,
    checkedDocs,
    customVersions,
    savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : null,
  };
}

export function loadWorkflowState() {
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

export function saveWorkflowState(nextState) {
  if (!nextState?.consentGiven) {
    return {
      persisted: false,
      mode: 'blocked_no_consent',
      state: normalizeState(nextState),
    };
  }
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

export function clearWorkflowState() {
  memoryFallback = null;
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in restricted contexts.
  }
}
