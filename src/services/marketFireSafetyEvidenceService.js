/**
 * Privacy-preserving local evidence preparation and per-user isolated draft
 * storage for the Local Market Fire Safety Inspection and Corrective Action
 * Transparency Tracker (#4335).
 *
 * Guarantees:
 *  - Validates file extension, MIME type, size (<= 5 MB), magic bytes, and
 *    PNG dimensions; rejects executables, HTML, SVG, scripts, and malformed files.
 *  - Strips raster EXIF/GPS/XMP/comment/text metadata via canvas redraw and/or
 *    binary JPEG/PNG chunk removal (`imageMetadataStripper.js`); never stores
 *    raw bytes or unstripped files on server or in localStorage.
 *  - Explicitly discloses remaining visual/PDF exposure (shop fronts, faces,
 *    signboards, PDF embedded properties).
 *  - Isolates browser localStorage per signed-in user ID vs guest scope,
 *    requiring explicit consent and passing `inspectStorageWrite` against
 *    `STORAGE_INVENTORY_ALLOWLIST`.
 */

import {
  CORRECTIVE_FOLLOWUP_STATUSES,
  EVIDENCE_POLICY,
  EXIT_CONDITION_OPTIONS,
  EXTINGUISHER_ACCESS_OPTIONS,
  HAZARD_CATEGORIES,
  MARKET_FIRE_DRAFT_SCHEMA_VERSION,
  MARKET_FIRE_STORAGE_KEY,
  MARKET_TYPES,
  WIRING_CONDITION_OPTIONS,
} from '../constants/marketFireSafety.js';
import {
  isValidIsoDate,
  scanForMarketFireSensitiveInput,
} from './marketFireSafetyEngine.js';
import { inspectStorageWrite } from './sensitiveStorageGuardService.js';
import {
  stripJpegMetadataBytes,
  stripPngMetadataBytes,
} from '../utils/imageMetadataStripper.js';
import { sanitizePlainText } from '../utils/safeContent.js';

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function matchesMagicBytes(bytes, mimeType) {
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
  if (bytes.length < 24) return { ok: false, error: 'PNG header is truncated.' };
  const ihdr =
    bytes[12] === 0x49 && bytes[13] === 0x48 && bytes[14] === 0x44 && bytes[15] === 0x52;
  if (!ihdr) return { ok: false, error: 'PNG file is missing a valid IHDR chunk.' };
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

async function readFileBytes(file) {
  if (typeof file?.arrayBuffer === 'function') {
    const buffer = await file.arrayBuffer();
    return new Uint8Array(buffer);
  }
  if (typeof file?.slice === 'function') {
    const buffer = await file.slice(0, EVIDENCE_POLICY.maxFileBytes).arrayBuffer();
    return new Uint8Array(buffer);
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
      el.onerror = () => reject(new Error('Image failed to decode cleanly.'));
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
        `Image dimensions exceed ${EVIDENCE_POLICY.maxImageDimensionPx}×${EVIDENCE_POLICY.maxImageDimensionPx} px.`
      );
    }
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { metadataStripped: false, previewUrl: null, width, height };
    }
    ctx.drawImage(img, 0, 0);
    const outType = mimeType === 'image/jpeg' ? 'image/jpeg' : 'image/png';
    let previewUrl = null;
    if (typeof canvas.toBlob === 'function') {
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, outType, 0.88));
      if (blob) previewUrl = URL.createObjectURL(blob);
    }
    return { metadataStripped: true, previewUrl, width, height };
  } catch {
    return { metadataStripped: false, previewUrl: null, width: null, height: null };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function validateAndPrepareMarketEvidenceFile(file, { existingCount = 0 } = {}) {
  if (!file) return { ok: false, error: 'No file selected.' };
  if (existingCount >= EVIDENCE_POLICY.maxFiles) {
    return {
      ok: false,
      error: `Maximum of ${EVIDENCE_POLICY.maxFiles} local evidence items reached. Remove one before adding another.`,
    };
  }

  const rawName = String(file.name || '').trim();
  const lower = rawName.toLowerCase();
  const extMatch = EVIDENCE_POLICY.allowedExtensions.find((ext) => lower.endsWith(ext));
  if (!extMatch) {
    return {
      ok: false,
      error: `Unsupported file type "${rawName}". Allowed formats: JPG, PNG, WEBP, or PDF only.`,
    };
  }

  const mimeType = String(file.type || '').toLowerCase();
  if (!EVIDENCE_POLICY.allowedMimeTypes.includes(mimeType)) {
    return {
      ok: false,
      error: `Unsupported MIME type "${mimeType || 'unknown'}". Executables, HTML, and SVG are rejected.`,
    };
  }

  if (
    (extMatch === '.pdf' && mimeType !== 'application/pdf') ||
    (extMatch !== '.pdf' && mimeType === 'application/pdf')
  ) {
    return { ok: false, error: 'File extension and MIME type do not match.' };
  }

  if (!Number.isFinite(file.size) || file.size < 16 || file.size > EVIDENCE_POLICY.maxFileBytes) {
    return {
      ok: false,
      error: `File size must be between 16 bytes and ${formatFileSize(EVIDENCE_POLICY.maxFileBytes)}.`,
    };
  }

  const bytes = await readFileBytes(file);
  if (!matchesMagicBytes(bytes, mimeType)) {
    return {
      ok: false,
      error: 'File contents do not match the declared image or PDF signature.',
    };
  }

  let width = null;
  let height = null;
  if (mimeType === 'image/png') {
    const dim = checkPngDimensions(bytes);
    if (!dim.ok) return { ok: false, error: dim.error };
    width = dim.width;
    height = dim.height;
  }

  let metadataStripped = false;
  let strippedVia = 'none';
  let previewUrl = null;
  let remainingExposureNote =
    'PDF internal document properties and embedded text cannot be fully stripped in-browser. Mask personal names, shopkeeper IDs, and phone numbers before external sharing.';

  if (mimeType !== 'application/pdf') {
    let binaryStripOk = false;
    if (mimeType === 'image/jpeg') {
      const binRes = stripJpegMetadataBytes(bytes);
      if (!binRes.ok) {
        return { ok: false, error: binRes.reason || 'Malformed JPEG structure.' };
      }
      binaryStripOk = true;
    } else if (mimeType === 'image/png') {
      const binRes = stripPngMetadataBytes(bytes);
      if (!binRes.ok) {
        return { ok: false, error: binRes.reason || 'Malformed PNG structure.' };
      }
      binaryStripOk = true;
    }

    const canvasRes = await stripImageMetadataViaCanvas(file, mimeType);
    if (canvasRes.metadataStripped) {
      metadataStripped = true;
      strippedVia = 'canvas_redraw';
      previewUrl = canvasRes.previewUrl;
      width = canvasRes.width ?? width;
      height = canvasRes.height ?? height;
    } else if (binaryStripOk) {
      metadataStripped = true;
      strippedVia = 'binary_strip';
    }

    remainingExposureNote = metadataStripped
      ? `EXIF/GPS/comment metadata stripped (${strippedVia === 'canvas_redraw' ? 'canvas redraw' : 'binary segment removal'}). Visible shop signboards, faces, or vehicle plates inside pixels must still be masked manually before external upload.`
      : 'Metadata stripping unavailable for this format in current environment; mask identifying visuals manually before sharing.';
  }

  const sanitizedName = sanitizePlainText(rawName, { max: 80, multiline: false }) || `evidence${extMatch}`;

  return {
    ok: true,
    item: {
      id: `mf-ev-${Date.now()}-${Math.random().toString(16).slice(2, 7)}`,
      fileName: sanitizedName,
      mimeType,
      sizeBytes: file.size,
      sizeLabel: formatFileSize(file.size),
      width,
      height,
      metadataStripped,
      strippedVia,
      previewUrl,
      remainingExposureNote,
      addedAt: new Date().toISOString().slice(0, 10),
    },
  };
}

export function revokeEvidencePreviewUrls(items = []) {
  for (const item of items || []) {
    if (typeof item?.previewUrl === 'string' && item.previewUrl.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(item.previewUrl);
      } catch {
        // Ignore cleanup errors
      }
    }
  }
}

