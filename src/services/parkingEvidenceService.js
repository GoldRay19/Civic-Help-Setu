/**
 * Browser-side evidence validation, metadata stripping, scoped private draft storage,
 * and safe checklist export helpers for the Municipal Parking Fee Dispute Assistant (#4318).
 *
 * Security & privacy design:
 *  - Files are validated by extension, MIME type, size limit, AND magic-byte signature.
 *  - Images (JPEG/PNG/WebP) are decoded and re-drawn onto a clean canvas to remove EXIF/GPS/camera
 *    metadata where supported by the browser runtime.
 *  - PDF metadata cannot be safely stripped client-side; those items are explicitly flagged.
 *  - Drafts are scoped per authenticated user ID (or "guest" for unauthenticated local use) to
 *    prevent accidental cross-user leakage on a shared browser profile.
 */

import {
  EVIDENCE_POLICY,
  PARKING_DRAFT_SCHEMA_VERSION,
  PARKING_DRAFT_STORAGE_PREFIX,
  PRIVACY_AND_BOUNDARY_NOTICES,
} from '../constants/parkingDispute.js';
import {
  redactSensitiveText,
  scanForSensitiveInput,
  validateEvidenceMetadata,
} from './parkingDisputeEngine.js';
import { inspectStorageWrite } from './sensitiveStorageGuardService.js';
import {
  stripJpegMetadataBytes,
  stripPngMetadataBytes,
} from '../utils/imageMetadataStripper.js';
import { sanitizePlainText } from '../utils/safeContent.js';

export function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Checks the leading binary signature (magic bytes) to reject renamed or spoofed files.
 */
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
    const riff =
      bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46;
    const webp =
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
    return riff && webp;
  }
  if (mimeType === 'application/pdf') {
    return (
      bytes[0] === 0x25 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x44 &&
      bytes[3] === 0x46 &&
      bytes[4] === 0x2d
    );
  }
  return false;
}

/**
 * Reads PNG IHDR width/height safely before decoding to defend against decompression bombs.
 */
function checkPngDimensions(bytes) {
  if (bytes.length < 24) return { ok: false, error: 'PNG file header is truncated.' };
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const ihdr =
    bytes[12] === 0x49 && bytes[13] === 0x48 && bytes[14] === 0x44 && bytes[15] === 0x52;
  if (!ihdr) return { ok: false, error: 'PNG file is missing a valid IHDR header.' };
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

function looksLikeActiveScriptPayload(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length === 0) return false;
  const head = new TextDecoder('utf-8', { fatal: false })
    .decode(bytes.subarray(0, Math.min(bytes.length, 256)))
    .trimStart()
    .toLowerCase();
  return (
    head.startsWith('<svg') ||
    head.startsWith('<?xml') ||
    head.startsWith('<!doctype') ||
    head.startsWith('<html') ||
    head.startsWith('<script')
  );
}

async function readAllBytes(file) {
  if (typeof file?.arrayBuffer === 'function') {
    return new Uint8Array(await file.arrayBuffer());
  }
  if (typeof file?.slice === 'function') {
    return new Uint8Array(await file.slice(0, file.size || EVIDENCE_POLICY.maxBytes).arrayBuffer());
  }
  return null;
}

/**
 * Best-effort local metadata stripping: uses clean canvas redraw when available,
 * falling back to deterministic binary JPEG/PNG segment stripping from imageMetadataStripper.js.
 * Never claims metadataStripped=true unless stripping actually succeeded.
 */
