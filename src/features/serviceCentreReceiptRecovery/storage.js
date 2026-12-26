/**
 * @file storage.js
 * @description Local draft persistence, rule review overrides, and auditable
 * change history storage with automatic redaction and in-memory fallback when
 * browser storage is unavailable or blocked.
 */

import { redactForLog, redactSensitiveText } from './privacy.js';

export const DRAFT_STORAGE_KEY = 'civicbridge_scrr_drafts_v1';
export const RULE_OVERRIDE_STORAGE_KEY = 'civicbridge_scrr_rule_overrides_v1';
export const AUDIT_STORAGE_KEY = 'civicbridge_scrr_audit_v1';

const MAX_AUDIT_ENTRIES = 150;
const memoryStore = new Map();

function getStorage() {
  try {
    if (typeof localStorage !== 'undefined' && localStorage) {
      return localStorage;
    }
  } catch {
    // Private browsing or sandboxed contexts may throw on access.
  }
  return null;
}

function readJson(key, fallback) {
  const storage = getStorage();
  if (storage) {
    try {
      const raw = storage.getItem(key);
      if (raw !== null) {
        return JSON.parse(raw);
      }
    } catch {
      // Fall through to in-memory copy.
    }
  }
  return memoryStore.has(key) ? memoryStore.get(key) : fallback;
}

function writeJson(key, value) {
  memoryStore.set(key, value);
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

function sanitizeDraft(draft = {}) {
  return {
    ...draft,
    serviceName: redactSensitiveText(draft.serviceName).text,
    centreName: redactSensitiveText(draft.centreName).text,
    transactionRefMasked: redactSensitiveText(draft.transactionRefMasked).text,
    failureMessage: redactSensitiveText(draft.failureMessage).text,
    userNote: redactSensitiveText(draft.userNote).text,
    entryOrigin: 'user_entered',
    isOfficialStatus: false,
  };
}

export function loadDrafts() {
  const data = readJson(DRAFT_STORAGE_KEY, []);
  return Array.isArray(data) ? data : [];
}

export function saveDraft(draft) {
  const clean = sanitizeDraft(draft);
  const existing = loadDrafts();
  const id = clean.id || `scrr-draft-${Date.now().toString(36)}`;
  const nowIso = new Date().toISOString();
  const nextDraft = {
    ...clean,
    id,
    updatedAt: nowIso,
    createdAt: clean.createdAt || nowIso,
  };
  const idx = existing.findIndex((item) => item.id === id);
  const updated = idx >= 0
    ? existing.map((item, i) => (i === idx ? nextDraft : item))
    : [nextDraft, ...existing];
  writeJson(DRAFT_STORAGE_KEY, updated);
  return nextDraft;
}

export function deleteDraft(draftId) {
  const existing = loadDrafts();
  const updated = existing.filter((item) => item.id !== draftId);
  writeJson(DRAFT_STORAGE_KEY, updated);
  return updated;
}

export function loadRuleOverrides() {
  const data = readJson(RULE_OVERRIDE_STORAGE_KEY, {});
  return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
}

export function saveRuleOverride(ruleId, override) {
  if (!ruleId || typeof ruleId !== 'string') return loadRuleOverrides();
  const existing = loadRuleOverrides();
  const next = { ...existing, [ruleId]: override };
  writeJson(RULE_OVERRIDE_STORAGE_KEY, next);
  return next;
}

export function loadAuditLog() {
  const data = readJson(AUDIT_STORAGE_KEY, []);
  return Array.isArray(data) ? data : [];
}

export function appendAuditEntry(entry) {
  const safeEntry = {
    id: entry.id || `scrr-audit-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: entry.timestamp || new Date().toISOString(),
    action: redactForLog(entry.action || 'UPDATED'),
    ruleId: redactForLog(entry.ruleId || ''),
    actorRole: redactForLog(entry.actorRole || 'unknown'),
    jurisdictionLevel: redactForLog(entry.jurisdictionLevel || ''),
    summary: redactForLog(entry.summary || ''),
    previousStatus: entry.previousStatus ? redactForLog(entry.previousStatus) : null,
    nextStatus: entry.nextStatus ? redactForLog(entry.nextStatus) : null,
    version: entry.version ? redactForLog(entry.version) : null,
  };
  const next = [safeEntry, ...loadAuditLog()].slice(0, MAX_AUDIT_ENTRIES);
  writeJson(AUDIT_STORAGE_KEY, next);
  return safeEntry;
}

export function clearStorageForTesting() {
  memoryStore.clear();
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(DRAFT_STORAGE_KEY);
      storage.removeItem(RULE_OVERRIDE_STORAGE_KEY);
      storage.removeItem(AUDIT_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}
