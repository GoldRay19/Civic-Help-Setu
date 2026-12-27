/**
 * Browser-side evidence validation, EXIF/metadata stripping, per-user isolated
 * local draft storage, JSON checklist restore, and safe text exports for the
 * School Midday Meal Quality and Delivery Oversight Portal (#4289).
 *
 * Security & privacy design:
 *  - Validates file extension, MIME type, size limit (2 MB), AND magic-byte signature.
 *  - Checks PNG IHDR dimensions to guard against oversized/malformed images.
 *  - Redraws raster images onto a clean `<canvas>` so EXIF/GPS/camera tags are
 *    stripped without ever returning raw unstripped bytes on failure.
 *  - Flags PDFs explicitly as `metadataStripped: false` with manual-review warning.
 *  - Drafts are scoped per authenticated user ID (or "guest") inside the
 *    allowlisted `chs_school_meal_oversight_v1` storage key via
 *    `sensitiveStorageGuardService` so different users sharing one browser
 *    profile cannot read each other's private drafts.
 */

import {
  EVIDENCE_POLICY,
  PRIVACY_AND_BOUNDARY_NOTICES,
  SCHOOL_MEAL_DRAFT_SCHEMA_VERSION,
  SCHOOL_MEAL_STORAGE_KEY,
} from '../constants/schoolMealOversight.js';
import { validateEvidenceMetadata } from './schoolMealOversightEngine.js';
import { safeStorageWrite } from './sensitiveStorageGuardService.js';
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
  if (
    typeof document === 'undefined' ||
    typeof Image === 'undefined' ||
    typeof URL?.createObjectURL !== 'function'
  ) {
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
    if (!ctx) return { metadataStripped: false, previewUrl: null, width, height };

    ctx.drawImage(img, 0, 0, width, height);
    const strippedBlob = await new Promise((resolve) =>
      canvas.toBlob(resolve, mimeType === 'image/png' ? 'image/png' : 'image/jpeg', 0.9)
    );
    if (!strippedBlob) return { metadataStripped: false, previewUrl: null, width, height };

    return {
      metadataStripped: true,
      previewUrl: URL.createObjectURL(strippedBlob),
      width,
      height,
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
    return { ok: false, errors: metaCheck.errors, item: null };
  }

  const leadingBytes = await readLeadingBytes(file, 32);
  if (!matchesMagicBytes(leadingBytes, metaCheck.mimeType)) {
    return {
      ok: false,
      errors: [
        `File signature does not match ${metaCheck.mimeType}. Disguised executables or corrupted files are blocked.`,
      ],
      item: null,
    };
  }

  if (metaCheck.mimeType === 'image/png') {
    const dimCheck = checkPngDimensions(leadingBytes);
    if (!dimCheck.ok) {
      return { ok: false, errors: [dimCheck.error], item: null };
    }
  }

  let stripResult = { metadataStripped: false, previewUrl: null, width: null, height: null };
  if (metaCheck.mimeType !== 'application/pdf') {
    try {
      stripResult = await stripImageMetadataViaCanvas(file, metaCheck.mimeType);
    } catch (err) {
      return {
        ok: false,
        errors: [err?.message || 'Image could not be safely decoded for metadata stripping.'],
        item: null,
      };
    }
  }

  const isPdf = metaCheck.mimeType === 'application/pdf';
  const exposureWarning = isPdf
    ? 'PDF internal metadata (author/title/creator) is not stripped in-browser; inspect and redact before sharing externally.'
    : stripResult.metadataStripped
      ? 'EXIF/GPS/camera tags stripped locally via canvas re-encode. Visible pixels (faces, uniforms, school boards) remain unless manually redacted.'
      : 'Preview metadata stripping unavailable in this environment; verify and strip EXIF/GPS tags before sharing externally.';

  return {
    ok: true,
    errors: [],
    item: {
      id: `ev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      name: metaCheck.sanitizedName,
      mimeType: metaCheck.mimeType,
      sizeBytes: file.size,
      sizeLabel: formatFileSize(file.size),
      metadataStripped: stripResult.metadataStripped,
      width: stripResult.width,
      height: stripResult.height,
      previewUrl: stripResult.previewUrl,
      exposureWarning,
      addedAt: new Date().toISOString(),
    },
  };
}

export function revokeEvidencePreviewUrls(items = []) {
  if (typeof URL?.revokeObjectURL !== 'function') return;
  for (const item of items) {
    if (item?.previewUrl) {
      try {
        URL.revokeObjectURL(item.previewUrl);
      } catch {
        // Ignore already-revoked object URLs.
      }
    }
  }
}

function getStorage(explicitStorage) {
  if (explicitStorage) return explicitStorage;
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function normalizeScopeId(userId) {
  const clean = sanitizePlainText(userId || 'guest', { max: 80, multiline: false }).trim();
  return clean || 'guest';
}

function readRootStore(storage) {
  if (!storage) return { schemaVersion: SCHOOL_MEAL_DRAFT_SCHEMA_VERSION, scopes: {} };
  try {
    const raw = storage.getItem(SCHOOL_MEAL_STORAGE_KEY);
    if (!raw) return { schemaVersion: SCHOOL_MEAL_DRAFT_SCHEMA_VERSION, scopes: {} };
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      parsed.schemaVersion !== SCHOOL_MEAL_DRAFT_SCHEMA_VERSION ||
      !parsed.scopes ||
      typeof parsed.scopes !== 'object'
    ) {
      return { schemaVersion: SCHOOL_MEAL_DRAFT_SCHEMA_VERSION, scopes: {} };
    }
    return parsed;
  } catch {
    return { schemaVersion: SCHOOL_MEAL_DRAFT_SCHEMA_VERSION, scopes: {} };
  }
}

export function loadPrivateDraft(userId, storageOverride) {
  const storage = getStorage(storageOverride);
  const scopeId = normalizeScopeId(userId);
  const root = readRootStore(storage);
  return root.scopes?.[scopeId] || null;
}

export function savePrivateDraft(userId, draft, storageOverride) {
  const storage = getStorage(storageOverride);
  if (!storage) return { ok: false, error: 'Browser storage unavailable.' };

  const scopeId = normalizeScopeId(userId);
  const root = readRootStore(storage);

  // Never store blob URLs or raw file bytes in localStorage.
  const sanitizedEvidenceInventory = Array.isArray(draft?.evidenceItems)
    ? draft.evidenceItems.map((ev) => ({
        id: sanitizePlainText(ev.id || '', { max: 40, multiline: false }),
        name: sanitizePlainText(ev.name || '', { max: 180, multiline: false }),
        mimeType: sanitizePlainText(ev.mimeType || '', { max: 60, multiline: false }),
        sizeBytes: Number(ev.sizeBytes) || 0,
        sizeLabel: sanitizePlainText(ev.sizeLabel || '', { max: 30, multiline: false }),
        metadataStripped: Boolean(ev.metadataStripped),
        exposureWarning: sanitizePlainText(ev.exposureWarning || '', { max: 240, multiline: false }),
        addedAt: ev.addedAt || null,
      }))
    : [];

  const nextRoot = {
    schemaVersion: SCHOOL_MEAL_DRAFT_SCHEMA_VERSION,
    scopes: {
      ...root.scopes,
      [scopeId]: {
        savedAt: new Date().toISOString(),
        caseForm: draft?.caseForm || {},
        checkedIds: draft?.checkedIds || {},
        evidenceItems: sanitizedEvidenceInventory,
        customSummary: typeof draft?.customSummary === 'string' ? draft.customSummary : '',
      },
    },
  };

  const written = safeStorageWrite(SCHOOL_MEAL_STORAGE_KEY, nextRoot, storage);
  if (!written) {
    return {
      ok: false,
      error:
        'Draft blocked by privacy guard (possible sensitive ID, phone number, or credential detected). Remove sensitive data before saving.',
    };
  }
  return { ok: true };
}

export function clearPrivateDraft(userId, storageOverride) {
  const storage = getStorage(storageOverride);
  if (!storage) return false;
  const scopeId = normalizeScopeId(userId);
  const root = readRootStore(storage);
  if (!root.scopes?.[scopeId]) return true;

  const nextScopes = { ...root.scopes };
  delete nextScopes[scopeId];
  if (Object.keys(nextScopes).length === 0) {
    storage.removeItem(SCHOOL_MEAL_STORAGE_KEY);
    return true;
  }
  return safeStorageWrite(
    SCHOOL_MEAL_STORAGE_KEY,
    {
      schemaVersion: SCHOOL_MEAL_DRAFT_SCHEMA_VERSION,
      scopes: nextScopes,
    },
    storage
  );
}

export function buildJsonChecklistExport({
  caseForm = {},
  checkedIds = {},
  checklistItems = [],
  evidenceItems = [],
  authorityMap = null,
} = {}) {
  return JSON.stringify(
    {
      schemaVersion: SCHOOL_MEAL_DRAFT_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      disclaimer: PRIVACY_AND_BOUNDARY_NOTICES.noAutoFiling,
      unverifiedObservationNotice: PRIVACY_AND_BOUNDARY_NOTICES.unverifiedObservationNotice,
      caseForm,
      checklist: checklistItems.map((item) => ({
        id: item.id,
        title: item.title,
        tier: item.tier,
        completed: Boolean(checkedIds?.[item.id]),
      })),
      evidenceInventory: evidenceItems.map(({ id, name, mimeType, sizeLabel, metadataStripped, exposureWarning }) => ({
        id,
        name,
        mimeType,
        sizeLabel,
        metadataStripped: Boolean(metadataStripped),
        exposureWarning,
      })),
      officialReferences: (authorityMap?.steps || [])
        .filter((s) => s.record)
        .map((s) => ({
          id: s.record.id,
          title: s.record.source.title,
          authority: s.record.source.issuingAuthority,
          jurisdiction: s.record.source.jurisdiction,
          url: s.record.source.url,
          publicationDate: s.record.source.publicationDate,
          lastVerifiedDate: s.record.source.lastVerifiedDate,
          verificationStatus: s.record.verificationStatus,
          isStale: Boolean(s.record.freshness?.isStale),
        })),
    },
    null,
    2
  );
}

/**
 * Validates and restores a previously exported JSON checklist file without
 * trusting any embedded `officialReferences` (they are regenerated from live catalog).
 */
export function parseChecklistImport(rawText, { maxBytes = 16384 } = {}) {
  if (typeof rawText !== 'string' || !rawText.trim() || rawText.length > maxBytes) {
    return { ok: false, error: 'Checklist JSON is empty or exceeds the 16 KB safety limit.' };
  }
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'Checklist file is not valid JSON.' };
  }

  if (
    !parsed ||
    typeof parsed !== 'object' ||
    Array.isArray(parsed) ||
    parsed.schemaVersion !== SCHOOL_MEAL_DRAFT_SCHEMA_VERSION ||
    !parsed.caseForm ||
    typeof parsed.caseForm !== 'object'
  ) {
    return { ok: false, error: 'Unsupported checklist schema version or malformed payload.' };
  }

  const allowedFormKeys = new Set([
    'issueType',
    'state',
    'blockOrWard',
    'schoolType',
    'observationDate',
    'calendarDay',
    'observedStatus',
    'schoolAccount',
    'menuSource',
    'menuEffectiveDate',
    'expectedItem',
    'servedItem',
    'substitution',
    'washing',
    'storage',
    'utensils',
    'followUpDate',
    'replyDate',
    'userNotes',
    'processEvents',
  ]);
  for (const key of Object.keys(parsed.caseForm)) {
    if (!allowedFormKeys.has(key)) {
      return { ok: false, error: `Unexpected field "${key}" in restored checklist.` };
    }
  }

  const checkedIds = {};
  if (Array.isArray(parsed.checklist)) {
    for (const item of parsed.checklist) {
      if (item && typeof item.id === 'string' && item.completed) {
        checkedIds[item.id] = true;
      }
    }
  }

  return {
    ok: true,
    caseForm: parsed.caseForm,
    checkedIds,
    // Always discard embedded references so UI regenerates from live authoritative catalog.
    discardedReferences: true,
  };
}

export function triggerSafeDownload(content, filename, mimeType = 'text/plain;charset=utf-8') {
  if (typeof document === 'undefined' || typeof URL?.createObjectURL !== 'function') return false;
  const blob = new Blob([content], { type: mimeType });
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(href), 1000);
  return true;
}