async function stripRasterMetadata(file) {
  if (
    typeof document !== 'undefined' &&
    typeof createImageBitmap === 'function' &&
    typeof HTMLCanvasElement !== 'undefined'
  ) {
    let bitmap = null;
    try {
      bitmap = await createImageBitmap(file);
      if (
        bitmap.width > EVIDENCE_POLICY.maxImageDimensionPx ||
        bitmap.height > EVIDENCE_POLICY.maxImageDimensionPx
      ) {
        return {
          rejected: true,
          error: `Image dimensions (${bitmap.width}×${bitmap.height}) exceed the ${EVIDENCE_POLICY.maxImageDimensionPx}px safety cap.`,
        };
      }
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(bitmap, 0, 0);
        const outType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const previewUrl = canvas.toDataURL(outType, 0.9);
        return {
          metadataStripped: true,
          strippedVia: 'canvas_redraw',
          note: 'EXIF/GPS/camera tags removed via local canvas re-encoding. Visible pixels (plates, faces, QR codes, text timestamps) remain.',
          previewUrl,
        };
      }
    } catch {
      // Fall through to binary metadata stripping for JPEG/PNG
    } finally {
      if (bitmap && typeof bitmap.close === 'function') {
        bitmap.close();
      }
    }
  }

  // Binary fallback using shared imageMetadataStripper utility (works without canvas)
  try {
    const fullBytes = await readAllBytes(file);
    if (fullBytes && fullBytes.length > 0) {
      if (file.type === 'image/jpeg') {
        const stripped = stripJpegMetadataBytes(fullBytes);
        if (stripped.ok) {
          return {
            metadataStripped: true,
            strippedVia: 'binary_strip',
            note: `EXIF/APP/COM metadata segments stripped locally (${stripped.removedSegments.length} removed). Visible pixels (plates, faces, QR codes, text timestamps) remain.`,
            previewUrl: null,
          };
        }
      } else if (file.type === 'image/png') {
        const stripped = stripPngMetadataBytes(fullBytes);
        if (stripped.ok) {
          return {
            metadataStripped: true,
            strippedVia: 'binary_strip',
            note: `PNG non-display metadata chunks stripped locally (${stripped.removedSegments.length} removed). Visible pixels (plates, faces, QR codes, text timestamps) remain.`,
            previewUrl: null,
          };
        }
      }
    }
  } catch {
    // Fall through to honest not-stripped status
  }

  return {
    metadataStripped: false,
    strippedVia: 'none',
    note: 'Metadata could not be stripped automatically in this browser environment; inspect the image before sharing externally.',
    previewUrl: null,
  };
}

/**
 * Validates and prepares a private local evidence inventory record from a browser File.
 * Rejects unsupported extensions, MIME types, extension/MIME mismatches, active scripts,
 * oversized files, and mismatched magic bytes.
 */
export async function validateAndPrepareEvidenceFile(file) {
  const metaCheck = validateEvidenceMetadata(file);
  if (!metaCheck.valid) {
    return { ok: false, errors: metaCheck.errors };
  }

  const lowerName = String(file.name || '').toLowerCase();
  if (
    (lowerName.endsWith('.pdf') && file.type !== 'application/pdf') ||
    (!lowerName.endsWith('.pdf') && file.type === 'application/pdf')
  ) {
    return {
      ok: false,
      errors: ['File extension and declared MIME type do not match.'],
    };
  }

  let headerBytes;
  try {
    const slice = file.slice(0, 256);
    const buffer = await slice.arrayBuffer();
    headerBytes = new Uint8Array(buffer);
  } catch {
    return { ok: false, errors: ['Unable to read file signature for safety verification.'] };
  }

  if (looksLikeActiveScriptPayload(headerBytes)) {
    return {
      ok: false,
      errors: ['Active SVG, XML, or HTML script payloads do not match a valid image or document and are rejected for safety.'],
    };
  }

  if (!matchesMagicBytes(headerBytes, file.type)) {
    return {
      ok: false,
      errors: ['File contents do not match the declared file type. Renamed or unsupported files are rejected.'],
    };
  }

  if (file.type === 'image/png') {
    const dimCheck = checkPngDimensions(headerBytes);
    if (!dimCheck.ok) {
      return { ok: false, errors: [dimCheck.error] };
    }
  }

  const safeName = sanitizePlainText(file.name || 'evidence-file', { max: 120, multiline: false });
  const isPdf = file.type === 'application/pdf';

  if (isPdf) {
    return {
      ok: true,
      item: {
        id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: safeName,
        mimeType: file.type,
        sizeBytes: file.size,
        sizeLabel: formatFileSize(file.size),
        addedAt: new Date().toISOString(),
        metadataStripped: false,
        strippedVia: 'none',
        exposureNote:
          'PDF metadata (author, creator, timestamps) cannot be stripped safely inside the browser. Inspect PDF properties and redact personal details before sending to any authority.',
        previewUrl: null,
        visibility: 'private_local_only',
      },
    };
  }

  const stripped = await stripRasterMetadata(file);
  if (stripped.rejected) {
    return { ok: false, errors: [stripped.error] };
  }

  return {
    ok: true,
    item: {
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: safeName,
      mimeType: file.type,
      sizeBytes: file.size,
      sizeLabel: formatFileSize(file.size),
      addedAt: new Date().toISOString(),
      metadataStripped: Boolean(stripped.metadataStripped),
      strippedVia: stripped.strippedVia || 'none',
      exposureNote: stripped.note,
      previewUrl: stripped.previewUrl,
      visibility: 'private_local_only',
    },
  };
}

/**
 * Builds a strict per-user localStorage key so one account cannot read another account's
 * private parking dispute draft on a shared browser profile.
 */
