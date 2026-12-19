/**
 * @file pwdDisasterSupportStorage.js
 * @description Consent-gated, privacy-minimised browser-local storage for PwD emergency
 * preparedness checklists, accessible alert preferences, and private non-PII notes (#3744).
 *
 * - Registered in `STORAGE_INVENTORY_ALLOWLIST` under `chs_pwd_disaster_support_v1`
 *   with `consentRequired: true`.
 * - Every write passes through `safeStorageWrite()` and `hasSensitiveOrMedicalData()`.
 * - Rejects Aadhaar, PAN, UDID numbers, phone numbers, email addresses, home addresses,
 *   PIN codes, GPS coordinates, and medical diagnoses/prescriptions.
 * - Supports explicit opt-in/withdrawal, JSON export, and full deletion.
 */

import {
  ACCESSIBLE_ALERT_CHANNELS,
  PWD_PREPAREDNESS_CHECKLIST_ITEMS,
} from '../data/pwdDisasterSupportData.js';
import { sanitizePlainText } from '../utils/safeContent.js';
import { hasSensitiveOrMedicalData } from './pwdDisasterSupportService.js';
import { safeStorageWrite } from './sensitiveStorageGuardService.js';

export const PWD_DISASTER_STORAGE_KEY = 'chs_pwd_disaster_support_v1';
export const PWD_DISASTER_STORAGE_SCHEMA_VERSION = 1;
const MAX_NOTE_LENGTH = 600;

const VALID_CHECKLIST_IDS = new Set(PWD_PREPAREDNESS_CHECKLIST_ITEMS.map((item) => item.id));
const VALID_ALERT_CHANNEL_IDS = new Set(ACCESSIBLE_ALERT_CHANNELS.map((c) => c.id));

export const DEFAULT_ALERT_PREFERENCES = Object.freeze({
  channels: ['visual_high_contrast', 'captioned_plain_text'],
  plainLanguagePreferred: false,
  lowBandwidthPreferred: false,
});

export const EMPTY_PREPAREDNESS_STATE = Object.freeze({
  schemaVersion: PWD_DISASTER_STORAGE_SCHEMA_VERSION,
  consentGranted: false,
  completedChecklist: {},
  alertPreferences: DEFAULT_ALERT_PREFERENCES,
  privateNote: '',
  updatedAt: '',
});

function resolveStorage(customStorage) {
  if (customStorage !== undefined) return customStorage;
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function sanitizeChecklist(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = {};
  for (const [id, checked] of Object.entries(raw)) {
    if (VALID_CHECKLIST_IDS.has(id) && checked === true) {
      out[id] = true;
    }
  }
  return out;
}

function sanitizeAlertPreferences(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_ALERT_PREFERENCES, channels: [...DEFAULT_ALERT_PREFERENCES.channels] };
  }
  const channels = Array.isArray(raw.channels)
    ? [...new Set(raw.channels.filter((id) => VALID_ALERT_CHANNEL_IDS.has(id)))]
    : [...DEFAULT_ALERT_PREFERENCES.channels];
  return {
    channels,
    plainLanguagePreferred: raw.plainLanguagePreferred === true,
    lowBandwidthPreferred: raw.lowBandwidthPreferred === true,
  };
}

