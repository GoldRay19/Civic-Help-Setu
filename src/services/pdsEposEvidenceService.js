/**
 * Browser-side evidence validation, EXIF/metadata stripping, per-user scoped
 * private draft storage, and safe checklist/summary exports for the PDS ePoS
 * Transaction Failure and Ration Denial Case Builder (#4307).
 *
 * Security & privacy design:
 *  - Validates extension, MIME type, size limit, AND magic-byte signature.
 *  - Checks PNG header dimensions before decode to reduce decompression-bomb risk.
 *  - Redraws raster images onto a clean `<canvas>` to strip EXIF/GPS/camera tags
 *    when supported by the browser runtime.
 *  - Flags PDFs explicitly as `metadataStripped: false` with manual-review warning.
 *  - Drafts are scoped per authenticated user ID (or "guest") in localStorage so
 *    different users on the same browser cannot access each other's saved drafts.
 */

import {
  EVIDENCE_POLICY,
  PDS_EPOS_DRAFT_SCHEMA_VERSION,
  PDS_EPOS_DRAFT_STORAGE_PREFIX,
  PRIVACY_AND_BOUNDARY_NOTICES,
} from '../constants/pdsEposCase.js';
import { validateEvidenceMetadata } from './pdsEposCaseEngine.js';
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

function checkPngDimensions(bytes) {
  if (bytes.length < 24) return { ok: false, error: 'PNG file header is truncated.' };
  const ihdr =
    bytes[12] === 0x49 && bytes[13] === 0x48 && bytes[14] === 0x44 && bytes[15] === 0x52;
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
      error: `PNG dimensions must be within ${EVIDENCE_POLICY.maxImageDimensionPx}×${EVIDENCE_POLICY.maxImageDimensionPx} px.`,
    };
  }
  return { ok: true, width, height };
}

async function readLeadingBytes(file, length = 32) {
  if (typeof file?.slice === 'function') {
    const buffer = await file.slice(0, length).arrayBuffer();
    return new Uint8Array(buffer);
  }
  if (typeof file?.arrayBuffer === 'function') {
    const buffer = await file.arrayBuffer();
    return new Uint8Array(buffer.slice(0, length));
  }
  return new Uint8Array(0);
}

