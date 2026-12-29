/**
 * @file storage.js
 * @description Consent-gated, versioned `localStorage` draft persistence for the
 * Consumer Commission E-Filing Readiness and Case Defect Rectification Navigator (#6077).
 *
 * - Storage stays off until the user explicitly opts in (`consentToSave === true`).
 * - Corrupt JSON, unknown schema versions, SSR environments, and quota failures
 *   are handled safely without throwing.
 * - Free-text strings are re-sanitized via `privacy.js` before persisting.
 */

import { NAVIGATOR_SCHEMA_VERSION } from './catalog.js';
import { maskReference, redactText, sanitizeForLog, sanitizeUrl } from './privacy.js';

export const STORAGE_KEY = 'chs:consumer-commission-efiling-defect-navigator:v1';
export const STORAGE_VERSION = 1;

function getSafeStorage(explicitStorage = null) {
  if (explicitStorage) return explicitStorage;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage || null;
  } catch {
    return null;
  }
}

function sanitizeDraftPayload(state = {}) {
  const cleanDefects = Array.isArray(state.defects)
    ? state.defects.map((d) => ({
        ...d,
        summary: redactText(d.summary),
        portalDeadlineNote: redactText(d.portalDeadlineNote),
        filingRefMasked: maskReference(d.filingRefMasked),
        statusHistory: Array.isArray(d.statusHistory)
          ? d.statusHistory.map((h) => ({ ...h, note: redactText(h.note) }))
          : [],
      }))
    : [];

  const cleanEvidence = Array.isArray(state.evidenceItems)
    ? state.evidenceItems.map((e) => ({
        ...e,
        title: redactText(e.title),
        note: redactText(e.note),
      }))
    : [];

  const cleanChronology = Array.isArray(state.chronologyEvents)
    ? state.chronologyEvents.map((c) => ({
        ...c,
        summary: redactText(c.summary),
      }))
    : [];

  const cleanSources = Array.isArray(state.sources)
    ? state.sources.map((s) => ({
        ...s,
        title: redactText(s.title),
        issuingAuthority: redactText(s.issuingAuthority),
        sourceUrl: sanitizeUrl(s.sourceUrl),
        scopeSummary: redactText(s.scopeSummary),
        reviewerNotes: redactText(s.reviewerNotes),
        conflictNote: redactText(s.conflictNote),
      }))
    : null;

  const cleanAuditLog = Array.isArray(state.auditLog)
    ? state.auditLog.slice(0, 200).map((entry) => sanitizeForLog(entry))
    : [];

  return {
    language: state.language === 'hi' ? 'hi' : 'en',
    compactMode: Boolean(state.compactMode),
    consentToSave: Boolean(state.consentToSave),
    jurisdictionLevel: String(state.jurisdictionLevel || 'district'),
    stateName: redactText(state.stateName || ''),
    considerationInput: redactText(state.considerationInput || ''),
    filingDate: String(state.filingDate || ''),
    complainantDistrict: redactText(state.complainantDistrict || ''),
    causeDistrict: redactText(state.causeDistrict || ''),
    oppositePartyDistricts: redactText(state.oppositePartyDistricts || ''),
    unfairContract: Boolean(state.unfairContract),
    checkedItems:
      state.checkedItems && typeof state.checkedItems === 'object' ? { ...state.checkedItems } : {},
    defects: cleanDefects,
    evidenceItems: cleanEvidence,
    chronologyEvents: cleanChronology,
    sources: cleanSources,
    auditLog: cleanAuditLog,
  };
}

export function loadDraft(explicitStorage = null) {
  const storage = getSafeStorage(explicitStorage);
  if (!storage) return { state: null, reason: 'unavailable' };

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { state: null, reason: 'empty' };
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      parsed.version !== STORAGE_VERSION ||
      parsed.schemaVersion !== NAVIGATOR_SCHEMA_VERSION ||
      !parsed.state
    ) {
      return { state: null, reason: 'version_mismatch' };
    }
    if (!parsed.state.consentToSave) {
      return { state: null, reason: 'no_consent' };
    }
    return {
      state: sanitizeDraftPayload(parsed.state),
      savedAt: parsed.savedAt || '',
      reason: 'loaded',
    };
  } catch {
    return { state: null, reason: 'corrupted' };
  }
}

export function saveDraft(state, explicitStorage = null) {
  const storage = getSafeStorage(explicitStorage);
  if (!storage) return { saved: false, reason: 'unavailable' };
  if (!state || !state.consentToSave) return { saved: false, reason: 'no_consent' };

  try {
    const envelope = {
      version: STORAGE_VERSION,
      schemaVersion: NAVIGATOR_SCHEMA_VERSION,
      savedAt: new Date().toISOString(),
      state: sanitizeDraftPayload(state),
    };
    storage.setItem(STORAGE_KEY, JSON.stringify(envelope));
    return { saved: true, savedAt: envelope.savedAt };
  } catch {
    return { saved: false, reason: 'storage_error' };
  }
}

export function clearDraft(explicitStorage = null) {
  const storage = getSafeStorage(explicitStorage);
  if (!storage) return false;
  try {
    storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
