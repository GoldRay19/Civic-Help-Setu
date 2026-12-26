/**
 * plannedShutdownMonitorStorage.js
 *
 * Consent-gated, PII-safe browser persistence for Issue #6125:
 * Public Utility Planned Shutdown Notice Accuracy and Restoration Timeline Monitor
 *
 * Uses the repository's STORAGE_INVENTORY_ALLOWLIST and safeStorageWrite guard.
 * Never persists passwords, OTPs, bank/IFSC values, Aadhaar/PAN, or raw documents.
 */

import { PLANNED_SHUTDOWN_STORAGE_KEY } from '../data/plannedShutdownMonitorData.js';
import { safeStorageWrite } from './sensitiveStorageGuardService.js';
import { hasForbiddenShutdownPII, redactShutdownText } from './plannedShutdownMonitorService.js';

export const DEFAULT_SHUTDOWN_DRAFT = Object.freeze({
  schemaVersion: 1,
  consentGranted: false,
  utilityType: 'electricity',
  selectedState: 'all',
  selectedNoticeId: '',
  checkedChecklist: {},
  userObservations: [],
  privateNotes: '',
  updatedAt: '',
});

function resolveStorage(storage) {
  if (storage) return storage;
  if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  return null;
}

function sanitizeObservations(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((entry) => entry && typeof entry === 'object')
    .slice(0, 50)
    .map((entry, idx) => ({
      id: typeof entry.id === 'string' && entry.id.trim() ? entry.id.trim().slice(0, 64) : `obs-${idx + 1}`,
      noticeId: typeof entry.noticeId === 'string' ? entry.noticeId.slice(0, 80) : '',
      observedAt: typeof entry.observedAt === 'string' ? entry.observedAt.slice(0, 32) : '',
      areaCorridor: redactShutdownText(entry.areaCorridor, 120),
      note: redactShutdownText(entry.note, 300),
      recordOrigin: 'user_entered',
      isOfficialStatus: false,
    }));
}

function sanitizeCheckedMap(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = {};
  for (const [key, value] of Object.entries(raw)) {
    if (/^[a-z0-9_-]{1,64}$/i.test(key)) {
      out[key] = Boolean(value);
    }
  }
  return out;
}

export function loadPlannedShutdownDraft(storage) {
  const target = resolveStorage(storage);
  if (!target) return { ...DEFAULT_SHUTDOWN_DRAFT, recovered: false, corrupted: false };

  try {
    const raw = target.getItem(PLANNED_SHUTDOWN_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SHUTDOWN_DRAFT, recovered: false, corrupted: false };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.consentGranted !== true) {
      return { ...DEFAULT_SHUTDOWN_DRAFT, recovered: false, corrupted: false };
    }

    return {
      schemaVersion: 1,
      consentGranted: true,
      utilityType: ['electricity', 'water', 'piped_gas'].includes(parsed.utilityType)
        ? parsed.utilityType
        : 'electricity',
      selectedState: typeof parsed.selectedState === 'string' ? parsed.selectedState.slice(0, 60) : 'all',
      selectedNoticeId: typeof parsed.selectedNoticeId === 'string' ? parsed.selectedNoticeId.slice(0, 80) : '',
      checkedChecklist: sanitizeCheckedMap(parsed.checkedChecklist),
      userObservations: sanitizeObservations(parsed.userObservations),
      privateNotes: redactShutdownText(parsed.privateNotes, 1200),
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt.slice(0, 40) : '',
      recovered: true,
      corrupted: false,
    };
  } catch {
    return { ...DEFAULT_SHUTDOWN_DRAFT, recovered: false, corrupted: true };
  }
}

export function savePlannedShutdownDraft(draft, storage) {
  const target = resolveStorage(storage);
  if (!target) return { saved: false, reason: 'storage_unavailable' };
  if (!draft?.consentGranted) return { saved: false, reason: 'consent_required' };

  const safePayload = {
    schemaVersion: 1,
    consentGranted: true,
    utilityType: ['electricity', 'water', 'piped_gas'].includes(draft.utilityType)
      ? draft.utilityType
      : 'electricity',
    selectedState: typeof draft.selectedState === 'string' ? draft.selectedState.slice(0, 60) : 'all',
    selectedNoticeId: typeof draft.selectedNoticeId === 'string' ? draft.selectedNoticeId.slice(0, 80) : '',
    checkedChecklist: sanitizeCheckedMap(draft.checkedChecklist),
    userObservations: sanitizeObservations(draft.userObservations),
    privateNotes: redactShutdownText(draft.privateNotes, 1200),
    updatedAt: new Date().toISOString(),
  };

  if (hasForbiddenShutdownPII(safePayload)) {
    return { saved: false, reason: 'pii_rejected' };
  }

  const ok = safeStorageWrite(PLANNED_SHUTDOWN_STORAGE_KEY, JSON.stringify(safePayload), target);
  return { saved: ok, reason: ok ? 'saved' : 'guard_blocked', payload: safePayload };
}

export function clearPlannedShutdownDraft(storage) {
  const target = resolveStorage(storage);
  if (!target) return false;
  try {
    target.removeItem(PLANNED_SHUTDOWN_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
