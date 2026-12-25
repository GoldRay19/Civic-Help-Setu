/**
 * Local-only evidence validation, metadata stripping, and cross-user-isolated
 * draft persistence for the Public Toilet Audit Network (#4317).
 *
 * Reuses `stripImageMetadata` from `../utils/imageMetadataStripper.js`.
 * Raw evidence bytes NEVER leave the browser session or enter `localStorage`.
 */

import {
  ALLOWED_AUDIT_EVIDENCE_EXTENSIONS,
  ALLOWED_AUDIT_EVIDENCE_MIME_TYPES,
  MAX_AUDIT_EVIDENCE_BYTES,
  MAX_AUDIT_IMAGE_DIMENSION,
  TOILET_AUDIT_DRAFT_PREFIX,
  TOILET_AUDIT_DRAFT_SCHEMA_VERSION,
} from '../constants/toiletAuditSchema.js';
import { METADATA_REMOVAL_STATUS, stripImageMetadata } from '../utils/imageMetadataStripper.js';
import { sanitizePlainText } from '../utils/safeContent.js';

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-

export const VISIBLE_PIXEL_EXPOSURE_NOTE =
  'Metadata removal cannot hide visible details inside pixels (faces, nameplates, vehicle numbers, painted phone numbers, timestamps, or QR codes). Inspect images before sharing externally.';

export const PDF_METADATA_EXPOSURE_NOTE =
  'PDF author, creator, and timestamp metadata cannot be safely stripped in the browser. Review or redact PDF metadata before uploading to an official portal.';

const getExtension = (name) => {
  if (typeof name !== 'string') return '';
  const dot = name.lastIndexOf('.');
  return dot >= 0 ? name.slice(dot).toLowerCase() : '';
};

const hasPdfHeader = (bytes) => (
  bytes instanceof Uint8Array
  && bytes.length >= 5
  && PDF_MAGIC.every((b, idx) => bytes[idx] === b)
);

async function readFileBytes(file) {
  if (!file) return null;
  if (file instanceof Uint8Array) return file;
  if (file.bytes instanceof Uint8Array) return file.bytes;
  if (typeof file.arrayBuffer === 'function') {
    return new Uint8Array(await file.arrayBuffer());
  }
  return null;
}

export async function validateAndSanitizeEvidence(file, { stripper = stripImageMetadata } = {}) {
  if (!file) {
    return { ok: false, reason: 'No file selected.' };
  }

  const ext = getExtension(file.name);
  const mime = String(file.type || '').toLowerCase().trim();
  const size = typeof file.size === 'number' ? file.size : undefined;

  if (!ALLOWED_AUDIT_EVIDENCE_EXTENSIONS.includes(ext)) {
    return {
      ok: false,
      reason: `Unsupported file extension "${ext || 'none'}". Allowed: ${ALLOWED_AUDIT_EVIDENCE_EXTENSIONS.join(', ')}.`,
    };
  }

  if (!ALLOWED_AUDIT_EVIDENCE_MIME_TYPES.includes(mime)) {
    return {
      ok: false,
      reason: `Unsupported file type "${mime || 'unknown'}". Only JPEG, PNG, WebP, or PDF files are accepted.`,
    };
  }

  if (size !== undefined && size <= 0) {
    return { ok: false, reason: 'Selected file is empty.' };
  }

  if (size !== undefined && size > MAX_AUDIT_EVIDENCE_BYTES) {
    return {
      ok: false,
      reason: `File exceeds the ${Math.round(MAX_AUDIT_EVIDENCE_BYTES / (1024 * 1024))} MB limit.`,
    };
  }

  const isPdf = ext === '.pdf' || mime === 'application/pdf';
  if (isPdf) {
    if (ext !== '.pdf' || mime !== 'application/pdf') {
      return { ok: false, reason: 'File extension and MIME type mismatch for PDF upload.' };
    }
    const bytes = await readFileBytes(file);
    if (!bytes || !hasPdfHeader(bytes)) {
      return { ok: false, reason: 'File does not contain a valid PDF header (%PDF-) and was safely rejected.' };
    }
    if (bytes.length > MAX_AUDIT_EVIDENCE_BYTES) {
      return {
        ok: false,
        reason: `File exceeds the ${Math.round(MAX_AUDIT_EVIDENCE_BYTES / (1024 * 1024))} MB limit.`,
      };
    }

    return {
      ok: true,
      item: {
        id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        sanitizedName: 'sanitized-document.pdf',
        mimeType: 'application/pdf',
        byteLength: bytes.length,
        metadataStripped: false,
        metadataStatus: 'pdf_manual_check_required',
        removedSegments: [],
        metadataNotice: PDF_METADATA_EXPOSURE_NOTE,
        storageScope: 'local_memory_only',
      },
    };
  }

  const mimeMatchesExt = (
    (ext === '.png' && mime === 'image/png')
    || ((ext === '.jpg' || ext === '.jpeg') && mime === 'image/jpeg')
    || (ext === '.webp' && mime === 'image/webp')
  );
  if (!mimeMatchesExt) {
    return {
      ok: false,
      reason: 'File extension does not match declared image MIME type. File was safely rejected.',
    };
  }

  const stripped = await stripper(file);
  if (!stripped || !stripped.ok) {
    return {
      ok: false,
      reason: stripped?.reason || 'Could not safely validate or strip image metadata. File was not attached.',
    };
  }

  if (
    stripped.status !== METADATA_REMOVAL_STATUS.STRIPPED_VIA_CANVAS
    && stripped.status !== METADATA_REMOVAL_STATUS.STRIPPED_VIA_BINARY
  ) {
    return {
      ok: false,
      reason: 'Image metadata removal could not be confirmed. File was not attached.',
    };
  }

  if (
    (stripped.width && stripped.width > MAX_AUDIT_IMAGE_DIMENSION)
    || (stripped.height && stripped.height > MAX_AUDIT_IMAGE_DIMENSION)
  ) {
    return {
      ok: false,
      reason: `Image dimensions exceed ${MAX_AUDIT_IMAGE_DIMENSION}×${MAX_AUDIT_IMAGE_DIMENSION} px and were safely rejected.`,
    };
  }

  return {
    ok: true,
    item: {
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      sanitizedName: stripped.sanitizedFilename || 'sanitized-evidence.jpg',
      mimeType: stripped.mimeType || mime,
      byteLength: stripped.byteLength || 0,
      width: stripped.width || null,
      height: stripped.height || null,
      metadataStripped: true,
      metadataStatus: stripped.status,
      removedSegments: Array.isArray(stripped.removedSegments) ? stripped.removedSegments : [],
      metadataNotice: `${stripped.notice || 'Metadata stripped locally.'} ${VISIBLE_PIXEL_EXPOSURE_NOTE}`,
      storageScope: 'local_memory_only',
    },
  };
}

