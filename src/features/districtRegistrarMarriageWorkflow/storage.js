/**
 * @file storage.js
 * @description Versioned, privacy-safe browser `localStorage` persistence for
 * Issue #6474 with corrupt-payload recovery and SSR/private-mode memory fallback.
 */

import { TRACKER_STAGES, WORKFLOW_TYPES, LEGAL_FRAMEWORKS } from './catalog.js';
import { redactSensitiveText, validateMaskedReference } from './privacy.js';

export const STORAGE_KEY = 'chs_marriage_registrar_workflow_v1';
export const STORAGE_VERSION = 1;

const VALID_STAGE_IDS = new Set(TRACKER_STAGES.map((s) => s.id));
const VALID_WORKFLOW_IDS = new Set(WORKFLOW_TYPES.map((w) => w.id));
const VALID_FRAMEWORK_IDS = new Set(LEGAL_FRAMEWORKS.map((f) => f.id));
const memoryFallback = new Map();

function getBrowserStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function sanitizeStoredEntry(entry) {
  if (!entry || typeof entry !== 'object') return null;

  const refCheck = validateMaskedReference(entry.maskedReference);
  if (!refCheck.valid) return null;

  const titleResult = redactSensitiveText(entry.title || 'Marriage preparation note');
  const notesResult = redactSensitiveText(entry.sanitizedNotes || '');

  return {
    id:
      typeof entry.id === 'string' && entry.id.trim()
        ? entry.id.trim().slice(0, 64)
        : `mar-${Date.now()}`,
    maskedReference: refCheck.value,
    title: titleResult.sanitized.slice(0, 120) || 'Marriage preparation note',
    stateCode: typeof entry.stateCode === 'string' ? entry.stateCode.slice(0, 10) : 'OTHER',
    districtName: redactSensitiveText(entry.districtName || 'Verify locally').sanitized.slice(0, 80),
    workflowType: VALID_WORKFLOW_IDS.has(entry.workflowType) ? entry.workflowType : 'correction',
    frameworkId: VALID_FRAMEWORK_IDS.has(entry.frameworkId) ? entry.frameworkId : 'hindu_marriage_act',
    correctionType: entry.correctionType === 'substantive' ? 'substantive' : 'clerical',
    authorityName: redactSensitiveText(
      entry.authorityName || 'District Registrar / Sub-Registrar',
    ).sanitized.slice(0, 120),
    stageId: VALID_STAGE_IDS.has(entry.stageId) ? entry.stageId : 'checking_jurisdiction',
    eventDate: typeof entry.eventDate === 'string' ? entry.eventDate.slice(0, 10) : '',
    lastUpdatedDate: typeof entry.lastUpdatedDate === 'string' ? entry.lastUpdatedDate.slice(0, 10) : '',
    sanitizedNotes: notesResult.sanitized.slice(0, 600),
    origin: entry.isIllustrativeSample ? 'illustrative_sample' : 'user_entered',
    isIllustrativeSample: Boolean(entry.isIllustrativeSample),
    officiallyConfirmed: false,
  };
}

export function loadTrackerState() {
  const storage = getBrowserStorage();
  const raw = storage ? storage.getItem(STORAGE_KEY) : memoryFallback.get(STORAGE_KEY) || null;

  if (!raw) {
    return {
      entries: [],
      checklistDone: {},
      recoveredFromCorruption: false,
      usedFallbackStorage: !storage,
    };
  }

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.version !== STORAGE_VERSION) {
      return {
        entries: [],
        checklistDone: {},
        recoveredFromCorruption: true,
        usedFallbackStorage: !storage,
      };
    }

    const entries = Array.isArray(parsed.entries)
      ? parsed.entries.map(sanitizeStoredEntry).filter(Boolean)
      : [];
    const checklistDone =
      parsed.checklistDone && typeof parsed.checklistDone === 'object'
        ? parsed.checklistDone
        : {};

    return {
      entries,
      checklistDone,
      recoveredFromCorruption: false,
      usedFallbackStorage: !storage,
    };
  } catch {
    return {
      entries: [],
      checklistDone: {},
      recoveredFromCorruption: true,
      usedFallbackStorage: !storage,
    };
  }
}

export function saveTrackerState({ entries = [], checklistDone = {} } = {}) {
  const safePayload = JSON.stringify({
    version: STORAGE_VERSION,
    entries: Array.isArray(entries) ? entries.map(sanitizeStoredEntry).filter(Boolean) : [],
    checklistDone: checklistDone && typeof checklistDone === 'object' ? checklistDone : {},
  });

  const storage = getBrowserStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, safePayload);
      return { saved: true, usedFallbackStorage: false };
    } catch {
      memoryFallback.set(STORAGE_KEY, safePayload);
      return { saved: true, usedFallbackStorage: true };
    }
  }

  memoryFallback.set(STORAGE_KEY, safePayload);
  return { saved: true, usedFallbackStorage: true };
}

export function clearTrackerState() {
  memoryFallback.delete(STORAGE_KEY);
  const storage = getBrowserStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors in restricted browsing modes.
    }
  }
}
