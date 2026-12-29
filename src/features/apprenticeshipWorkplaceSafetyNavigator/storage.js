/**
 * @file storage.js
 * @description Consent-gated, privacy-minimized, corruption-safe browser storage
 * for Issue #7500 — Apprenticeship workplace safety complaint and authority navigator.
 *
 * Guarantees:
 * - Writes zero data to localStorage unless explicit consent is true.
 * - Strips disallowed keys (credentials, IDs, uploads) and redacts free text before save.
 * - Falls back safely to memory storage when localStorage is unavailable or throws.
 * - Bounds version history length and recovers cleanly from corrupted JSON.
 */

import { INITIAL_VERSION_HISTORY } from './catalog.js';
import { redactSensitiveText, stripDisallowedKeys } from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  MAX_AMBIGUITY_ITEMS,
  MAX_VERSION_HISTORY_ENTRIES,
  SCHEMA_VERSION,
  USER_ROLE_MAP,
  WORKFLOW_STAGE_MAP,
  validateCaseInput,
  validateJurisdictionConfig,
} from './schema.js';

export const STORAGE_KEY = 'chs_apprenticeship_workplace_safety_navigator_v1';
export const STORAGE_SCHEMA_VERSION = SCHEMA_VERSION;

let memoryFallback = null;

function getSafeStorage() {
  if (typeof window === 'undefined') return null;
  try {
    const ls = window.localStorage;
    if (!ls || typeof ls.getItem !== 'function' || typeof ls.setItem !== 'function') {
      return null;
    }
    return ls;
  } catch {
    return null;
  }
}

/**
 * Sanitizes and allowlists persisted workspace state.
 */
export function sanitizeWorkspaceSnapshot(raw = {}) {
  const stripped = stripDisallowedKeys(raw && typeof raw === 'object' ? raw : {});
  const { normalized: caseData } = validateCaseInput(stripped.caseInput || {}, DEFAULT_REFERENCE_DATE);

  const roleId = USER_ROLE_MAP[stripped.roleId] ? stripped.roleId : 'apprentice_reporter';
  const currentStageId = WORKFLOW_STAGE_MAP[stripped.currentStageId]
    ? stripped.currentStageId
    : 'intake_safety_triage';

  const checkedItemIds = Array.isArray(stripped.checkedItemIds)
    ? [...new Set(stripped.checkedItemIds.filter((id) => typeof id === 'string').map((id) => id.slice(0, 64)))].slice(0, 30)
    : [];

  const milestoneIds = Array.isArray(stripped.milestoneIds)
    ? [...new Set(stripped.milestoneIds.filter((id) => typeof id === 'string').map((id) => id.slice(0, 64)))].slice(0, 20)
    : [];

  const configOverrides = {};
  if (stripped.configOverrides && typeof stripped.configOverrides === 'object') {
    for (const [key, cfg] of Object.entries(stripped.configOverrides)) {
      if (validateJurisdictionConfig(cfg).valid) {
        configOverrides[key.slice(0, 12)] = cfg;
      }
    }
  }

  const ambiguities = Array.isArray(stripped.ambiguities)
    ? stripped.ambiguities
        .filter((item) => item && typeof item.id === 'string')
        .slice(0, MAX_AMBIGUITY_ITEMS)
        .map((item) => ({
          id: item.id.slice(0, 64),
          title: redactSensitiveText(item.title || '', { max: 160, multiline: false }),
          severity: item.severity === 'blocking' ? 'blocking' : 'advisory',
          category: String(item.category || 'general').slice(0, 40),
          description: redactSensitiveText(item.description || '', { max: 400 }),
          status: ['open', 'under_review', 'resolved', 'escalated'].includes(item.status)
            ? item.status
            : 'open',
          reviewerRole: USER_ROLE_MAP[item.reviewerRole] ? item.reviewerRole : null,
          rationale: redactSensitiveText(item.rationale || '', { max: 500 }),
          updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt.slice(0, 40) : null,
          sourceIds: Array.isArray(item.sourceIds)
            ? item.sourceIds.filter((s) => typeof s === 'string').slice(0, 10)
            : [],
          origin: item.origin === 'manual' ? 'manual' : 'auto',
        }))
    : [];

  const versionHistory = Array.isArray(stripped.versionHistory) && stripped.versionHistory.length > 0
    ? stripped.versionHistory
        .filter((entry) => entry && typeof entry.versionId === 'string')
        .slice(-MAX_VERSION_HISTORY_ENTRIES)
        .map((entry) =>
          Object.freeze({
            versionId: entry.versionId.slice(0, 64),
            schemaVersion: STORAGE_SCHEMA_VERSION,
            timestamp: typeof entry.timestamp === 'string' ? entry.timestamp.slice(0, 40) : '',
            actorRole: USER_ROLE_MAP[entry.actorRole] ? entry.actorRole : 'source_steward',
            changeType: String(entry.changeType || 'rule_update').slice(0, 40),
            summary: redactSensitiveText(entry.summary || '', { max: 240, multiline: false }),
            jurisdictionId: String(entry.jurisdictionId || 'IN').slice(0, 12),
            sourceIds: Array.isArray(entry.sourceIds)
              ? entry.sourceIds.filter((s) => typeof s === 'string').slice(0, 12)
              : [],
            diffSummary: redactSensitiveText(entry.diffSummary || '', { max: 320, multiline: false }),
            previousVersionId: typeof entry.previousVersionId === 'string' ? entry.previousVersionId.slice(0, 64) : null,
          })
        )
    : [...INITIAL_VERSION_HISTORY];

  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    savedAt: typeof stripped.savedAt === 'string' ? stripped.savedAt.slice(0, 40) : new Date().toISOString(),
    roleId,
    currentStageId,
    caseInput: {
      ...caseData,
      notes: redactSensitiveText(caseData.notes, { max: 800 }),
    },
    checkedItemIds,
    milestoneIds,
    configOverrides,
    ambiguities,
    versionHistory,
  };
}

