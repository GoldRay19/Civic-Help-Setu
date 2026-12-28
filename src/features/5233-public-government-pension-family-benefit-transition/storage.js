/**
 * Consent-gated browser-local storage, upload sanitization (EXIF/GPS & PNG chunk
 * stripping, magic-byte validation), personal reminders, and redacted JSON
 * backup export/import for Issue #5233.
 *
 * Registered under `chs_pension_family_transition_v1` in STORAGE_INVENTORY_ALLOWLIST.
 */

import { inspectStorageWrite } from '../../services/sensitiveStorageGuardService.js';
import {
  EVIDENCE_POLICY,
  detectSensitiveData,
  redactIdentifiersForExport,
  sanitizeText,
} from './catalog.js';
import { isValidCalendarDate, todayUtc } from './model.js';

export const STORAGE_KEY = 'chs_pension_family_transition_v1';
export const STORAGE_SCHEMA_VERSION = 1;

function scopeSuffix(userId) {
  const clean = sanitizeText(userId || '', 64).replace(/[^a-zA-Z0-9_-]/g, '');
  return clean ? `:${clean}` : ':guest';
}

function getDefaultDrafts() {
  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    consentGranted: false,
    updatedAt: null,
    selectedRecordId: '',
    checkedDocumentsByRecord: {},
    followUpHistoryByRecord: {},
    remindersByRecord: {},
    privateNotesByRecord: {},
    evidenceInventoryByRecord: {},
  };
}

export function loadWorkspaceState(userId = null, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return getDefaultDrafts();
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultDrafts();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return getDefaultDrafts();
    const scoped = parsed.scopes?.[scopeSuffix(userId)];
    if (!scoped || typeof scoped !== 'object') return getDefaultDrafts();
    return { ...getDefaultDrafts(), ...scoped };
  } catch {
    return getDefaultDrafts();
  }
}

export function saveWorkspaceState(state, userId = null, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage || !state?.consentGranted) return { saved: false, reason: 'Consent not granted or storage unavailable.' };
  const payloadToScan = JSON.stringify(state);
  const pii = detectSensitiveData(payloadToScan);
  if (pii.length > 0) {
    return { saved: false, reason: `Blocked sensitive data from local storage (${pii.join(', ')}).` };
  }

  let existingEnvelope = { schemaVersion: STORAGE_SCHEMA_VERSION, scopes: {} };
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && parsed.scopes) {
        existingEnvelope = parsed;
      }
    }
  } catch {
    existingEnvelope = { schemaVersion: STORAGE_SCHEMA_VERSION, scopes: {} };
  }

  const nextEnvelope = {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    scopes: {
      ...(existingEnvelope.scopes || {}),
      [scopeSuffix(userId)]: {
        ...getDefaultDrafts(),
        ...state,
        schemaVersion: STORAGE_SCHEMA_VERSION,
        updatedAt: new Date().toISOString(),
      },
    },
  };

  const guard = inspectStorageWrite(STORAGE_KEY, nextEnvelope, 'localStorage');
  if (!guard.allowed) {
    return { saved: false, reason: guard.reason };
  }

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(nextEnvelope));
    return { saved: true };
  } catch {
    return { saved: false, reason: 'Browser storage quota exceeded or blocked.' };
  }
}

export function clearWorkspaceState(userId = null, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return false;
  try {
    if (userId === '*') {
      storage.removeItem(STORAGE_KEY);
      return true;
    }
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return true;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.scopes) {
      delete parsed.scopes[scopeSuffix(userId)];
      if (Object.keys(parsed.scopes).length === 0) {
        storage.removeItem(STORAGE_KEY);
      } else {
        storage.setItem(STORAGE_KEY, JSON.stringify(parsed));
      }
    }
    return true;
  } catch {
    return false;
  }
}

export function createUserReminder({ date, note = '' } = {}, nowDate = todayUtc()) {
  if (!isValidCalendarDate(date)) {
    throw new Error('Reminder date must be a real YYYY-MM-DD calendar date.');
  }
  const cleanNote = sanitizeText(note, 180);
  const pii = detectSensitiveData(cleanNote);
  if (pii.length > 0) {
    throw new Error(`Reminder note blocked for privacy (${pii.join(', ')}).`);
  }
  return {
    id: `REM-${Date.now().toString(36).toUpperCase()}`,
    date,
    note: cleanNote,
    isOfficialDeadline: false,
    sourceLabel: 'User-Entered Personal Reminder (Not an Official Deadline)',
    isDueOrPast: date <= nowDate,
    createdAt: todayUtc(),
  };
}

/**
 * Strips EXIF / APP / COM metadata segments from JPEG bytes locally.
 */
export function stripJpegMetadataBytes(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 4) return bytes;
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return bytes;
  const out = [0xff, 0xd8];
  let i = 2;
  while (i < bytes.length - 1) {
    if (bytes[i] !== 0xff) break;
    const marker = bytes[i + 1];
    if (marker === 0xda) {
      for (let j = i; j < bytes.length; j += 1) out.push(bytes[j]);
      return new Uint8Array(out);
    }
    if (marker === 0xd9) {
      out.push(0xff, 0xd9);
      return new Uint8Array(out);
    }
    if (i + 3 >= bytes.length) break;
    const segLen = (bytes[i + 2] << 8) | bytes[i + 3];
    if (segLen < 2 || i + 2 + segLen > bytes.length) break;
    const isAppOrComment = (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;
    if (!isAppOrComment) {
      for (let j = i; j < i + 2 + segLen; j += 1) out.push(bytes[j]);
    }
    i += 2 + segLen;
  }
  return new Uint8Array(out);
}

