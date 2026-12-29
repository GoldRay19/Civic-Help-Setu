/**
 * @file storage.js
 * @description Versioned, privacy-safe browser localStorage persistence with
 * corrupt-payload recovery, strict schema re-validation, and SSR/private-mode
 * memory fallback. Zero data leaves the device.
 */

import { ILLUSTRATIVE_SAMPLE_CASES } from './catalog.js';
import { redactSensitiveContent, sanitizePlainLine } from './privacy.js';
import {
  RECORD_PROVENANCE_TYPES,
  SCHEMA_VERSION,
  validateAccommodationCaseSchema,
  validateJurisdictionConfigOverride,
} from './schema.js';

export const STORAGE_KEY = 'chs.govt_exam_accommodation_workflow.v1';

let memoryFallback = null;

function cloneSamples() {
  return ILLUSTRATIVE_SAMPLE_CASES.map((item) => ({
    ...item,
    accommodationCategoryIds: [...item.accommodationCategoryIds],
    sourceIds: [...item.sourceIds],
    ambiguities: item.ambiguities.map((a) => ({ ...a })),
    history: item.history.map((h) => ({
      ...h,
      snapshot: { ...h.snapshot },
    })),
  }));
}

export function createDefaultState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    cases: cloneSamples(),
    configOverrides: {},
    checkedChecklistIds: [],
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

function sanitizeCase(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = {
    ...raw,
    id: sanitizePlainLine(raw.id, 64),
    maskedCaseRef: sanitizePlainLine(raw.maskedCaseRef, 40).toUpperCase(),
    examTitle: redactSensitiveContent(sanitizePlainLine(raw.examTitle, 140)).sanitized,
    functionalSummary: redactSensitiveContent(
      sanitizePlainLine(raw.functionalSummary || '', 400),
    ).sanitized,
    centreAccessibilityNote: redactSensitiveContent(
      sanitizePlainLine(raw.centreAccessibilityNote || '', 260),
    ).sanitized,
    provenance:
      raw.provenance === RECORD_PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE
        ? RECORD_PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE
        : RECORD_PROVENANCE_TYPES.USER_ENTERED,
    isIllustrativeSample:
      raw.provenance === RECORD_PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE,
    officiallyConfirmed: false,
  };
  return validateAccommodationCaseSchema(candidate).valid ? candidate : null;
}

function sanitizeOverrides(rawOverrides) {
  if (!rawOverrides || typeof rawOverrides !== 'object' || Array.isArray(rawOverrides)) {
    return {};
  }
  const safe = {};
  for (const [key, value] of Object.entries(rawOverrides)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    if (!value || typeof value !== 'object') continue;
    const candidate = {
      jurisdictionId: sanitizePlainLine(key, 64),
      freshnessWindowDays: value.freshnessWindowDays,
      advanceNoticeDays: value.advanceNoticeDays,
      customVerifiedDate: sanitizePlainLine(value.customVerifiedDate || '', 10),
      localNote: redactSensitiveContent(
        sanitizePlainLine(value.localNote || '', 240),
      ).sanitized,
    };
    if (validateJurisdictionConfigOverride(candidate).valid) {
      safe[candidate.jurisdictionId] = candidate;
    }
  }
  return safe;
}

function normalizeState(parsed) {
  if (!parsed || typeof parsed !== 'object') return createDefaultState();
  const cases = Array.isArray(parsed.cases)
    ? parsed.cases.map(sanitizeCase).filter(Boolean).slice(0, 60)
    : [];
  const checkedChecklistIds = Array.isArray(parsed.checkedChecklistIds)
    ? [...new Set(parsed.checkedChecklistIds.map((x) => sanitizePlainLine(x, 80)).filter(Boolean))]
    : [];
  return {
    schemaVersion: SCHEMA_VERSION,
    cases: cases.length > 0 ? cases : cloneSamples(),
    configOverrides: sanitizeOverrides(parsed.configOverrides),
    checkedChecklistIds,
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
      // Ignore storage removal errors in restricted environments.
    }
  }
  return createDefaultState();
}

export function resetMemoryFallbackForTests() {
  memoryFallback = null;
}