/**
 * Persists snapshot ONLY when explicit consent is granted.
 */
export function saveWorkspaceState(rawState, { consent = false } = {}) {
  if (!consent) {
    return { saved: false, backend: 'none', reason: 'consent_required' };
  }
  const snapshot = sanitizeWorkspaceSnapshot(rawState);
  const ls = getSafeStorage();
  if (ls) {
    try {
      ls.setItem(STORAGE_KEY, JSON.stringify(snapshot));
      memoryFallback = snapshot;
      return { saved: true, backend: 'localStorage', snapshot };
    } catch {
      memoryFallback = snapshot;
      return { saved: true, backend: 'memory', reason: 'localStorage_unavailable', snapshot };
    }
  }
  memoryFallback = snapshot;
  return { saved: true, backend: 'memory', reason: 'localStorage_unavailable', snapshot };
}

/**
 * Loads saved state ONLY when explicit consent is granted.
 */
export function loadWorkspaceState({ consent = false } = {}) {
  if (!consent) {
    return { loaded: false, state: null, reason: 'consent_required' };
  }
  const ls = getSafeStorage();
  if (ls) {
    try {
      const raw = ls.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            loaded: true,
            state: sanitizeWorkspaceSnapshot(parsed),
            backend: 'localStorage',
          };
        }
      }
    } catch {
      return {
        loaded: false,
        state: memoryFallback ? sanitizeWorkspaceSnapshot(memoryFallback) : null,
        reason: 'corrupted_storage_recovered',
      };
    }
  }
  if (memoryFallback) {
    return { loaded: true, state: sanitizeWorkspaceSnapshot(memoryFallback), backend: 'memory' };
  }
  return { loaded: false, state: null, reason: 'empty' };
}

/**
 * Immediately wipes localStorage and memory fallback state.
 */
export function clearWorkspaceState() {
  memoryFallback = null;
  const ls = getSafeStorage();
  if (ls) {
    try {
      ls.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage access errors during clear.
    }
  }
  return { cleared: true };
}