/**
 * Strips ancillary metadata chunks (tEXt, zTXt, iTXt, eXIf, tIME) from PNG bytes locally.
 */
export function stripPngMetadataBytes(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 16) return bytes;
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < 8; i += 1) {
    if (bytes[i] !== sig[i]) return bytes;
  }
  const dropTypes = new Set(['tEXt', 'zTXt', 'iTXt', 'eXIf', 'tIME']);
  const out = [...sig];
  let offset = 8;
  while (offset + 12 <= bytes.length) {
    const len =
      ((bytes[offset] << 24) >>> 0) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3];
    const type = String.fromCharCode(
      bytes[offset + 4],
      bytes[offset + 5],
      bytes[offset + 6],
      bytes[offset + 7]
    );
    const chunkTotal = 12 + len;
    if (offset + chunkTotal > bytes.length) break;
    if (!dropTypes.has(type)) {
      for (let j = offset; j < offset + chunkTotal; j += 1) out.push(bytes[j]);
    }
    offset += chunkTotal;
    if (type === 'IEND') break;
  }
  return new Uint8Array(out);
}

function detectMagicMime(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 4) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) return 'application/pdf';
  if (
    bytes.length >= 12 &&
    String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) === 'RIFF' &&
    String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]) === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

export function validateEvidenceUpload({ name = '', type = '', size = 0, bytes = null, category = 'death_certificate' } = {}) {
  const cleanName = sanitizeText(String(name || ''), 120);
  const lower = cleanName.toLowerCase();

  for (const blocked of EVIDENCE_POLICY.blockedExtensions) {
    if (lower.endsWith(blocked)) {
      return { valid: false, error: `Blocked unsafe file extension (${blocked}). Allowed: JPG, PNG, WEBP, PDF.` };
    }
  }
  if (!EVIDENCE_POLICY.allowedExtensions.some((ext) => lower.endsWith(ext))) {
    return { valid: false, error: 'Unsupported file extension. Use JPG, PNG, WEBP, or PDF.' };
  }
  if (!EVIDENCE_POLICY.allowedMimeTypes.includes(type)) {
    return { valid: false, error: `Unsupported MIME type "${type || 'unknown'}".` };
  }
  if (!Number.isFinite(size) || size <= 0) {
    return { valid: false, error: 'File appears empty.' };
  }
  if (size > EVIDENCE_POLICY.maxSizeBytes) {
    return { valid: false, error: 'File exceeds 5 MB maximum limit.' };
  }
  const namePii = detectSensitiveData(cleanName);
  if (namePii.length > 0) {
    return { valid: false, error: `Rename file before attaching: filename contains sensitive pattern (${namePii.join(', ')}).` };
  }

  let metadataStripped = false;
  let cleanedBytes = bytes;
  if (bytes instanceof Uint8Array && bytes.length > 0) {
    const detected = detectMagicMime(bytes);
    if (!detected || detected !== type) {
      return { valid: false, error: `File signature mismatch: declared ${type}, detected ${detected || 'unknown'}.` };
    }
    if (detected === 'image/jpeg') {
      cleanedBytes = stripJpegMetadataBytes(bytes);
      metadataStripped = cleanedBytes.length < bytes.length;
    } else if (detected === 'image/png') {
      cleanedBytes = stripPngMetadataBytes(bytes);
      metadataStripped = cleanedBytes.length < bytes.length;
    }
  }

  return {
    valid: true,
    cleanedBytes,
    metadataStripped,
    metadataItem: {
      id: `EVD-${Date.now().toString(36).toUpperCase()}`,
      category: sanitizeText(category, 60),
      displayLabel: `${sanitizeText(category, 40)} (${type.split('/')[1].toUpperCase()}, ${Math.max(1, Math.round(size / 1024))} KB)`,
      mimeType: type,
      sizeBytes: size,
      metadataStripped,
      keptPrivateOnDevice: true,
      uploadedToServer: false,
      checkedDate: todayUtc(),
    },
  };
}

export function buildStateJsonExport(state) {
  const sanitized = {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    privateScope: 'device-local-redacted',
    checkedDocumentsByRecord: state?.checkedDocumentsByRecord || {},
    followUpHistoryByRecord: state?.followUpHistoryByRecord || {},
    remindersByRecord: state?.remindersByRecord || {},
    evidenceInventoryByRecord: state?.evidenceInventoryByRecord || {},
    // Private notes are excluded or stripped to prevent unintended PII propagation
    privateNotesExcluded: true,
  };
  return redactIdentifiersForExport(JSON.stringify(sanitized, null, 2));
}

export function parseStateJsonImport(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { valid: false, error: 'Backup JSON is empty.' };
  }
  const pii = detectSensitiveData(rawText);
  if (pii.length > 0) {
    return { valid: false, error: `Import rejected: sensitive identifiers detected (${pii.join(', ')}).` };
  }
  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== STORAGE_SCHEMA_VERSION) {
      return { valid: false, error: 'Unsupported or invalid backup schemaVersion.' };
    }
    return {
      valid: true,
      patch: {
        checkedDocumentsByRecord: parsed.checkedDocumentsByRecord || {},
        followUpHistoryByRecord: parsed.followUpHistoryByRecord || {},
        remindersByRecord: parsed.remindersByRecord || {},
        evidenceInventoryByRecord: parsed.evidenceInventoryByRecord || {},
      },
    };
  } catch {
    return { valid: false, error: 'Invalid JSON syntax in backup payload.' };
  }
}