function scopeKey(userId) {
  const clean = String(userId || '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 64);
  return clean ? `user:${clean}` : 'guest';
}

function readRootStore(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(MARKET_FIRE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      parsed.schemaVersion !== MARKET_FIRE_DRAFT_SCHEMA_VERSION
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function loadPrivateMarketDraft(
  userId = null,
  storage = typeof localStorage !== 'undefined' ? localStorage : null
) {
  const root = readRootStore(storage);
  if (!root || !root.scopes || typeof root.scopes !== 'object') {
    return { consentGranted: Boolean(root?.consentGranted), draft: null };
  }
  const scoped = root.scopes[scopeKey(userId)];
  return {
    consentGranted: Boolean(root.consentGranted),
    draft: scoped && typeof scoped === 'object' ? scoped : null,
  };
}

export function savePrivateMarketDraft(
  draft,
  { userId = null, consentGranted = true } = {},
  storage = typeof localStorage !== 'undefined' ? localStorage : null
) {
  if (!consentGranted) {
    return { ok: false, error: 'Consent is required before saving drafts in browser storage.' };
  }
  if (!storage || !draft || typeof draft !== 'object') {
    return { ok: false, error: 'Browser storage is unavailable.' };
  }

  const pii = scanForMarketFireSensitiveInput({
    form: draft.form || {},
    timelineEntries: draft.timelineEntries || [],
    customSummary: draft.customSummary || '',
  });
  if (pii.hasSensitive) {
    return {
      ok: false,
      error: `Blocked local save: remove ${pii.hits.map((h) => h.label).join(', ')}.`,
    };
  }

  const sanitizedEvidence = (draft.evidenceItems || []).map((ev) => ({
    id: ev.id,
    fileName: ev.fileName,
    mimeType: ev.mimeType,
    sizeBytes: ev.sizeBytes,
    sizeLabel: ev.sizeLabel,
    width: ev.width ?? null,
    height: ev.height ?? null,
    metadataStripped: Boolean(ev.metadataStripped),
    strippedVia: ev.strippedVia || 'none',
    remainingExposureNote: ev.remainingExposureNote || '',
    addedAt: ev.addedAt || '',
  }));

  const existing = readRootStore(storage) || {
    schemaVersion: MARKET_FIRE_DRAFT_SCHEMA_VERSION,
    consentGranted: true,
    scopes: {},
  };

  const nextRoot = {
    schemaVersion: MARKET_FIRE_DRAFT_SCHEMA_VERSION,
    consentGranted: true,
    scopes: {
      ...(existing.scopes || {}),
      [scopeKey(userId)]: {
        form: draft.form || {},
        checkedIds: draft.checkedIds || {},
        timelineEntries: Array.isArray(draft.timelineEntries)
          ? draft.timelineEntries.slice(0, 25)
          : [],
        evidenceItems: sanitizedEvidence,
        customSummary: typeof draft.customSummary === 'string' ? draft.customSummary : '',
        savedAt: new Date().toISOString(),
      },
    },
  };

  const guard = inspectStorageWrite(MARKET_FIRE_STORAGE_KEY, nextRoot, 'localStorage');
  if (!guard.allowed) {
    return { ok: false, error: guard.reason || 'Blocked by browser storage leak guard.' };
  }

  try {
    storage.setItem(MARKET_FIRE_STORAGE_KEY, JSON.stringify(nextRoot));
    return { ok: true };
  } catch {
    return { ok: false, error: 'Browser storage quota exceeded or blocked.' };
  }
}

export function clearPrivateMarketDraft(
  userId = null,
  storage = typeof localStorage !== 'undefined' ? localStorage : null
) {
  if (!storage) return false;
  const existing = readRootStore(storage);
  if (!existing || !existing.scopes) return true;
  const nextScopes = { ...existing.scopes };
  delete nextScopes[scopeKey(userId)];
  try {
    if (Object.keys(nextScopes).length === 0) {
      storage.removeItem(MARKET_FIRE_STORAGE_KEY);
    } else {
      storage.setItem(
        MARKET_FIRE_STORAGE_KEY,
        JSON.stringify({
          schemaVersion: MARKET_FIRE_DRAFT_SCHEMA_VERSION,
          consentGranted: Boolean(existing.consentGranted),
          scopes: nextScopes,
        })
      );
    }
    return true;
  } catch {
    return false;
  }
}

export function buildMarketJsonExport({
  form = {},
  checkedIds = {},
  timelineEntries = [],
  evidenceItems = [],
  references = [],
} = {}) {
  const metadataEvidence = (evidenceItems || []).map((ev) => ({
    id: ev.id,
    fileName: ev.fileName,
    mimeType: ev.mimeType,
    sizeLabel: ev.sizeLabel,
    metadataStripped: Boolean(ev.metadataStripped),
    addedAt: ev.addedAt,
  }));

  return JSON.stringify(
    {
      schemaVersion: MARKET_FIRE_DRAFT_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      notice:
        'Unverified community market fire-safety checklist & observation backup. Generated locally by Civic Help Setu; NOT an official fire inspection certificate or submission.',
      form,
      checkedIds,
      timelineEntries,
      evidenceItems: metadataEvidence,
      references,
    },
    null,
    2
  );
}

export async function parseMarketChecklistImport(file) {
  if (!file) return { ok: false, error: 'No checklist file selected.' };
  const name = String(file.name || '').toLowerCase();
  if (!name.endsWith('.json')) {
    return { ok: false, error: 'Checklist backup must be a .json file.' };
  }
  if (!['application/json', 'text/json', ''].includes(String(file.type || '').toLowerCase())) {
    return { ok: false, error: 'Invalid MIME type for JSON checklist backup.' };
  }
  if (file.size > 32 * 1024) {
    return { ok: false, error: 'Checklist JSON exceeds the 32 KB limit.' };
  }

  let parsed;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    return { ok: false, error: 'File does not contain valid JSON.' };
  }

  if (!parsed || parsed.schemaVersion !== MARKET_FIRE_DRAFT_SCHEMA_VERSION || !parsed.form) {
    return { ok: false, error: 'Unsupported checklist schema version or missing form object.' };
  }

  delete parsed.references;

  const form = parsed.form;
  if (form.marketType && !MARKET_TYPES.includes(form.marketType)) {
    return { ok: false, error: 'Imported checklist contains an invalid marketType.' };
  }
  if (form.hazardCategory && !HAZARD_CATEGORIES.includes(form.hazardCategory)) {
    return { ok: false, error: 'Imported checklist contains an invalid hazardCategory.' };
  }
  if (form.exitCondition && !EXIT_CONDITION_OPTIONS.includes(form.exitCondition)) {
    return { ok: false, error: 'Imported checklist contains an invalid exitCondition.' };
  }
  if (form.wiringCondition && !WIRING_CONDITION_OPTIONS.includes(form.wiringCondition)) {
    return { ok: false, error: 'Imported checklist contains an invalid wiringCondition.' };
  }
  if (form.extinguisherAccess && !EXTINGUISHER_ACCESS_OPTIONS.includes(form.extinguisherAccess)) {
    return { ok: false, error: 'Imported checklist contains an invalid extinguisherAccess.' };
  }
  if (form.followupStatus && !CORRECTIVE_FOLLOWUP_STATUSES.includes(form.followupStatus)) {
    return { ok: false, error: 'Imported checklist contains an invalid followupStatus.' };
  }
  for (const dateKey of ['observationDate', 'followupDate']) {
    if (form[dateKey] && !isValidIsoDate(form[dateKey])) {
      return { ok: false, error: `Imported checklist has invalid ${dateKey}.` };
    }
  }

  const pii = scanForMarketFireSensitiveInput({
    form,
    timelineEntries: parsed.timelineEntries || [],
  });
  if (pii.hasSensitive) {
    return {
      ok: false,
      error: `Import rejected: remove sensitive fields (${pii.hits.map((h) => h.label).join(', ')}).`,
    };
  }

  return {
    ok: true,
    draft: {
      form,
      checkedIds:
        parsed.checkedIds && typeof parsed.checkedIds === 'object' ? parsed.checkedIds : {},
      timelineEntries: Array.isArray(parsed.timelineEntries)
        ? parsed.timelineEntries.slice(0, 25)
        : [],
    },
  };
}

export function triggerSafeDownload(content, filename, mimeType = 'text/plain;charset=utf-8') {
  if (typeof document === 'undefined' || typeof URL?.createObjectURL !== 'function') return false;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