function readEnvelope(storage) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(PWD_DISASTER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getPwdStorageConsent(storage = resolveStorage()) {
  const env = readEnvelope(storage);
  return Boolean(env?.consentGranted);
}

export function setPwdStorageConsent(granted, initialState = {}, storage = resolveStorage()) {
  if (!storage) {
    return { consentGranted: false, persisted: false, state: { ...EMPTY_PREPAREDNESS_STATE } };
  }

  if (!granted) {
    try {
      storage.removeItem(PWD_DISASTER_STORAGE_KEY);
      return {
        consentGranted: false,
        persisted: true,
        state: {
          ...EMPTY_PREPAREDNESS_STATE,
          alertPreferences: sanitizeAlertPreferences(DEFAULT_ALERT_PREFERENCES),
        },
      };
    } catch {
      return { consentGranted: false, persisted: false, state: { ...EMPTY_PREPAREDNESS_STATE } };
    }
  }

  const rawNote = typeof initialState?.privateNote === 'string' ? initialState.privateNote : '';
  if (hasSensitiveOrMedicalData(rawNote)) {
    throw new Error(
      'Blocked for privacy: do not store Aadhaar, phone numbers, home addresses, PIN codes, GPS coordinates, or medical details locally.'
    );
  }

  const payload = {
    schemaVersion: PWD_DISASTER_STORAGE_SCHEMA_VERSION,
    consentGranted: true,
    completedChecklist: sanitizeChecklist(initialState?.completedChecklist),
    alertPreferences: sanitizeAlertPreferences(initialState?.alertPreferences),
    privateNote: sanitizePlainText(rawNote, { max: MAX_NOTE_LENGTH, multiline: true }),
    updatedAt: new Date().toISOString(),
  };

  const persisted = safeStorageWrite(PWD_DISASTER_STORAGE_KEY, payload, storage);
  return {
    consentGranted: persisted,
    persisted,
    state: payload,
  };
}

export function readPwdPreparednessState(storage = resolveStorage()) {
  const env = readEnvelope(storage);
  if (!env || env.consentGranted !== true) {
    return {
      ...EMPTY_PREPAREDNESS_STATE,
      alertPreferences: sanitizeAlertPreferences(DEFAULT_ALERT_PREFERENCES),
    };
  }

  return {
    schemaVersion: PWD_DISASTER_STORAGE_SCHEMA_VERSION,
    consentGranted: true,
    completedChecklist: sanitizeChecklist(env.completedChecklist),
    alertPreferences: sanitizeAlertPreferences(env.alertPreferences),
    privateNote: sanitizePlainText(typeof env.privateNote === 'string' ? env.privateNote : '', {
      max: MAX_NOTE_LENGTH,
      multiline: true,
    }),
    updatedAt: typeof env.updatedAt === 'string' ? env.updatedAt.slice(0, 32) : '',
  };
}

export function savePwdPreparednessState(entry, storage = resolveStorage()) {
  if (!storage) {
    throw new Error('Local storage is unavailable in this browser.');
  }
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
    throw new Error('Invalid preparedness data.');
  }

  const env = readEnvelope(storage);
  if (!env || env.consentGranted !== true) {
    throw new Error('Enable local-device storage consent before saving your preparedness checklist or notes.');
  }

  const rawNote = typeof entry.privateNote === 'string' ? entry.privateNote : '';
  if (hasSensitiveOrMedicalData(rawNote)) {
    throw new Error(
      'Blocked for privacy: do not store Aadhaar, UDID numbers, phone numbers, home addresses, PIN codes, GPS coordinates, or medical diagnoses in local notes.'
    );
  }

  const payload = {
    schemaVersion: PWD_DISASTER_STORAGE_SCHEMA_VERSION,
    consentGranted: true,
    completedChecklist: sanitizeChecklist(entry.completedChecklist),
    alertPreferences: sanitizeAlertPreferences(entry.alertPreferences),
    privateNote: sanitizePlainText(rawNote, { max: MAX_NOTE_LENGTH, multiline: true }),
    updatedAt: new Date().toISOString(),
  };

  const written = safeStorageWrite(PWD_DISASTER_STORAGE_KEY, payload, storage);
  if (!written) {
    throw new Error('Storage guard blocked saving local preparedness data.');
  }
  return payload;
}

export function deletePwdPreparednessData(storage = resolveStorage()) {
  if (!storage) return false;
  try {
    storage.removeItem(PWD_DISASTER_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

export function exportPwdPreparednessJson(inMemoryState = null, storage = resolveStorage()) {
  const persisted = readPwdPreparednessState(storage);
  const source = persisted.consentGranted
    ? persisted
    : {
        schemaVersion: PWD_DISASTER_STORAGE_SCHEMA_VERSION,
        consentGranted: false,
        completedChecklist: sanitizeChecklist(inMemoryState?.completedChecklist),
        alertPreferences: sanitizeAlertPreferences(inMemoryState?.alertPreferences),
        privateNote: sanitizePlainText(
          typeof inMemoryState?.privateNote === 'string' ? inMemoryState.privateNote : '',
          { max: MAX_NOTE_LENGTH, multiline: true }
        ),
        updatedAt: '',
      };

  if (hasSensitiveOrMedicalData(source.privateNote)) {
    source.privateNote = '[REDACTED_FOR_PRIVACY]';
  }

  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      privacyNotice:
        'Local-only PwD disaster preparedness export. Contains no home location, medical diagnosis, or government ID numbers. Do not publish publicly.',
      data: source,
    },
    null,
    2
  );
}
