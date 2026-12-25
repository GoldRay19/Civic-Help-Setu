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
  TOILET_AUDIT_DRAFT_SCHEMA_VERSION,
  TOILET_AUDIT_DRAFT_STORAGE_PREFIX,
} from '../constants/toiletAuditNetwork.js';
import { stripImageMetadata, METADATA_REMOVAL_STATUS } from '../utils/imageMetadataStripper.js';
import { sanitizePlainText } from '../utils/safeContent.js';

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-

export const VISIBLE_PIXEL_EXPOSURE_NOTE =
  'Metadata removal cannot hide visible content inside pixels (faces, nameplates, vehicle numbers, painted phone numbers, timestamps, or QR codes). Inspect images before sharing externally.';

export const PDF_METADATA_EXPOSURE_NOTE =
  'PDF author, creator, and timestamp metadata cannot be stripped safely inside the browser. Review or redact PDF metadata before uploading to an official portal.';

const getExtension = (name) => {
  if (typeof name !== 'string') return '';
  const dot = name.lastIndexOf('.');
  return dot >= 0 ? name.slice(dot).toLowerCase() : '';
};

const isPdfBytes = (bytes) => (
  bytes instanceof Uint8Array
  && bytes.length >= 5
  && PDF_MAGIC.every((b, idx) => bytes[idx] === b)
);

async function readBytes(file) {
  if (!file) return null;
  if (file instanceof Uint8Array) return file;
  if (file.bytes instanceof Uint8Array) return file.bytes;
  if (typeof file.arrayBuffer === 'function') {
    return new Uint8Array(await file.arrayBuffer());
  }
  return null;
}

/**
 * Validates file extension, MIME type, size, magic bytes, and (for images)
 * strips unnecessary EXIF/GPS/XMP/IPTC/ICC metadata via `stripImageMetadata`.
 */
export async function validateAndSanitizeAuditEvidence(file, { stripper = stripImageMetadata } = {}) {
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

  const isPdf = mime === 'application/pdf' || ext === '.pdf';
  if (isPdf) {
    if (ext !== '.pdf' || mime !== 'application/pdf') {
      return { ok: false, reason: 'File extension and MIME type mismatch for PDF upload.' };
    }
    const bytes = await readBytes(file);
    if (!bytes || !isPdfBytes(bytes)) {
      return { ok: false, reason: 'File does not have a valid PDF header (%PDF-) and was safely rejected.' };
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

  // Image extension must not mismatch MIME (e.g., .pdf renamed to image/jpeg is already blocked above)
  if ((ext === '.png' && mime !== 'image/png') || ((ext === '.jpg' || ext === '.jpeg') && mime !== 'image/jpeg') || (ext === '.webp' && mime !== 'image/webp')) {
    return {
      ok: false,
      reason: 'File extension does not match its declared image MIME type. File was safely rejected.',
    };
  }

  const stripped = await stripper(file);
  if (!stripped || !stripped.ok) {
    return {
      ok: false,
      reason: stripped?.reason || 'Could not safely validate or strip metadata from this image. File was rejected.',
    };
  }

  if (
    stripped.status !== METADATA_REMOVAL_STATUS.STRIPPED_VIA_CANVAS
    && stripped.status !== METADATA_REMOVAL_STATUS.STRIPPED_VIA_BINARY
  ) {
    return {
      ok: false,
      reason: 'Metadata removal could not be completed safely; raw image was rejected.',
    };
  }

  if (
    (Number.isFinite(stripped.width) && stripped.width > MAX_AUDIT_IMAGE_DIMENSION)
    || (Number.isFinite(stripped.height) && stripped.height > MAX_AUDIT_IMAGE_DIMENSION)
  ) {
    return {
      ok: false,
      reason: `Image dimensions exceed ${MAX_AUDIT_IMAGE_DIMENSION}x${MAX_AUDIT_IMAGE_DIMENSION} px and were safely rejected.`,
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

/**
 * Resolves a deterministic, isolated browser storage scope key per user account.
 * Prevents cross-user reads/writes on shared browsers.
 */
export function resolveDraftScope(userId = null) {
  if (typeof userId !== 'string' || !userId.trim()) return 'guest';
  return userId.trim().replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 64) || 'guest';
}

export function getDraftStorageKey(userId = null) {
  return `${TOILET_AUDIT_DRAFT_STORAGE_PREFIX}:${resolveDraftScope(userId)}`;
}

const getStorage = (storageOverride = null) => {
  if (storageOverride) return storageOverride;
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch {
    return null;
  }
  return null;
};

/**
 * Saves an account-scoped audit checklist draft without requiring login.
 * Never persists raw image bytes — only non-binary evidence inventory metadata.
 */
export function saveScopedAuditDraft(userId, draft, { storage = null, now = new Date() } = {}) {
  const store = getStorage(storage);
  if (!store) return { ok: false, reason: 'Local browser storage is unavailable.' };

  const scope = resolveDraftScope(userId);
  const key = getDraftStorageKey(userId);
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
    ownerScope: scope,
    savedAt: (now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date()).toISOString(),
    selectedRecordId: sanitizePlainText(draft?.selectedRecordId || '', { max: 40, multiline: false }),
    issueCategory: sanitizePlainText(draft?.issueCategory || '', { max: 40, multiline: false }),
    observationDate: sanitizePlainText(draft?.observationDate || '', { max: 20, multiline: false }),
    checkedItems: Array.isArray(draft?.checkedItems) ? draft.checkedItems.filter((i) => typeof i === 'string').slice(0, 40) : [],
    observationNotes: sanitizePlainText(draft?.observationNotes || '', { max: 1200, multiline: true }),
    editableSummary: sanitizePlainText(draft?.editableSummary || '', { max: 4000, multiline: true }),
    evidenceInventory: safeEvidence,
  };

  try {
    store.setItem(key, JSON.stringify(payload));
    return { ok: true, draft: payload, storageKey: key };
  } catch {
    return { ok: false, reason: 'Could not save draft (browser storage quota exceeded or blocked).' };
  }
}

/**
 * Loads only the draft owned by `userId` (or `guest`). Refuses mismatched ownerScope.
 */
export function loadScopedAuditDraft(userId, { storage = null } = {}) {
  const store = getStorage(storage);
  if (!store) return { ok: true, draft: null };

  const expectedScope = resolveDraftScope(userId);
  const key = getDraftStorageKey(userId);
  try {
    const raw = store.getItem(key);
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

export function clearScopedAuditDraft(userId, { storage = null } = {}) {
  const store = getStorage(storage);
  if (!store) return false;
  try {
    store.removeItem(getDraftStorageKey(userId));
    return true;
  } catch {
    return false;
  }
}
