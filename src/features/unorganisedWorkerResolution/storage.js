/**
 * @file storage.js
 * @description Local draft recovery, reviewer overrides, and redacted audit
 * trail persistence for #6103 with safe in-memory fallback when localStorage
 * is unavailable or blocked.
 */

import { normalizeMaskedLastFour, redactForLog, redactSensitiveText } from './privacy.js';

export const DRAFT_STORAGE_KEY = 'civic_help_setu_uw_resolution_draft_v1';
export const RULE_OVERRIDES_KEY = 'civic_help_setu_uw_rule_overrides_v1';
export const AUDIT_LOG_KEY = 'civic_help_setu_uw_audit_v1';

const MAX_AUDIT_ENTRIES = 120;
const memoryFallback = new Map();

function getBrowserStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof localStorage !== 'undefined' && localStorage) {
      return localStorage;
    }
  } catch {
    // Storage access can throw in restricted or private browsing contexts.
  }
  return null;
}

function readJson(key, fallback) {
  const storage = getBrowserStorage();
  if (storage) {
    try {
      const raw = storage.getItem(key);
      if (raw !== null) {
        return JSON.parse(raw);
      }
    } catch {
      // Fall through to memory cache.
    }
  }
  return memoryFallback.has(key) ? memoryFallback.get(key) : fallback;
}

function writeJson(key, value) {
  memoryFallback.set(key, value);
  const storage = getBrowserStorage();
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

function sanitizeProfile(profile = {}) {
  return {
    id: String(profile.id || `prof-${Date.now().toString(36)}`),
    label: redactSensitiveText(profile.label || '').text,
    portal: String(profile.portal || ''),
    stateOrUt: String(profile.stateOrUt || ''),
    occupation: String(profile.occupation || ''),
    issueType: String(profile.issueType || ''),
    approxYear: String(profile.approxYear || '').replace(/\D/g, '').slice(0, 4),
    maskedRefLast4: normalizeMaskedLastFour(profile.maskedRefLast4),
    note: redactSensitiveText(profile.note || '').text,
    entryOrigin: 'user_entered',
    isOfficialStatus: false,
  };
}

function sanitizeDraft(draft = {}) {
  return {
    readinessInput: {
      stateOrUt: String(draft.readinessInput?.stateOrUt || ''),
      priorState: String(draft.readinessInput?.priorState || ''),
      occupation: String(draft.readinessInput?.occupation || ''),
      epfoOrEsicMember: String(draft.readinessInput?.epfoOrEsicMember || 'unsure'),
      incomeTaxPayee: String(draft.readinessInput?.incomeTaxPayee || 'unsure'),
      hasExistingRegistration: String(draft.readinessInput?.hasExistingRegistration || 'unsure'),
    },
    profiles: Array.isArray(draft.profiles) ? draft.profiles.map(sanitizeProfile) : [],
    checkedEvidenceIds: Array.isArray(draft.checkedEvidenceIds)
      ? draft.checkedEvidenceIds.map(String)
      : [],
    chronology: Array.isArray(draft.chronology)
      ? draft.chronology.map((entry) => ({
          id: String(entry.id || `chr-${Date.now().toString(36)}`),
          date: String(entry.date || ''),
          label: redactSensitiveText(entry.label || '').text,
          detail: redactSensitiveText(entry.detail || '').text,
          origin: entry.origin === 'official_reference' ? 'official_reference' : 'user_entered',
          isOfficialStatus: false,
        }))
      : [],
    updatedAt: new Date().toISOString(),
  };
}

export function loadDraft() {
  const data = readJson(DRAFT_STORAGE_KEY, null);
  if (!data || typeof data !== 'object') return null;
  return sanitizeDraft(data);
}

export function saveDraft(draft) {
  const clean = sanitizeDraft(draft);
  const persisted = writeJson(DRAFT_STORAGE_KEY, clean);
  return { draft: clean, persisted };
}

export function clearDraft() {
  memoryFallback.delete(DRAFT_STORAGE_KEY);
  const storage = getBrowserStorage();
  if (storage) {
    try {
      storage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // Ignore storage errors when clearing.
    }
  }
}

export function loadRuleOverrides() {
  const data = readJson(RULE_OVERRIDES_KEY, {});
  return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
}

export function saveRuleOverride(ruleId, updatedRecord) {
  if (!ruleId || typeof ruleId !== 'string') return loadRuleOverrides();
  const next = {
    ...loadRuleOverrides(),
    [ruleId]: updatedRecord,
  };
  writeJson(RULE_OVERRIDES_KEY, next);
  return next;
}

export function loadAuditLog() {
  const data = readJson(AUDIT_LOG_KEY, []);
  return Array.isArray(data) ? data : [];
}

export function appendAuditEntry(entry) {
  const safeEntry = {
    id: String(entry?.id || `aud-${Date.now().toString(36)}`),
    timestamp: String(entry?.timestamp || new Date().toISOString()),
    recordId: String(entry?.recordId || ''),
    action: String(entry?.action || ''),
    role: String(entry?.role || 'citizen'),
    previousStatus: String(entry?.previousStatus || ''),
    nextStatus: String(entry?.nextStatus || ''),
    redactionCount: Number(entry?.redactionCount || 0),
    summary: redactForLog(entry?.summary || ''),
  };
  const next = [safeEntry, ...loadAuditLog()].slice(0, MAX_AUDIT_ENTRIES);
  writeJson(AUDIT_LOG_KEY, next);
  return next;
}