async function stripImageMetadataViaCanvas(file, mimeType) {
  if (typeof document === 'undefined' || typeof Image === 'undefined' || typeof URL?.createObjectURL !== 'function') {
    return { metadataStripped: false, previewUrl: null, width: null, height: null };
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image failed to decode.'));
      el.src = objectUrl;
    });
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (
      width < 1 ||
      height < 1 ||
      width > EVIDENCE_POLICY.maxImageDimensionPx ||
      height > EVIDENCE_POLICY.maxImageDimensionPx
    ) {
      throw new Error(
        `Image dimensions must be within ${EVIDENCE_POLICY.maxImageDimensionPx}×${EVIDENCE_POLICY.maxImageDimensionPx} px.`
      );
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { metadataStripped: false, previewUrl: null, width, height };
    }
    ctx.drawImage(img, 0, 0, width, height);
    const strippedBlob = await new Promise((resolve) =>
      canvas.toBlob(resolve, mimeType === 'image/png' ? 'image/png' : 'image/jpeg', 0.9)
    );
    if (!strippedBlob) {
      return { metadataStripped: false, previewUrl: null, width, height };
    }
    return {
      metadataStripped: true,
      previewUrl: URL.createObjectURL(strippedBlob),
      width,
      height,
      strippedSize: strippedBlob.size,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function validateAndPrepareEvidenceFile(file) {
  const metaCheck = validateEvidenceMetadata({
    name: file?.name,
    type: file?.type,
    size: file?.size,
  });
  if (!metaCheck.valid) {
    return { ok: false, errors: metaCheck.errors };
  }

  const headerBytes = await readLeadingBytes(file, 32);
  if (!matchesMagicBytes(headerBytes, metaCheck.mimeType)) {
    return {
      ok: false,
      errors: ['File content signature does not match its declared extension/MIME type. Upload rejected safely.'],
    };
  }

  let width = null;
  let height = null;
  if (metaCheck.mimeType === 'image/png') {
    const dim = checkPngDimensions(headerBytes);
    if (!dim.ok) return { ok: false, errors: [dim.error] };
    width = dim.width;
    height = dim.height;
  }

  let metadataStripped;
  let previewUrl = null;
  let exposureWarning;

  if (metaCheck.mimeType.startsWith('image/')) {
    try {
      const stripped = await stripImageMetadataViaCanvas(file, metaCheck.mimeType);
      metadataStripped = stripped.metadataStripped;
      previewUrl = stripped.previewUrl;
      width = stripped.width ?? width;
      height = stripped.height ?? height;
      exposureWarning = metadataStripped
        ? 'EXIF/GPS/camera tags stripped locally. Visible pixels (faces, card numbers, shop signs, QR codes) remain visible.'
        : 'Browser could not redraw this image to strip EXIF tags. Remove metadata manually before sharing.';
    } catch (err) {
      return { ok: false, errors: [err?.message || 'Unable to safely decode image.'] };
    }
  } else {
    metadataStripped = false;
    exposureWarning = 'PDF internal metadata (author, creator, timestamps) cannot be stripped in-browser. Review/flatten before sharing.';
  }

  return {
    ok: true,
    item: {
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: metaCheck.sanitizedName,
      mimeType: metaCheck.mimeType,
      size: Number(file.size),
      sizeLabel: formatFileSize(Number(file.size)),
      width,
      height,
      metadataStripped,
      exposureWarning,
      previewUrl,
      addedAt: new Date().toISOString(),
    },
  };
}

export function getDraftStorageKey(userId) {
  const safeScope = userId ? sanitizePlainText(String(userId), { max: 80, multiline: false }).replace(/[^A-Za-z0-9_-]/g, '_') : 'guest';
  return `${PDS_EPOS_DRAFT_STORAGE_PREFIX}:${safeScope || 'guest'}`;
}

export function savePrivateDraft(userId, draftPayload, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return { ok: false, error: 'Browser storage unavailable.' };
  const key = getDraftStorageKey(userId);
  // Strip any previewUrl or binary payloads before persisting
  const safeEvidence = Array.isArray(draftPayload?.evidenceItems)
    ? draftPayload.evidenceItems.map((item) => ({
        id: item.id,
        name: sanitizePlainText(item.name || '', { max: 180, multiline: false }),
        mimeType: item.mimeType,
        size: Number(item.size) || 0,
        sizeLabel: item.sizeLabel || formatFileSize(Number(item.size) || 0),
        metadataStripped: Boolean(item.metadataStripped),
        exposureWarning: sanitizePlainText(item.exposureWarning || '', { max: 260, multiline: false }),
        addedAt: item.addedAt,
      }))
    : [];

  const envelope = {
    schemaVersion: PDS_EPOS_DRAFT_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
    ownerScope: userId ? 'authenticated' : 'guest',
    caseForm: draftPayload?.caseForm || {},
    checkedIds: draftPayload?.checkedIds || {},
    evidenceItems: safeEvidence,
    customSummary: sanitizePlainText(draftPayload?.customSummary || '', { max: 12000, multiline: true }),
  };

  try {
    storage.setItem(key, JSON.stringify(envelope));
    return { ok: true, key, savedAt: envelope.savedAt };
  } catch (err) {
    return { ok: false, error: err?.message || 'Unable to save draft locally.' };
  }
}

export function loadPrivateDraft(userId, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return null;
  const key = getDraftStorageKey(userId);
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== PDS_EPOS_DRAFT_SCHEMA_VERSION) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearPrivateDraft(userId, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return false;
  try {
    storage.removeItem(getDraftStorageKey(userId));
    return true;
  } catch {
    return false;
  }
}

export function buildJsonChecklistExport({ caseForm, observation, authorityMap, checklistItems, checkedIds, evidenceItems, summaryText }) {
  return JSON.stringify(
    {
      schemaVersion: PDS_EPOS_DRAFT_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      classification: 'reported_observation',
      boundaryNotices: PRIVACY_AND_BOUNDARY_NOTICES,
      caseForm,
      observation,
      checklist: checklistItems.map((item) => ({
        id: item.id,
        group: item.group,
        label: item.label,
        completed: Boolean(checkedIds[item.id]),
      })),
      evidenceInventoryMetadataOnly: evidenceItems.map((item) => ({
        name: item.name,
        mimeType: item.mimeType,
        size: item.size,
        metadataStripped: Boolean(item.metadataStripped),
        exposureWarning: item.exposureWarning,
      })),
      officialReferences: (authorityMap?.steps || []).map((step) => ({
        step: step.step,
        stage: step.stage,
        authorityLevel: step.authorityLevel,
        status: step.status,
        note: step.note,
        recordId: step.record?.id || null,
        verificationStatus: step.record?.verificationStatus || null,
        freshnessState: step.record?.freshness?.freshnessState || null,
        source: step.record?.source || null,
        leavesPlatform: true,
      })),
      reviewedSummary: summaryText,
    },
    null,
    2
  );
}

export function triggerSafeDownload(content, filename, mimeType = 'text/plain;charset=utf-8') {
  if (typeof document === 'undefined' || typeof URL?.createObjectURL !== 'function') return false;
  const safeName = sanitizePlainText(filename, { max: 120, multiline: false }).replace(/[^A-Za-z0-9._-]/g, '-') || 'pds-case-summary.txt';
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