export function getDraftStorageKey(userId) {
  const normalized =
    typeof userId === 'string' && userId.trim().length > 0
      ? userId.trim().replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 80)
      : 'guest';
  return `${PARKING_DRAFT_STORAGE_PREFIX}:${normalized}`;
}

export function savePrivateDraft(userId, draft, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return { ok: false, error: 'Local storage is unavailable in this browser.' };
  try {
    const key = getDraftStorageKey(userId);
    const ownerScope = typeof userId === 'string' && userId.trim() ? userId.trim() : 'guest';
    const sanitizedEvidence = Array.isArray(draft?.evidenceItems)
      ? draft.evidenceItems.slice(0, EVIDENCE_POLICY.maxFiles).map((item) => ({
          id: sanitizePlainText(item.id || '', { max: 60, multiline: false }),
          name: sanitizePlainText(item.name || 'evidence', { max: 120, multiline: false }),
          mimeType: item.mimeType,
          sizeBytes: Number(item.sizeBytes) || 0,
          sizeLabel: sanitizePlainText(item.sizeLabel || '', { max: 30, multiline: false }),
          addedAt: item.addedAt,
          metadataStripped: Boolean(item.metadataStripped),
          exposureNote: sanitizePlainText(item.exposureNote || '', { max: 300, multiline: false }),
          visibility: 'private_local_only',
          // Deliberately omit raw image data URLs from localStorage to respect quotas & minimize stored data.
        }))
      : [];

    const sanitizedChronology = Array.isArray(draft?.chronologyItems)
      ? draft.chronologyItems.slice(0, 30).map((entry) => ({
          id: sanitizePlainText(entry.id || '', { max: 60, multiline: false }),
          eventDate: sanitizePlainText(entry.eventDate || '', { max: 20, multiline: false }),
          eventType: sanitizePlainText(entry.eventType || 'receipt_recorded', { max: 40, multiline: false }),
          amountInr: entry.amountInr === '' || entry.amountInr === null || entry.amountInr === undefined ? '' : Number(entry.amountInr),
          lotLandmark: redactSensitiveText(sanitizePlainText(entry.lotLandmark || '', { max: 120, multiline: false })),
          receiptRef: redactSensitiveText(sanitizePlainText(entry.receiptRef || '', { max: 60, multiline: false })),
          summary: redactSensitiveText(sanitizePlainText(entry.summary || '', { max: 400, multiline: false })),
          origin: 'user_entered',
          verifiedByAuthority: false,
          fingerprint: sanitizePlainText(entry.fingerprint || '', { max: 240, multiline: false }),
          recordedAt: sanitizePlainText(entry.recordedAt || '', { max: 40, multiline: false }),
        }))
      : [];

    const payload = {
      schemaVersion: PARKING_DRAFT_SCHEMA_VERSION,
      ownerScope,
      savedAt: new Date().toISOString(),
      data: {
        issueType: sanitizePlainText(draft?.issueType || 'overcharge_above_posted', { max: 60, multiline: false }),
        incidentDate: sanitizePlainText(draft?.incidentDate || '', { max: 20, multiline: false }),
        state: sanitizePlainText(draft?.state || '', { max: 80, multiline: false }),
        municipality: sanitizePlainText(draft?.municipality || '', { max: 80, multiline: false }),
        locationLabel: redactSensitiveText(sanitizePlainText(draft?.locationLabel || '', { max: 160, multiline: false })),
        vehicleType: sanitizePlainText(draft?.vehicleType || 'four_wheeler', { max: 40, multiline: false }),
        receiptMode: sanitizePlainText(draft?.receiptMode || 'digital_qr_or_app', { max: 40, multiline: false }),
        durationHours: sanitizePlainText(String(draft?.durationHours ?? ''), { max: 20, multiline: false }),
        amountPaidInr: sanitizePlainText(String(draft?.amountPaidInr ?? ''), { max: 20, multiline: false }),
        postedHourlyRateInr: sanitizePlainText(String(draft?.postedHourlyRateInr ?? ''), { max: 20, multiline: false }),
        grapActiveConfirmed: Boolean(draft?.grapActiveConfirmed),
        commercialFirst30Min: Boolean(draft?.commercialFirst30Min),
        notes: redactSensitiveText(sanitizePlainText(draft?.notes || '', { max: 800, multiline: true })),
        editedSummary: redactSensitiveText(sanitizePlainText(draft?.editedSummary || '', { max: 6000, multiline: true })),
        checklistChecked:
          draft?.checklistChecked && typeof draft.checklistChecked === 'object'
            ? Object.fromEntries(
                Object.entries(draft.checklistChecked)
                  .slice(0, 20)
                  .map(([k, v]) => [sanitizePlainText(k, { max: 50, multiline: false }), Boolean(v)])
              )
            : {},
        receiptFieldChecks:
          draft?.receiptFieldChecks && typeof draft.receiptFieldChecks === 'object'
            ? Object.fromEntries(
                Object.entries(draft.receiptFieldChecks)
                  .slice(0, 20)
                  .map(([k, v]) => [sanitizePlainText(k, { max: 50, multiline: false }), Boolean(v)])
              )
            : {},
        chronologyItems: sanitizedChronology,
        evidenceItems: sanitizedEvidence,
      },
    };
    const guardCheck = inspectStorageWrite(PARKING_DRAFT_STORAGE_PREFIX, payload, 'localStorage');
    if (!guardCheck.allowed) {
      return { ok: false, error: guardCheck.reason || 'Storage write blocked by sensitive-data guard.' };
    }
    storage.setItem(key, JSON.stringify(payload));
    return { ok: true, savedAt: payload.savedAt, ownerScope };
  } catch {
    return { ok: false, error: 'Unable to save private draft locally (storage may be full or blocked).' };
  }
}

