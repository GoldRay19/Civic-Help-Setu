/**
 * @file publicHealthEntitlementStorage.js
 * @description Privacy-safe, consent-gated browser-local storage for preparation checklist
 * progress and private citizen notes (#3745).
 *
 * Security & privacy boundaries:
 * - Registered in STORAGE_INVENTORY_ALLOWLIST under `chs_public_health_entitlement_notes_v1`.
 * - Persists exclusively through `safeStorageWrite` from `sensitiveStorageGuardService.js`.
 * - Rejects Aadhaar, UDID numbers, ABHA IDs, PAN, phone, email, and bank/IFSC identifiers.
 * - Provides explicit JSON export and full delete/purge controls; never syncs to URLs, maps, or analytics.
 */

import { sanitizePlainText } from '../utils/safeContent.js';
import { hasSensitivePersonalData } from './publicHealthEntitlementService.js';
import { safeStorageWrite } from './sensitiveStorageGuardService.js';

export const PUBLIC_HEALTH_ENTITLEMENT_STORAGE_KEY = 'chs_public_health_entitlement_notes_v1';

export const PREPARATION_STAGES = Object.freeze([
  'not_started',
  'checking_certification',
  'checking_scheme_eligibility',
  'preparing_documents',
  'grievance_prepared',
]);

const MAX_NOTE_LENGTH = 1000;

const EMPTY_STATE = Object.freeze({
  consentGranted: false,
  stage: 'not_started',
  note: '',
  completedChecklist: {},
  updatedAt: '',
});

const getStorage = () => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};

function sanitizeChecklist(rawChecklist) {
  if (!rawChecklist || typeof rawChecklist !== 'object' || Array.isArray(rawChecklist)) {
    return {};
  }
  return Object.fromEntries(
    Object.entries(rawChecklist).filter(
      ([k, done]) => typeof k === 'string' && k.length <= 80 && typeof done === 'boolean'
    )
  );
}

export function readPublicHealthEntitlementNotes(storage = getStorage()) {
  if (!storage) return { ...EMPTY_STATE };
  const raw = storage.getItem(PUBLIC_HEALTH_ENTITLEMENT_STORAGE_KEY);
  if (!raw) return { ...EMPTY_STATE };

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Saved local health entitlement notes are corrupted and could not be read.');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Saved local health entitlement notes format is invalid.');
  }

  return {
    consentGranted: parsed.consentGranted === true,
    stage: PREPARATION_STAGES.includes(parsed.stage) ? parsed.stage : 'not_started',
    note: sanitizePlainText(typeof parsed.note === 'string' ? parsed.note : '', {
      max: MAX_NOTE_LENGTH,
      multiline: true,
    }),
    completedChecklist: sanitizeChecklist(parsed.completedChecklist),
    updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt.slice(0, 32) : '',
  };
}

export function savePublicHealthEntitlementNotes(entry, storage = getStorage()) {
  if (!storage) {
    throw new Error('Local storage is unavailable in this browser.');
  }
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
    throw new Error('Invalid progress entry.');
  }

  const rawNote = typeof entry.note === 'string' ? entry.note : '';
  if (hasSensitivePersonalData(rawNote)) {
    throw new Error(
      'Do not store Aadhaar, UDID numbers, ABHA IDs, PAN, phone numbers, email addresses, or bank/IFSC details in local notes.'
    );
  }

  const sanitized = {
    consentGranted: entry.consentGranted !== false,
    stage: PREPARATION_STAGES.includes(entry.stage) ? entry.stage : 'not_started',
    note: sanitizePlainText(rawNote, { max: MAX_NOTE_LENGTH, multiline: true }),
    completedChecklist: sanitizeChecklist(entry.completedChecklist),
    updatedAt: new Date().toISOString(),
  };

  if (!sanitized.consentGranted) {
    deletePublicHealthEntitlementNotes(storage);
    return { ...EMPTY_STATE };
  }

  const ok = safeStorageWrite(PUBLIC_HEALTH_ENTITLEMENT_STORAGE_KEY, sanitized, storage);
  if (!ok) {
    throw new Error('Storage guard blocked saving local notes. Remove sensitive identifiers and try again.');
  }
  return sanitized;
}

export function deletePublicHealthEntitlementNotes(storage = getStorage()) {
  if (!storage) return;
  storage.removeItem(PUBLIC_HEALTH_ENTITLEMENT_STORAGE_KEY);
}

export function exportPublicHealthEntitlementNotes(storage = getStorage()) {
  const data = readPublicHealthEntitlementNotes(storage);
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      privacyNotice:
        'Local-only Public Health Insurance & Treatment Entitlement preparation export. Do not upload or share publicly.',
      progress: data,
    },
    null,
    2
  );
}
