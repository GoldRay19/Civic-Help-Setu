/**
 * Browser-side evidence validation, best-effort image metadata stripping,
 * user-scoped local draft storage, and source-preserving checklist exports (#4306).
 *
 * Security & privacy invariants:
 *  - Validates extension, MIME type, file size, magic bytes, and PNG IHDR dimensions.
 *  - Redraws raster images onto a clean canvas to remove EXIF/GPS/camera metadata where supported.
 *  - Explicitly sets `metadataStripped: false` for PDFs or unsupported runtimes.
 *  - Scopes localStorage keys by authenticated user ID (or "guest") to prevent cross-user leakage.
 */

import {
  EVIDENCE_POLICY,
  PRIVACY_AND_BOUNDARY_NOTICES,
  STORMWATER_DRAFT_SCHEMA_VERSION,
  STORMWATER_DRAFT_STORAGE_PREFIX,
} from '../constants/stormwaterAccountability.js';
import { validateEvidenceMetadata } from './stormwaterAccountabilityEngine.js';
import { sanitizePlainText } from '../utils/safeContent.js';

export function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function matchesMagicBytes(bytes, mimeType) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 12) return false;

  if (mimeType === 'image/jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (mimeType === 'image/webp') {
    const riff = bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46;
    const webp = bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
    return riff && webp;
  }
  if (mimeType === 'application/pdf') {
    return bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d;
  }
  return false;
}

export function checkPngDimensions(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 24) {
    return { ok: false, error: 'PNG file header is truncated.' };
  }
  const ihdr = bytes[12] === 0x49 && bytes[13] === 0x48 && bytes[14] === 0x44 && bytes[15] === 0x52;
  if (!ihdr) return { ok: false, error: 'PNG file is missing a valid IHDR header.' };
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint32(16, false);
  const height = view.getUint32(20, false);
  if (
    width < 1 ||
    height < 1 ||
    width > EVIDENCE_POLICY.maxImageDimensionPx ||
    height > EVIDENCE_POLICY.maxImageDimensionPx
  ) {
    return {
      ok: false,
      error: `PNG dimensions must be between 1×1 and ${EVIDENCE_POLICY.maxImageDimensionPx}×${EVIDENCE_POLICY.maxImageDimensionPx} pixels.`,
    };
  }
  return { ok: true, width, height };
}

async function stripRasterMetadata(file) {
  if (
    typeof document === 'undefined' ||
    typeof createImageBitmap !== 'function' ||
    typeof HTMLCanvasElement === 'undefined'
  ) {
    return {
      metadataStripped: false,
      note: 'Metadata could not be stripped automatically in this environment; inspect before sharing externally.',
      previewUrl: null,
    };
  }

  let bitmap = null;
  try {
    bitmap = await createImageBitmap(file);
    if (
      bitmap.width > EVIDENCE_POLICY.maxImageDimensionPx ||
      bitmap.height > EVIDENCE_POLICY.maxImageDimensionPx
    ) {
      return {
        rejected: true,
        error: `Image dimensions exceed ${EVIDENCE_POLICY.maxImageDimensionPx}px safety limit.`,
      };
    }

    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return {
        metadataStripped: false,
        note: 'Canvas rendering unavailable; metadata was NOT stripped.',
        previewUrl: null,
      };
    }
    ctx.drawImage(bitmap, 0, 0);

    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.9)
    );
    if (!blob) {
      return {
        metadataStripped: false,
        note: 'Image re-encoding unavailable; metadata was NOT stripped.',
        previewUrl: null,
      };
    }

    return {
      metadataStripped: true,
      note: 'Image redrawn locally to remove EXIF/GPS/camera metadata. Faces, plates, and visible text remain.',
      strippedSize: blob.size,
      previewUrl: typeof URL !== 'undefined' && URL.createObjectURL ? URL.createObjectURL(blob) : null,
    };
  } catch {
    return {
      metadataStripped: false,
      note: 'Could not decode image for metadata stripping; inspect the original file manually.',
      previewUrl: null,
    };
  } finally {
    if (bitmap && typeof bitmap.close === 'function') bitmap.close();
  }
}