export function resolveDraftScope(userId = null) {
  if (typeof userId !== 'string' || !userId.trim()) return 'guest';
  return userId.trim().replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 64) || 'guest';
}

export function getDraftStorageKey(userId = null) {
  return `${TOILET_AUDIT_DRAFT_PREFIX}:${resolveDraftScope(userId)}`;
}

function getStorage(override = null) {
  if (override) return override;
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch {
    return null;
  }
  return null;
}

export function saveScopedDraft(userId, draft, { storage = null, now = new Date() } = {}) {
  const store = getStorage(storage);
  if (!store) return { ok: false, reason: 'Local browser storage is unavailable.' };

  const ownerScope = resolveDraftScope(userId);
  const storageKey = getDraftStorageKey(userId);
  const safeEvidence = Array.isArray(draft?.evidenceInventory)
    ? draft.evidenceInventory.map((ev) => ({
        id: sanitizePlainText(ev.id || '', { max: 40, multiline: false }),
        sanitizedName: sanitizePlainText(ev.sanitizedName || '', { max: 80, multiline: false }),
        mimeType: sanitizePlainText(ev.mimeType || '', { max: 60, multiline: false }),
        byteLength: Number(ev.byteLength) || 0,
        metadataStripped: Boolean(ev.metadataStripped),
        metadataStatus: sanitizePlainText(ev.metadataStatus || '', { max: 40, multiline: false }),
        metadataNotice: sanitizePlainText(ev.metadataNotice || '', { max: 400, multiline: false }),
        storageScope: 'local_memory_only',
      }))
    : [];

  const payload = {
    schemaVersion: TOILET_AUDIT_DRAFT_SCHEMA_VERSION,
    ownerScope,
    savedAt: (now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date()).toISOString(),
    selectedRecordId: sanitizePlainText(draft?.selectedRecordId || '', { max: 40, multiline: false }),
    issueCategory: sanitizePlainText(draft?.issueCategory || '', { max: 40, multiline: false }),
    observationDate: sanitizePlainText(draft?.observationDate || '', { max: 20, multiline: false }),
    checkedItems: Array.isArray(draft?.checkedItems)
      ? draft.checkedItems.filter((item) => typeof item === 'string').slice(0, 40)
      : [],
    observationNotes: sanitizePlainText(draft?.observationNotes || '', { max: 1200, multiline: true }),
    editableSummary: sanitizePlainText(draft?.editableSummary || '', { max: 4000, multiline: true }),
    evidenceInventory: safeEvidence,
  };

  try {
    store.setItem(storageKey, JSON.stringify(payload));
    return { ok: true, draft: payload, storageKey };
  } catch {
    return { ok: false, reason: 'Could not save draft (storage quota exceeded or blocked).' };
  }
}

export function loadScopedDraft(userId, { storage = null } = {}) {
  const store = getStorage(storage);
  if (!store) return { ok: true, draft: null };

  const expectedScope = resolveDraftScope(userId);
  const storageKey = getDraftStorageKey(userId);
  try {
    const raw = store.getItem(storageKey);
    if (!raw) return { ok: true, draft: null };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.ownerScope !== expectedScope) {
      return { ok: false, draft: null, reason: 'Draft scope mismatch rejected.' };
    }
    return { ok: true, draft: parsed };
  } catch {
    return { ok: false, draft: null, reason: 'Saved draft could not be parsed.' };
  }
}

export function clearScopedDraft(userId, { storage = null } = {}) {
  const store = getStorage(storage);
  if (!store) return false;
  try {
    store.removeItem(getDraftStorageKey(userId));
    return true;
  } catch {
    return false;
  }
}