/**
 * Screens an edited summary before copy/download so personal identifiers or credentials
 * typed manually into the summary box are caught before leaving Civic Help Setu.
 */
export function validateExportableSummary(summaryText) {
  const clean = typeof summaryText === 'string' ? summaryText : '';
  const scan = scanForSensitiveInput(clean);
  return {
    ok: scan.ok,
    errors: scan.errors,
    warnings: scan.warnings,
    redactedText: redactSensitiveText(clean),
  };
}

export function loadPrivateDraft(userId, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return { ok: false, draft: null };
  try {
    const expectedScope = typeof userId === 'string' && userId.trim() ? userId.trim() : 'guest';
    const raw = storage.getItem(getDraftStorageKey(userId));
    if (!raw) return { ok: true, draft: null };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.ownerScope !== expectedScope) {
      return { ok: false, draft: null, error: 'Stored draft scope mismatch; access refused.' };
    }
    return { ok: true, draft: parsed };
  } catch {
    return { ok: false, draft: null, error: 'Stored draft could not be read.' };
  }
}

export function clearPrivateDraft(userId, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return { ok: false };
  try {
    storage.removeItem(getDraftStorageKey(userId));
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

/**
 * Triggers a client-side Blob download (never document.write) preserving provenance context.
 */
export function triggerSafeDownload(content, filename, mimeType = 'text/plain;charset=utf-8') {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return { ok: false, error: 'Download is unavailable in this environment.' };
  }
  const safeName = sanitizePlainText(filename || 'parking-dispute-checklist.txt', { max: 80, multiline: false })
    .replace(/[^A-Za-z0-9._-]/g, '-');
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeName;
  link.rel = 'noopener';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { ok: true, filename: safeName };
}

export function buildJsonChecklistExport({
  summaryText,
  summaryMeta,
  authorities,
  comparison,
  reconciliation = null,
  checklistChecked = null,
  chronologyItems = [],
  evidenceItems,
}) {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      schemaVersion: summaryMeta?.schemaVersion || '1.0.0',
      catalogVersion: summaryMeta?.catalogVersion || '',
      isSubmittedToAuthority: false,
      requiresUserReviewBeforeSharing: true,
      notices: [
        PRIVACY_AND_BOUNDARY_NOTICES.noSubmission,
        PRIVACY_AND_BOUNDARY_NOTICES.neutralObservation,
        PRIVACY_AND_BOUNDARY_NOTICES.translationNotice,
      ],
      editedSummary: summaryText,
      authorities: authorities?.steps || [],
      comparison: comparison || null,
      reconciliation: reconciliation
        ? {
            overallStatus: reconciliation.overallStatus,
            rows: reconciliation.rows,
            requiredPresent: reconciliation.requiredPresent,
            requiredTotal: reconciliation.requiredTotal,
          }
        : null,
      checklistChecked: checklistChecked || null,
      chronology: (chronologyItems || []).map((entry) => ({
        eventDate: entry.eventDate,
        eventType: entry.eventType,
        amountInr: entry.amountInr,
        lotLandmark: redactSensitiveText(entry.lotLandmark || ''),
        summary: redactSensitiveText(entry.summary || ''),
        origin: 'user_entered',
        verifiedByAuthority: false,
      })),
      evidenceInventory: (evidenceItems || []).map((e) => ({
        name: e.name,
        mimeType: e.mimeType,
        sizeLabel: e.sizeLabel,
        metadataStripped: Boolean(e.metadataStripped),
        exposureNote: e.exposureNote,
      })),
      officialSources: summaryMeta?.sourceRefs || [],
    },
    null,
    2
  );
}
