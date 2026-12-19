/**
 * Consent-gated browser-local storage for the Disability Grievance Redressal Officer
 * & State Commissioner Contact Navigator (#3748).
 *
 * - Registered in STORAGE_INVENTORY_ALLOWLIST under `chs_disability_grievance_navigator_v1`
 *   with `consentRequired: true`.
 * - Writes go through `safeStorageWrite` to enforce leak-guard checks.
 * - Rejects personal identifiers (Aadhaar, PAN, UDID numbers, phones, emails, bank/IFSC,
 *   passwords, OTPs, and case numbers) before persistence.
 * - Supports per-entry delete, delete-all, consent-withdrawal purge, and JSON export.
 */

import { safeStorageWrite } from './sensitiveStorageGuardService.js';
import { sanitizePlainText } from '../utils/safeContent.js';
import { hasSensitivePersonalData } from './disabilityGrievanceNavigatorService.js';

export const DISABILITY_GRIEVANCE_STORAGE_KEY = 'chs_disability_grievance_navigator_v1';

export const FOLLOW_UP_STATUSES = Object.freeze([
  'reviewing_channel',
  'preparing_documents',
  'submitted_via_official_portal',
  'awaiting_officer_response',
]);

const MAX_NOTE_LENGTH = 1000;
const OFFICE_ID_RE = /^[a-z0-9-]{1,100}$/;

const EMPTY_ENVELOPE = Object.freeze({
  schemaVersion: 1,
  consentGranted: false,
  consentUpdatedAt: '',
  notes: {},
  summaryDraft: null,
});

function resolveStorage(customStorage) {
  if (customStorage !== undefined) return customStorage;
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function readEnvelope(storage) {
  if (!storage) return { ...EMPTY_ENVELOPE, notes: {} };
  const raw = storage.getItem(DISABILITY_GRIEVANCE_STORAGE_KEY);
  if (!raw) return { ...EMPTY_ENVELOPE, notes: {} };

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Saved local grievance notes are corrupted and could not be read.');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Saved local grievance notes format is invalid.');
  }

  const notes = {};
  if (parsed.notes && typeof parsed.notes === 'object' && !Array.isArray(parsed.notes)) {
    for (const [id, value] of Object.entries(parsed.notes)) {
      if (!OFFICE_ID_RE.test(id) || !value || typeof value !== 'object' || Array.isArray(value)) {
        continue;
      }
      const followUpStatus = FOLLOW_UP_STATUSES.includes(value.followUpStatus)
        ? value.followUpStatus
        : 'reviewing_channel';
      const note = sanitizePlainText(typeof value.note === 'string' ? value.note : '', {
        max: MAX_NOTE_LENGTH,
        multiline: true,
      });
      const completedChecklist =
        value.completedChecklist &&
        typeof value.completedChecklist === 'object' &&
        !Array.isArray(value.completedChecklist)
          ? Object.fromEntries(
              Object.entries(value.completedChecklist).filter(
                ([k, done]) => typeof k === 'string' && typeof done === 'boolean'
              )
            )
          : {};
      const updatedAt = typeof value.updatedAt === 'string' ? value.updatedAt.slice(0, 32) : '';
      notes[id] = {
        followUpStatus,
        note,
        completedChecklist,
        updatedAt,
      };
    }
  }

  const summaryDraft =
    parsed.summaryDraft &&
    typeof parsed.summaryDraft === 'object' &&
    !Array.isArray(parsed.summaryDraft)
      ? sanitizeDraftObject(parsed.summaryDraft)
      : null;

  return {
    schemaVersion: 1,
    consentGranted: Boolean(parsed.consentGranted),
    consentUpdatedAt:
      typeof parsed.consentUpdatedAt === 'string' ? parsed.consentUpdatedAt.slice(0, 32) : '',
    notes,
    summaryDraft,
  };
}

