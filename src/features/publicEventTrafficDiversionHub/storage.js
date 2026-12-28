/**
 * Opt-in, schema-validated browser storage helper for Public Event Permission
 * and Temporary Traffic Diversion Information Hub (#6959).
 *
 * Stores ONLY non-personal decision selections and checklist booleans under
 * `chs:public-event-hub:v1`. Never stores names, contacts, notes, addresses,
 * files, or official submission credentials.
 */

import { HUB_RULE_VERSION } from './catalog.js';
import { detectDisallowedUploadKeys } from './privacy.js';
import { validateIntakeInput } from './schema.js';

export const STORAGE_KEY = 'chs:public-event-hub:v1';
export const STORAGE_SCHEMA_VERSION = 1;

const ALLOWED_TOP_LEVEL_KEYS = new Set([
  'schemaVersion',
  'ruleVersion',
  'savedAt',
  'intake',
  'checkedIds',
]);

function getStorage(explicitStorage) {
  if (explicitStorage) return explicitStorage;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function serializeDraft({ intake, checkedIds }, nowIso = new Date().toISOString()) {
  const intakeValidation = validateIntakeInput(intake);
  if (!intakeValidation.valid) {
    throw new Error('Cannot save invalid workflow selections.');
  }

  const sanitizedChecked = Array.isArray(checkedIds)
    ? Array.from(new Set(checkedIds.filter((id) => typeof id === 'string' && /^doc-[a-z-]+$/.test(id))))
    : [];

  return JSON.stringify({
    schemaVersion: STORAGE_SCHEMA_VERSION,
    ruleVersion: HUB_RULE_VERSION,
    savedAt: nowIso,
    intake: {
      geographyProfile: intake.geographyProfile,
      eventType: intake.eventType,
      crowdScale: intake.crowdScale,
      roadImpact: intake.roadImpact,
      roadOwner: intake.roadOwner,
      usesAmplifiedSound: Boolean(intake.usesAmplifiedSound),
      hasTempStructures: Boolean(intake.hasTempStructures),
      eventDate: typeof intake.eventDate === 'string' ? intake.eventDate : '',
    },
    checkedIds: sanitizedChecked,
  });
}

export function parseDraft(raw) {
  if (typeof raw !== 'string' || !raw.trim()) {
    throw new Error('No saved draft found.');
  }
  const parsed = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Saved draft format is invalid.');
  }
  if (detectDisallowedUploadKeys(parsed).length > 0) {
    throw new Error('Saved draft rejected because it contains disallowed upload fields.');
  }
  for (const key of Object.keys(parsed)) {
    if (!ALLOWED_TOP_LEVEL_KEYS.has(key)) {
      throw new Error(`Saved draft contains unexpected field: ${key}`);
    }
  }
  if (parsed.schemaVersion !== STORAGE_SCHEMA_VERSION) {
    throw new Error('Saved draft schema version is incompatible.');
  }
  if (parsed.ruleVersion !== HUB_RULE_VERSION) {
    throw new Error('Saved draft was created under a previous rule version. Please review fresh guidance.');
  }

  const intakeValidation = validateIntakeInput(parsed.intake);
  if (!intakeValidation.valid) {
    throw new Error('Saved draft selections are invalid.');
  }

  const checkedIds = Array.isArray(parsed.checkedIds)
    ? Array.from(new Set(parsed.checkedIds.filter((id) => typeof id === 'string' && /^doc-[a-z-]+$/.test(id))))
    : [];

  return {
    schemaVersion: parsed.schemaVersion,
    ruleVersion: parsed.ruleVersion,
    savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : '',
    intake: parsed.intake,
    checkedIds,
  };
}

export function saveDraft(state, explicitStorage) {
  const storage = getStorage(explicitStorage);
  if (!storage) {
    return { ok: false, message: 'Browser storage is unavailable. Your session stays in memory only.' };
  }
  try {
    const serialized = serializeDraft(state);
    storage.setItem(STORAGE_KEY, serialized);
    return { ok: true, message: 'Non-personal selections saved locally on this device.' };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : 'Unable to save draft.' };
  }
}

export function loadDraft(explicitStorage) {
  const storage = getStorage(explicitStorage);
  if (!storage) {
    return { ok: false, draft: null, message: 'Browser storage is unavailable.' };
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return { ok: false, draft: null, message: 'No saved draft exists on this device.' };
    }
    const draft = parseDraft(raw);
    return { ok: true, draft, message: 'Local draft restored. Verify official sources for updates.' };
  } catch (err) {
    return {
      ok: false,
      draft: null,
      message: err instanceof Error ? err.message : 'Saved draft could not be restored.',
    };
  }
}

export function clearDraft(explicitStorage) {
  const storage = getStorage(explicitStorage);
  if (!storage) {
    return { ok: false, message: 'Browser storage is unavailable.' };
  }
  try {
    storage.removeItem(STORAGE_KEY);
    return { ok: true, message: 'Saved local copy cleared from this device.' };
  } catch {
    return { ok: false, message: 'Could not clear browser storage.' };
  }
}
