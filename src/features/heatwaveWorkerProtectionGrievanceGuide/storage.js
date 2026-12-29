/**
 * Browser-only persistence layer for #7323 with PII redaction on write
 * and safe in-memory fallback when localStorage is unavailable or corrupted.
 */

import { maskTicketCode, redactSensitiveText } from './privacy.js';

export const STORAGE_KEYS = Object.freeze({
  CHECKLIST: 'chs_hwg_checklist_v1',
  DRAFTS: 'chs_hwg_drafts_v1',
  CORRECTIONS: 'chs_hwg_corrections_v1',
});

const memoryFallback = new Map();

function readRaw(key) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return { ok: true, value: window.localStorage.getItem(key), backend: 'localStorage' };
    }
  } catch {
    // Fall through to memory fallback
  }
  return { ok: true, value: memoryFallback.get(key) ?? null, backend: 'memory' };
}

function writeRaw(key, serialized) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, serialized);
      return { ok: true, backend: 'localStorage' };
    }
  } catch {
    // Fall through to memory fallback
  }
  memoryFallback.set(key, serialized);
  return { ok: true, backend: 'memory' };
}

function safeParseArray(raw) {
  if (!raw) return { data: [], corrupted: false };
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return { data: [], corrupted: true };
    return { data: parsed, corrupted: false };
  } catch {
    return { data: [], corrupted: true };
  }
}

export function loadChecklistState() {
  const { value, backend } = readRaw(STORAGE_KEYS.CHECKLIST);
  const { data, corrupted } = safeParseArray(value);
  return { ids: data.filter((id) => typeof id === 'string'), corrupted, backend };
}

export function saveChecklistState(ids) {
  const clean = Array.from(new Set((Array.isArray(ids) ? ids : []).filter((id) => typeof id === 'string')));
  return writeRaw(STORAGE_KEYS.CHECKLIST, JSON.stringify(clean));
}

export function loadDrafts() {
  const { value, backend } = readRaw(STORAGE_KEYS.DRAFTS);
  const { data, corrupted } = safeParseArray(value);
  const safe = data.filter((item) => item && typeof item === 'object' && typeof item.id === 'string');
  return { drafts: safe, corrupted, backend };
}

export function saveDraft({
  category,
  workerSetting,
  stateCode,
  wardOrLandmark,
  summaryText,
  ticketRef,
  createdAt,
}) {
  const existing = loadDrafts().drafts;
  const entry = {
    id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    category: String(category || 'missing_drinking_water'),
    workerSetting: String(workerSetting || 'construction_site'),
    stateCode: String(stateCode || 'OTHER'),
    wardOrLandmark: redactSensitiveText(wardOrLandmark, { max: 160 }),
    summaryText: redactSensitiveText(summaryText, { max: 1200 }),
    ticketMasked: maskTicketCode(ticketRef),
    createdAt: createdAt || new Date().toISOString().slice(0, 10),
  };
  const next = [entry, ...existing].slice(0, 20);
  const result = writeRaw(STORAGE_KEYS.DRAFTS, JSON.stringify(next));
  return { entry, drafts: next, backend: result.backend };
}

export function deleteDraft(id) {
  const existing = loadDrafts().drafts;
  const next = existing.filter((d) => d.id !== id);
  writeRaw(STORAGE_KEYS.DRAFTS, JSON.stringify(next));
  return next;
}

export function loadCorrections() {
  const { value, backend } = readRaw(STORAGE_KEYS.CORRECTIONS);
  const { data, corrupted } = safeParseArray(value);
  const safe = data.filter((item) => item && typeof item === 'object' && typeof item.id === 'string');
  return { corrections: safe, corrupted, backend };
}

export function saveCorrectionDraft({ recordId, issueType, details, suggestedUrl, createdAt }) {
  const existing = loadCorrections().corrections;
  const entry = {
    id: `corr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    recordId: String(recordId || 'general'),
    issueType: String(issueType || 'outdated'),
    details: redactSensitiveText(details, { max: 1000 }),
    suggestedUrl: suggestedUrl ? String(suggestedUrl).trim() : '',
    createdAt: createdAt || new Date().toISOString().slice(0, 10),
  };
  const next = [entry, ...existing].slice(0, 20);
  const result = writeRaw(STORAGE_KEYS.CORRECTIONS, JSON.stringify(next));
  return { entry, corrections: next, backend: result.backend };
}

export function resetAllLocalData() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(STORAGE_KEYS.CHECKLIST);
      window.localStorage.removeItem(STORAGE_KEYS.DRAFTS);
      window.localStorage.removeItem(STORAGE_KEYS.CORRECTIONS);
    }
  } catch {
    // ignore storage removal errors
  }
  memoryFallback.delete(STORAGE_KEYS.CHECKLIST);
  memoryFallback.delete(STORAGE_KEYS.DRAFTS);
  memoryFallback.delete(STORAGE_KEYS.CORRECTIONS);
}
