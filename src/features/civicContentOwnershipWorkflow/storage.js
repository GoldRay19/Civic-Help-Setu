/**
 * @file storage.js
 * @description Versioned browser localStorage persistence with strict schema
 * re-validation, corrupt-payload recovery, and SSR/private-mode memory fallback.
 * All practice edits remain strictly on-device with zero network transmission.
 */

import {
  GOVERNANCE_TIERS,
  RECORD_PROVENANCE_TYPES,
  SCHEMA_VERSION,
  WORKFLOW_ROLES,
  WORKFLOW_STAGES,
  validateContentRecordSchema,
  validateJurisdictionConfig,
} from './schema.js';
import {
  INITIAL_CONTENT_RECORDS,
  JURISDICTION_CONFIG_DEFAULTS,
} from './catalog.js';
import { redactSensitiveText, safeHttpsUrl, sanitizePlainLine } from './privacy.js';

export const STORAGE_KEY = 'chs.civic_content_ownership_workflow.v1';

let memoryFallback = null;

function cloneDeep(value) {
  return JSON.parse(JSON.stringify(value));
}

export function createDefaultState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    records: cloneDeep(INITIAL_CONTENT_RECORDS),
    jurisdictionConfigs: cloneDeep(JURISDICTION_CONFIG_DEFAULTS),
    activeRole: 'source_verifier',
    activeActorHandle: 'REV-SRC-03',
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

function sanitizeSource(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const safeUrl = safeHttpsUrl(raw.sourceUrl);
  if (!safeUrl) return null;
  return {
    id: sanitizePlainLine(raw.id, 64) || 'src-custom',
    title: redactSensitiveText(sanitizePlainLine(raw.title, 180)).sanitized,
    authority: redactSensitiveText(sanitizePlainLine(raw.authority, 180)).sanitized,
    sourceUrl: safeUrl,
    tier: GOVERNANCE_TIERS.includes(raw.tier) ? raw.tier : 'central',
    geography: redactSensitiveText(sanitizePlainLine(raw.geography, 120)).sanitized || 'All India',
    publishedDate: typeof raw.publishedDate === 'string' && raw.publishedDate ? sanitizePlainLine(raw.publishedDate, 10) : null,
    effectiveDate: typeof raw.effectiveDate === 'string' && raw.effectiveDate ? sanitizePlainLine(raw.effectiveDate, 10) : null,
    lastVerifiedDate: typeof raw.lastVerifiedDate === 'string' && raw.lastVerifiedDate ? sanitizePlainLine(raw.lastVerifiedDate, 10) : null,
    ruleVersion: sanitizePlainLine(raw.ruleVersion, 60) || 'Pending',
    dataQualityStatus: ['verified', 'aging', 'stale', 'incomplete', 'conflicting', 'unavailable'].includes(raw.dataQualityStatus)
      ? raw.dataQualityStatus
      : 'incomplete',
    fallbackChannel: redactSensitiveText(sanitizePlainLine(raw.fallbackChannel, 240)).sanitized || 'Visit designated public facilitation counter.',
    verificationNote: redactSensitiveText(sanitizePlainLine(raw.verificationNote, 320)).sanitized,
  };
}

function sanitizeRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = {
    ...raw,
    id: sanitizePlainLine(raw.id, 80),
    serviceCode: sanitizePlainLine(raw.serviceCode, 24).toUpperCase(),
    title: redactSensitiveText(sanitizePlainLine(raw.title, 180)).sanitized,
    summary: redactSensitiveText(sanitizePlainLine(raw.summary, 600)).sanitized,
    domain: sanitizePlainLine(raw.domain, 80) || 'Civic Guidance',
    jurisdictionTier: GOVERNANCE_TIERS.includes(raw.jurisdictionTier) ? raw.jurisdictionTier : 'central',
    stateCode: sanitizePlainLine(raw.stateCode, 8).toUpperCase() || 'IN',
    localBodyType: sanitizePlainLine(raw.localBodyType, 48),
    ownerUnit: redactSensitiveText(sanitizePlainLine(raw.ownerUnit, 140)).sanitized,
    backupOwnerUnit: redactSensitiveText(sanitizePlainLine(raw.backupOwnerUnit, 140)).sanitized || 'Backup Stewardship Cell',
    authorHandle: sanitizePlainLine(raw.authorHandle, 32).toUpperCase(),
    ownerHandle: sanitizePlainLine(raw.ownerHandle, 32).toUpperCase() || sanitizePlainLine(raw.authorHandle, 32).toUpperCase(),
    stage: WORKFLOW_STAGES.includes(raw.stage) ? raw.stage : 'draft',
    version: sanitizePlainLine(raw.version, 24) || '0.1.0',
    effectiveFrom: sanitizePlainLine(raw.effectiveFrom, 10),
    nextReviewDue: sanitizePlainLine(raw.nextReviewDue, 10),
    reviewCadenceDays: Number.isInteger(raw.reviewCadenceDays) ? raw.reviewCadenceDays : 90,
    languageCoverage: Array.isArray(raw.languageCoverage)
      ? [...new Set(raw.languageCoverage.filter((lang) => lang === 'en' || lang === 'hi'))]
      : ['en'],
    informationalOnly: true,
    isOfficialGovernmentRecord: false,
    doesNotSubmitOrDecide: true,
    publicDisclaimer: redactSensitiveText(
      sanitizePlainLine(
        raw.publicDisclaimer || 'Informational guidance only — not an official government decision or submission.',
        360,
      ),
    ).sanitized,
    provenance:
      raw.provenance === RECORD_PROVENANCE_TYPES.CATALOG_SAMPLE
        ? RECORD_PROVENANCE_TYPES.CATALOG_SAMPLE
        : RECORD_PROVENANCE_TYPES.USER_LOCAL_DRAFT,
    sources: Array.isArray(raw.sources) ? raw.sources.map(sanitizeSource).filter(Boolean) : [],
    reviews: raw.reviews && typeof raw.reviews === 'object' ? raw.reviews : {},
    ambiguities: Array.isArray(raw.ambiguities) ? raw.ambiguities.slice(0, 50) : [],
    versionHistory: Array.isArray(raw.versionHistory) ? raw.versionHistory.slice(0, 60) : [],
    auditLog: Array.isArray(raw.auditLog) ? raw.auditLog.slice(0, 200) : [],
  };
  return validateContentRecordSchema(candidate).valid ? candidate : null;
}

function normalizeState(parsed) {
  if (!parsed || typeof parsed !== 'object') {
    return createDefaultState();
  }
  const records = Array.isArray(parsed.records)
    ? parsed.records.map(sanitizeRecord).filter(Boolean).slice(0, 60)
    : cloneDeep(INITIAL_CONTENT_RECORDS);
  const safeRecords = records.length > 0 ? records : cloneDeep(INITIAL_CONTENT_RECORDS);

  const rawConfigs = Array.isArray(parsed.jurisdictionConfigs)
    ? parsed.jurisdictionConfigs.filter((cfg) => validateJurisdictionConfig(cfg).valid)
    : [];
  const jurisdictionConfigs = rawConfigs.length === GOVERNANCE_TIERS.length
    ? rawConfigs
    : cloneDeep(JURISDICTION_CONFIG_DEFAULTS);

  const activeRole = WORKFLOW_ROLES.includes(parsed.activeRole)
    ? parsed.activeRole
    : 'source_verifier';
  const activeActorHandle = sanitizePlainLine(parsed.activeActorHandle, 32).toUpperCase() || 'REV-SRC-03';

  return {
    schemaVersion: SCHEMA_VERSION,
    records: safeRecords,
    jurisdictionConfigs,
    activeRole,
    activeActorHandle,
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
    const parsed = JSON.parse(raw);
    return normalizeState(parsed);
  } catch {
    return createDefaultState();
  }
}

export function saveWorkflowState(nextState) {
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
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore removal errors in restricted browser contexts.
    }
  }
  return createDefaultState();
}

export function resetMemoryFallbackForTests() {
  memoryFallback = null;
}