function sanitizeDraftObject(draft) {
  return {
    targetOfficeId:
      typeof draft.targetOfficeId === 'string' && OFFICE_ID_RE.test(draft.targetOfficeId)
        ? draft.targetOfficeId
        : '',
    respondentScope: sanitizePlainText(String(draft.respondentScope || 'unspecified'), {
      max: 60,
      multiline: false,
    }),
    state: sanitizePlainText(String(draft.state || 'All'), { max: 80, multiline: false }),
    complaintDomain: sanitizePlainText(
      String(draft.complaintDomain || 'reasonable_accommodation_services'),
      { max: 80, multiline: false }
    ),
    subjectLine: sanitizePlainText(String(draft.subjectLine || ''), {
      max: 160,
      multiline: false,
    }),
    respondentOffice: sanitizePlainText(String(draft.respondentOffice || ''), {
      max: 180,
      multiline: false,
    }),
    incidentDate: sanitizePlainText(String(draft.incidentDate || ''), {
      max: 20,
      multiline: false,
    }),
    factsSummary: sanitizePlainText(String(draft.factsSummary || ''), {
      max: 1200,
      multiline: true,
    }),
    accommodationRequested: sanitizePlainText(String(draft.accommodationRequested || ''), {
      max: 600,
      multiline: true,
    }),
    priorGroStep: sanitizePlainText(String(draft.priorGroStep || ''), {
      max: 400,
      multiline: true,
    }),
    enclosures: Array.isArray(draft.enclosures)
      ? draft.enclosures
          .map((item) => sanitizePlainText(String(item || ''), { max: 120, multiline: false }))
          .filter(Boolean)
      : [],
    updatedAt:
      typeof draft.updatedAt === 'string'
        ? draft.updatedAt.slice(0, 32)
        : new Date().toISOString().slice(0, 10),
  };
}

function writeEnvelope(storage, envelope) {
  if (!storage) {
    throw new Error('Local storage is unavailable in this browser.');
  }
  const ok = safeStorageWrite(DISABILITY_GRIEVANCE_STORAGE_KEY, envelope, storage);
  if (!ok) {
    throw new Error(
      'Unable to write to browser storage because the payload failed privacy guard checks.'
    );
  }
}

export function getGrievanceStorageConsent(storage = resolveStorage()) {
  if (!storage) return false;
  try {
    return readEnvelope(storage).consentGranted;
  } catch {
    return false;
  }
}

export function setGrievanceStorageConsent(granted, storage = resolveStorage()) {
  const activeStorage = resolveStorage(storage);
  if (!activeStorage) {
    throw new Error('Local storage is unavailable in this browser.');
  }
  if (!granted) {
    activeStorage.removeItem(DISABILITY_GRIEVANCE_STORAGE_KEY);
    return { consentGranted: false, notes: {}, summaryDraft: null };
  }
  let existing;
  try {
    existing = readEnvelope(activeStorage);
  } catch {
    existing = { ...EMPTY_ENVELOPE, notes: {} };
  }
  const next = {
    ...existing,
    consentGranted: true,
    consentUpdatedAt: new Date().toISOString().slice(0, 10),
  };
  writeEnvelope(activeStorage, next);
  return next;
}

export function readGrievanceLocalData(storage = resolveStorage()) {
  const activeStorage = resolveStorage(storage);
  if (!activeStorage) return { ...EMPTY_ENVELOPE, notes: {} };
  const env = readEnvelope(activeStorage);
  if (!env.consentGranted) {
    return { ...EMPTY_ENVELOPE, notes: {} };
  }
  return env;
}

