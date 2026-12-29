/**
 * @file storage.js
 * @description Consent-gated, user-scoped localStorage persistence for Issue #5235.
 * Uses allowlisted key `chs_gov_college_anti_ragging_v1` via `sensitiveStorageGuardService.js`,
 * enforces zero-PII / zero-raw-bytes checks before persisting, and supports full JSON export
 * and immediate clear / consent-withdrawal purge.
 */

import {
  inspectStorageWrite,
  safeStorageWrite,
} from '../../services/sensitiveStorageGuardService.js';
import {
  ANTI_RAGGING_SCHEMA_VERSION,
  migrateDraftToV110,
} from './schema.js';
import { detectAntiRaggingPii, redactAntiRaggingText } from './engine.js';

export const ANTI_RAGGING_STORAGE_KEY = 'chs_gov_college_anti_ragging_v1';

function readStoreMap(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return {};
  try {
    const raw = storage.getItem(ANTI_RAGGING_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function createEmptyDraft() {
  return migrateDraftToV110({ schemaVersion: ANTI_RAGGING_SCHEMA_VERSION });
}

export function loadAntiRaggingDraft(
  accountScope = 'guest-device',
  storage = typeof localStorage !== 'undefined' ? localStorage : null
) {
  const map = readStoreMap(storage);
  const scope = map[accountScope];
  if (!scope || typeof scope !== 'object') {
    return { consentGranted: false, draft: createEmptyDraft() };
  }
  return {
    consentGranted: Boolean(scope.consentGranted),
    draft: migrateDraftToV110(scope.draft),
  };
}

export function saveAntiRaggingDraft(
  accountScope = 'guest-device',
  { consentGranted = false, draft },
  storage = typeof localStorage !== 'undefined' ? localStorage : null
) {
  if (!storage || !consentGranted) return { saved: false, reason: 'CONSENT_NOT_GRANTED' };

  const normalized = migrateDraftToV110(draft);
  const rawPii = detectAntiRaggingPii(normalized);
  if (rawPii.hasSensitiveData) {
    return {
      saved: false,
      reason: 'PROHIBITED_SENSITIVE_DATA',
      matches: rawPii.matches,
    };
  }

  const sanitizedDraft = {
    ...normalized,
    privateChecklistNotes: redactAntiRaggingText(normalized.privateChecklistNotes, 800),
    // Strip any accidental raw bytes if a caller ever passed them
    evidenceInventory: (normalized.evidenceInventory || []).map((ev) => ({
      id: ev.id,
      name: ev.name,
      mimeType: ev.mimeType,
      sizeBytes: ev.sizeBytes,
      sizeLabel: ev.sizeLabel,
      sha256: ev.sha256,
      metadataStripped: Boolean(ev.metadataStripped),
      addedAt: ev.addedAt,
    })),
    updatedAt: new Date().toISOString(),
  };

  const pii = detectAntiRaggingPii(sanitizedDraft);
  if (pii.hasSensitiveData) {
    return {
      saved: false,
      reason: 'PROHIBITED_SENSITIVE_DATA',
      matches: pii.matches,
    };
  }

  const nextMap = {
    ...readStoreMap(storage),
    [accountScope]: {
      consentGranted: true,
      draft: sanitizedDraft,
    },
  };

  const guard = inspectStorageWrite(ANTI_RAGGING_STORAGE_KEY, nextMap, 'localStorage');
  if (!guard.allowed) {
    return { saved: false, reason: guard.violationType || 'GUARD_REJECTED' };
  }

  const ok = safeStorageWrite(ANTI_RAGGING_STORAGE_KEY, nextMap, storage);
  return { saved: ok, reason: ok ? null : 'WRITE_FAILED' };
}

export function clearAntiRaggingDraft(
  accountScope = 'guest-device',
  storage = typeof localStorage !== 'undefined' ? localStorage : null
) {
  if (!storage) return false;
  try {
    const map = readStoreMap(storage);
    delete map[accountScope];
    if (Object.keys(map).length === 0) {
      storage.removeItem(ANTI_RAGGING_STORAGE_KEY);
    } else {
      safeStorageWrite(ANTI_RAGGING_STORAGE_KEY, map, storage);
    }
    return true;
  } catch {
    return false;
  }
}

export function exportDraftJson(draft) {
  const normalized = migrateDraftToV110(draft);
  return JSON.stringify(
    {
      schemaVersion: ANTI_RAGGING_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      localOnlyNotice: 'Civic Help Setu local-only anti-ragging preparation backup (zero raw files, zero PII).',
      draft: {
        ...normalized,
        privateChecklistNotes: redactAntiRaggingText(normalized.privateChecklistNotes, 800),
      },
    },
    null,
    2
  );
}

export function importDraftJson(rawJson) {
  try {
    const parsed = JSON.parse(String(rawJson || ''));
    const candidate = parsed?.draft || parsed;
    const migrated = migrateDraftToV110(candidate);
    const pii = detectAntiRaggingPii(migrated);
    if (pii.hasSensitiveData) {
      return {
        ok: false,
        error: `Imported JSON contains sensitive/personal identifiers (${pii.matches.map((m) => m.label).join(', ')}).`,
      };
    }
    return { ok: true, draft: migrated };
  } catch {
    return { ok: false, error: 'Invalid JSON backup file.' };
  }
}