export async function processEvidenceFile(file, { category = 'waterlogging_photo', existingCount = 0 } = {}) {
  if (!file) {
    return { ok: false, errors: ['No file selected.'] };
  }

  const meta = validateEvidenceMetadata({
    name: file.name,
    mimeType: file.type,
    size: file.size,
    existingCount,
  });

  if (!meta.valid) {
    return { ok: false, errors: meta.errors };
  }

  let bytes;
  try {
    const buffer = await file.arrayBuffer();
    bytes = new Uint8Array(buffer.slice(0, 64));
  } catch {
    return { ok: false, errors: ['Could not read file contents safely.'] };
  }

  if (!matchesMagicBytes(bytes, file.type)) {
    return {
      ok: false,
      errors: ['File content signature does not match its declared type. Renamed or corrupted files are rejected.'],
    };
  }

  if (file.type === 'image/png') {
    const dim = checkPngDimensions(bytes);
    if (!dim.ok) return { ok: false, errors: [dim.error] };
  }

  let metadataStripped = false;
  let privacyNote = 'PDF metadata cannot be stripped automatically in the browser. Inspect document properties and visible details before sharing externally.';
  let cleanedSize = file.size;
  let previewUrl = null;

  if (file.type.startsWith('image/')) {
    const stripped = await stripRasterMetadata(file);
    if (stripped.rejected) {
      return { ok: false, errors: [stripped.error] };
    }
    metadataStripped = stripped.metadataStripped;
    privacyNote = stripped.note;
    cleanedSize = stripped.strippedSize ?? file.size;
    previewUrl = stripped.previewUrl;
  }

  return {
    ok: true,
    item: {
      id: `EV-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`.toUpperCase(),
      name: meta.sanitizedName,
      mimeType: file.type,
      originalSize: file.size,
      cleanedSize,
      category,
      metadataStripped,
      privacyNote,
      previewUrl,
      addedAt: new Date().toISOString(),
    },
  };
}

export function getScopedDraftStorageKey(userId) {
  const scope = typeof userId === 'string' && userId.trim()
    ? sanitizePlainText(userId.trim(), { max: 80, multiline: false }).replace(/[^a-zA-Z0-9_-]/g, '_')
    : 'guest';
  return `${STORMWATER_DRAFT_STORAGE_PREFIX}:${scope}`;
}

export function loadScopedDraft(userId, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(getScopedDraftStorageKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.schemaVersion !== STORMWATER_DRAFT_SCHEMA_VERSION) return null;
    return parsed.data || null;
  } catch {
    return null;
  }
}

export function saveScopedDraft(userId, data, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return { saved: false, reason: 'Local storage unavailable.' };
  try {
    const payload = {
      schemaVersion: STORMWATER_DRAFT_SCHEMA_VERSION,
      savedAt: new Date().toISOString(),
      data,
    };
    storage.setItem(getScopedDraftStorageKey(userId), JSON.stringify(payload));
    return { saved: true, savedAt: payload.savedAt };
  } catch {
    return { saved: false, reason: 'Storage quota exceeded or blocked by browser settings.' };
  }
}

export function clearScopedDraft(userId, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return;
  try {
    storage.removeItem(getScopedDraftStorageKey(userId));
  } catch {
    // Ignore storage removal errors in restricted environments.
  }
}

/**
 * Generates downloadable plain-text checklist content preserving full source context.
 */
export function formatChecklistExport({ summaryText = '', checklistItems = [], checkedIds = [], sourceRecords = [] } = {}) {
  const lines = [
    summaryText.trim(),
    '',
    'CHECKLIST PROGRESS',
    ...checklistItems.map((item) => {
      const done = checkedIds.includes(item.id);
      return `${done ? '[x]' : '[ ]'} (${item.group}) ${item.label}`;
    }),
    '',
    'SOURCE PROVENANCE SNAPSHOT',
  ];

  if (sourceRecords.length === 0) {
    lines.push('- No specific catalog records selected.');
  } else {
    sourceRecords.forEach((src) => {
      lines.push(
        `- ${src.id}: ${src.title} | Issuing authority: ${src.issuingAuthority} | State: ${src.jurisdiction?.state || 'Unknown'} | Publication date: ${src.publicationDate || 'Not confirmed'} | Last verified: ${src.lastVerifiedDate || 'Not confirmed'} | URL: ${src.url}`
      );
    });
  }

  lines.push('', 'NOTES', `- ${PRIVACY_AND_BOUNDARY_NOTICES.translationNotice}`);
  return lines.join('\n');
}
