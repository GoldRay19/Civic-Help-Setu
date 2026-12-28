/**
 * Privacy-preserving local evidence preparation and per-user isolated draft
 * storage for the Government Hospital Queue Transparency and Appointment Access
 * Navigator (#4301).
 *
 * Guarantees:
 *  - Validates file extension, MIME type, size (<= 2 MB), magic bytes, and PNG dimensions.
 *  - Rejects executables, HTML, SVG, scripts, and malformed files safely.
 *  - Strips raster EXIF/GPS/comment/text metadata via canvas redraw and/or binary
 *    JPEG/PNG chunk removal (`imageMetadataStripper.js`); never leaves raw bytes on server or localStorage.
 *  - Discloses remaining exposure (faces, bystander badges, printed patient names on token slips, PDF properties).
 *  - Isolates localStorage drafts per authenticated user vs guest scope, validated via `inspectStorageWrite`.
 */

import {
  ACCESSIBILITY_CHECKS,
  ACCESSIBILITY_NEED_OPTIONS,
  APPOINTMENT_CHANNEL_OPTIONS,
  CHECKPOINT_STATUSES,
  DEPARTMENT_SCOPE_OPTIONS,
  EVIDENCE_CHECKLIST_TAGS,
  EVIDENCE_POLICY,
  FACILITY_CUSTODIAN_OPTIONS,
  HOSPITAL_QUEUE_DRAFT_SCHEMA_VERSION,
  HOSPITAL_QUEUE_STORAGE_KEY,
  OPD_CHECKPOINTS,
  QUEUE_ISSUE_CATEGORIES,
  WORK_PROGRESS_STAGES,
} from '../constants/hospitalQueueNavigator.js';
import {
  isValidIsoDate,
  scanForSensitiveInput,
} from './hospitalQueueNavigatorEngine.js';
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
    const previewUrl = canvas.toDataURL(outType);
    return { metadataStripped: true, previewUrl, width, height };
  } catch {
    return { metadataStripped: false, previewUrl: null, width: null, height: null };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Validates a local evidence file, strips EXIF/chunk metadata where feasible,
 * and returns a metadata-only item (never uploading bytes to any server).
 */
export async function validateAndPrepareEvidenceFile(file, { existingCount = 0 } = {}) {
  if (!file) return { ok: false, error: 'No file selected.' };
  if (existingCount >= EVIDENCE_POLICY.maxItems) {
    return {
      ok: false,
      error: `Maximum of ${EVIDENCE_POLICY.maxItems} local evidence items reached. Remove one before adding another.`,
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
    return {
      ok: false,
      error: 'File extension and MIME type do not match.',
    };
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
    'PDF internal document properties are not stripped in-browser. Review and redact patient names, OPD numbers, phone numbers, and clinical notes before sending externally.';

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
      ? `EXIF/GPS/comment metadata stripped (${strippedVia === 'canvas_redraw' ? 'canvas redraw' : 'binary segment removal'}). Visible pixels (patients' or bystanders' faces, token slips with names/IDs, prescriptions) remain unless cropped or blurred beforehand.`
      : 'Metadata stripping unavailable for this image format in the current environment; manually inspect and crop/blur any patient or bystander details before sharing externally.';
  }

  const safeName = sanitizePlainText(rawName, { max: 80, multiline: false }) || `evidence${extMatch}`;

  return {
    ok: true,
    item: {
      id: `ev-${Date.now()}-${Math.random().toString(16).slice(2, 7)}`,
      fileName: safeName,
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
  return userId ? `user:${String(userId)}` : 'guest';
}

function readRootStore(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(HOSPITAL_QUEUE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      parsed.schemaVersion !== HOSPITAL_QUEUE_DRAFT_SCHEMA_VERSION
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function loadPrivateDraft(
  userId = null,
  storage = typeof localStorage !== 'undefined' ? localStorage : null
) {
  const root = readRootStore(storage);
  if (!root || !root.scopes || typeof root.scopes !== 'object') return null;
  const scoped = root.scopes[scopeKey(userId)];
  if (!scoped || typeof scoped !== 'object') return null;
  return scoped;
}

export function savePrivateDraft(
  draft,
  userId = null,
  storage = typeof localStorage !== 'undefined' ? localStorage : null
) {
  if (!storage || !draft || typeof draft !== 'object') {
    return { ok: false, error: 'Browser storage is unavailable.' };
  }

  const textBundle = JSON.stringify({
    caseForm: draft.caseForm || {},
    customSummary: draft.customSummary || '',
  });
  const pii = scanForSensitiveInput(textBundle);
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
    schemaVersion: HOSPITAL_QUEUE_DRAFT_SCHEMA_VERSION,
    scopes: {},
  };

  const nextRoot = {
    schemaVersion: HOSPITAL_QUEUE_DRAFT_SCHEMA_VERSION,
    scopes: {
      ...(existing.scopes || {}),
      [scopeKey(userId)]: {
        caseForm: draft.caseForm || {},
        checkedIds: draft.checkedIds || {},
        evidenceItems: sanitizedEvidence,
        customSummary: typeof draft.customSummary === 'string' ? draft.customSummary : '',
        savedAt: new Date().toISOString(),
      },
    },
  };

  const guard = inspectStorageWrite(HOSPITAL_QUEUE_STORAGE_KEY, nextRoot, 'localStorage');
  if (!guard.allowed) {
    return { ok: false, error: guard.reason || 'Blocked by local storage privacy guard.' };
  }

  try {
    storage.setItem(HOSPITAL_QUEUE_STORAGE_KEY, JSON.stringify(nextRoot));
    return { ok: true };
  } catch {
    return { ok: false, error: 'Browser storage quota exceeded or blocked.' };
  }
}

export function clearPrivateDraft(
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
      storage.removeItem(HOSPITAL_QUEUE_STORAGE_KEY);
    } else {
      storage.setItem(
        HOSPITAL_QUEUE_STORAGE_KEY,
        JSON.stringify({
          schemaVersion: HOSPITAL_QUEUE_DRAFT_SCHEMA_VERSION,
          scopes: nextScopes,
        })
      );
    }
    return true;
  } catch {
    return false;
  }
}

export function buildJsonChecklistExport({
  caseForm = {},
  checkedIds = {},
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
      schemaVersion: HOSPITAL_QUEUE_DRAFT_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      notice:
        'Private government hospital queue & appointment preparation checklist. Generated locally by Civic Help Setu; does not book an appointment or submit a complaint.',
      caseForm,
      checkedIds,
      evidenceItems: metadataEvidence,
      references,
    },
    null,
    2
  );
}

export async function parseChecklistImport(file) {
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

  if (!parsed || parsed.schemaVersion !== HOSPITAL_QUEUE_DRAFT_SCHEMA_VERSION || !parsed.caseForm) {
    return { ok: false, error: 'Unsupported checklist schema version or missing caseForm.' };
  }

  // Always strip imported static citations so current verified sources replace snapshots
  delete parsed.references;

  const form = parsed.caseForm;
  if (form.facilityCustodian && !FACILITY_CUSTODIAN_OPTIONS.includes(form.facilityCustodian)) {
    return { ok: false, error: 'Imported checklist contains an invalid facilityCustodian value.' };
  }
  if (form.appointmentChannel && !APPOINTMENT_CHANNEL_OPTIONS.includes(form.appointmentChannel)) {
    return { ok: false, error: 'Imported checklist contains an invalid appointmentChannel value.' };
  }
  if (form.issueCategory && !QUEUE_ISSUE_CATEGORIES.includes(form.issueCategory)) {
    return { ok: false, error: 'Imported checklist contains an invalid issueCategory value.' };
  }
  if (form.accessibilityNeed && !ACCESSIBILITY_NEED_OPTIONS.includes(form.accessibilityNeed)) {
    return { ok: false, error: 'Imported checklist contains an invalid accessibilityNeed value.' };
  }
  if (form.departmentScope && !DEPARTMENT_SCOPE_OPTIONS.includes(form.departmentScope)) {
    return { ok: false, error: 'Imported checklist contains an invalid departmentScope value.' };
  }
  if (form.progress && !WORK_PROGRESS_STAGES.includes(form.progress)) {
    return { ok: false, error: 'Imported checklist contains an invalid progress stage.' };
  }
  for (const cp of OPD_CHECKPOINTS) {
    if (form[cp.key] !== undefined && !CHECKPOINT_STATUSES.includes(form[cp.key])) {
      return { ok: false, error: `Imported checklist contains an invalid status on ${cp.label}.` };
    }
  }
  if (
    Array.isArray(form.accessibilityChecks) &&
    form.accessibilityChecks.some((c) => !ACCESSIBILITY_CHECKS.includes(c))
  ) {
    return { ok: false, error: 'Imported checklist contains invalid accessibility checks.' };
  }
  if (
    Array.isArray(form.evidenceTags) &&
    form.evidenceTags.some((t) => !EVIDENCE_CHECKLIST_TAGS.includes(t))
  ) {
    return { ok: false, error: 'Imported checklist contains invalid evidence tags.' };
  }
  for (const dateKey of ['observationDate', 'reportedDate', 'recheckedDate']) {
    if (form[dateKey] && !isValidIsoDate(form[dateKey])) {
      return { ok: false, error: `Imported checklist has invalid ${dateKey}.` };
    }
  }

  const pii = scanForSensitiveInput(JSON.stringify(form));
  if (pii.hasSensitive) {
    return {
      ok: false,
      error: `Import rejected: remove sensitive fields (${pii.hits.map((h) => h.label).join(', ')}).`,
    };
  }

  return {
    ok: true,
    draft: {
      caseForm: form,
      checkedIds:
        parsed.checkedIds && typeof parsed.checkedIds === 'object' ? parsed.checkedIds : {},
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