export function savePrivateOfficeNote(officeId, entry, storage = resolveStorage()) {
  const activeStorage = resolveStorage(storage);
  if (!activeStorage) {
    throw new Error('Local storage is unavailable in this browser.');
  }
  if (typeof officeId !== 'string' || !OFFICE_ID_RE.test(officeId)) {
    throw new Error('Select a valid office record before saving private follow-up notes.');
  }
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
    throw new Error('Invalid private note entry.');
  }

  const existing = readEnvelope(activeStorage);
  if (!existing.consentGranted) {
    throw new Error('Enable local browser storage consent first to save private notes on this device.');
  }

  const cleanedNote = sanitizePlainText(typeof entry.note === 'string' ? entry.note : '', {
    max: MAX_NOTE_LENGTH,
    multiline: true,
  });

  if (hasSensitivePersonalData(cleanedNote)) {
    throw new Error(
      'Do not enter Aadhaar, PAN, UDID numbers, phone numbers, email addresses, bank/IFSC, or case numbers in private notes.'
    );
  }

  const nextEntry = {
    followUpStatus: FOLLOW_UP_STATUSES.includes(entry.followUpStatus)
      ? entry.followUpStatus
      : 'reviewing_channel',
    note: cleanedNote,
    completedChecklist:
      entry.completedChecklist &&
      typeof entry.completedChecklist === 'object' &&
      !Array.isArray(entry.completedChecklist)
        ? Object.fromEntries(
            Object.entries(entry.completedChecklist).filter(
              ([k, done]) => typeof k === 'string' && typeof done === 'boolean'
            )
          )
        : {},
    updatedAt: new Date().toISOString().slice(0, 10),
  };

  const nextEnvelope = {
    ...existing,
    notes: {
      ...existing.notes,
      [officeId]: nextEntry,
    },
  };
  writeEnvelope(activeStorage, nextEnvelope);
  return nextEntry;
}

export function deletePrivateOfficeNote(officeId, storage = resolveStorage()) {
  const activeStorage = resolveStorage(storage);
  if (!activeStorage) {
    throw new Error('Local storage is unavailable in this browser.');
  }
  const existing = readEnvelope(activeStorage);
  const nextNotes = { ...existing.notes };
  delete nextNotes[officeId];
  const nextEnvelope = {
    ...existing,
    notes: nextNotes,
  };
  writeEnvelope(activeStorage, nextEnvelope);
  return nextNotes;
}

export function saveNeutralSummaryDraft(draft, storage = resolveStorage()) {
  const activeStorage = resolveStorage(storage);
  if (!activeStorage) {
    throw new Error('Local storage is unavailable in this browser.');
  }
  const existing = readEnvelope(activeStorage);
  if (!existing.consentGranted) {
    throw new Error('Enable local browser storage consent first to save your neutral summary draft.');
  }
  if (!draft || typeof draft !== 'object' || Array.isArray(draft)) {
    throw new Error('Invalid summary draft payload.');
  }

  const sanitized = sanitizeDraftObject(draft);
  const combined = [
    sanitized.subjectLine,
    sanitized.respondentOffice,
    sanitized.factsSummary,
    sanitized.accommodationRequested,
    sanitized.priorGroStep,
    ...(sanitized.enclosures || []),
  ].join('\n');

  if (hasSensitivePersonalData(combined)) {
    throw new Error(
      'Remove Aadhaar, PAN, UDID numbers, phone numbers, email addresses, bank/IFSC, or case numbers before saving locally.'
    );
  }

  const nextEnvelope = {
    ...existing,
    summaryDraft: sanitized,
  };
  writeEnvelope(activeStorage, nextEnvelope);
  return sanitized;
}

export function deleteNeutralSummaryDraft(storage = resolveStorage()) {
  const activeStorage = resolveStorage(storage);
  if (!activeStorage) {
    throw new Error('Local storage is unavailable in this browser.');
  }
  const existing = readEnvelope(activeStorage);
  const nextEnvelope = {
    ...existing,
    summaryDraft: null,
  };
  writeEnvelope(activeStorage, nextEnvelope);
}

export function deleteAllGrievanceLocalData(storage = resolveStorage()) {
  const activeStorage = resolveStorage(storage);
  if (!activeStorage) {
    throw new Error('Local storage is unavailable in this browser.');
  }
  activeStorage.removeItem(DISABILITY_GRIEVANCE_STORAGE_KEY);
}

export function exportGrievanceLocalDataPayload(storage = resolveStorage()) {
  const data = readGrievanceLocalData(storage);
  return {
    exportedAt: new Date().toISOString(),
    scope: 'browser-local-only',
    privacyNotice:
      'Contains only browser-local non-identifying notes and neutral summary draft fields. Never uploaded or placed in shareable URLs.',
    consentGranted: data.consentGranted,
    notes: data.notes,
    summaryDraft: data.summaryDraft,
  };
}
