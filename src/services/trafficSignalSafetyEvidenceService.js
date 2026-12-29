/**
 * Privacy-preserving local evidence preparation and per-user isolated draft
 * storage for the Traffic Signal Failure and Junction Safety Incident
 * Coordination System (#4300).
 *
 * Guarantees:
 *  - Validates file extension, MIME type, size (<= 2 MB), magic bytes, and
 *    PNG dimensions; rejects executables, HTML, SVG, scripts, and malformed files.
 *  - Strips raster EXIF/GPS/comment/text metadata via canvas redraw and/or
 *    binary JPEG/PNG stripping (`imageMetadataStripper.js`); never writes raw
 *    bytes to localStorage or transmits files to any server.
 *  - Explicitly discloses remaining visual/PDF exposure (faces, vehicle number
 *    plates, shop signs, street names, and PDF document metadata).
 *  - Isolates browser localStorage per signed-in user ID vs guest scope, guarded
 *    by `inspectStorageWrite` against `STORAGE_INVENTORY_ALLOWLIST`.
 */

import {
  CROSSING_SAFETY_CHECKS,
  EVIDENCE_CHECKLIST_TAGS,
  EVIDENCE_POLICY,
  INCIDENT_CATEGORIES,
  OBSERVATION_TIME_WINDOWS,
  REPAIR_PROGRESS_STAGES,
  ROAD_OWNER_OPTIONS,
  SIGNAL_ARM_STATES,
  SIGNAL_SAFETY_DRAFT_SCHEMA_VERSION,
  SIGNAL_SAFETY_STORAGE_KEY,
} from '../constants/trafficSignalSafety.js';
import {
  getSignalSafetyLocalAreas,
  isValidIsoDate,
  scanForSensitiveInput,
} from './trafficSignalSafetyEngine.js';
import { inspectStorageWrite } from './sensitiveStorageGuardService.js';
import {
  stripJpegMetadataBytes,
  stripPngMetadataBytes,
} from '../utils/imageMetadataStripper.js';
import { sanitizePlainText } from '../utils/safeContent.js';
import { SIGNAL_SAFETY_SUPPORTED_STATES } from '../data/trafficSignalSafetyCatalog.js';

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
    return null;
  }

  let objectUrl = '';
  try {
    objectUrl = URL.createObjectURL(file);
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image load failed'));
      el.src = objectUrl;
    });
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (
      !width ||
      !height ||
      width > EVIDENCE_POLICY.maxImageDimensionPx ||
      height > EVIDENCE_POLICY.maxImageDimensionPx
    ) {
      return {
        dimensionError: `Image dimensions must not exceed ${EVIDENCE_POLICY.maxImageDimensionPx}×${EVIDENCE_POLICY.maxImageDimensionPx} px.`,
      };
    }

    const canvas = document.createElement('canvas');
    if (!canvas || typeof canvas.getContext !== 'function') return null;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, width, height);

    const outMime = mimeType === 'image/png' ? 'image/png' : 'image/jpeg';
    const blob = await new Promise((resolve) => {
      if (typeof canvas.toBlob !== 'function') {
        resolve(null);
        return;
      }
      canvas.toBlob((res) => resolve(res), outMime, 0.88);
    });
    if (!blob) return null;
    return {
      ok: true,
      width,
      height,
      previewUrl: URL.createObjectURL(blob),
      strippedVia: 'canvas_redraw',
    };
  } catch {
    return null;
  } finally {
    if (objectUrl && typeof URL?.revokeObjectURL === 'function') {
      URL.revokeObjectURL(objectUrl);
    }
  }
}

export async function validateAndPrepareEvidenceFile(file, { existingCount = 0 } = {}) {
  if (!file) return { ok: false, error: 'No file selected.' };
  if (existingCount >= EVIDENCE_POLICY.maxFiles) {
    return {
      ok: false,
      error: `Maximum of ${EVIDENCE_POLICY.maxFiles} local evidence entries reached.`,
    };
  }

  const rawName = typeof file.name === 'string' ? file.name.trim() : 'evidence';
  const extMatch = /\.([a-z0-9]+)$/i.exec(rawName);
  const ext = extMatch ? `.${extMatch[1].toLowerCase()}` : '';
  const mimeType = typeof file.type === 'string' ? file.type.toLowerCase() : '';

  if (
    !EVIDENCE_POLICY.allowedExtensions.includes(ext) ||
    !EVIDENCE_POLICY.allowedMimeTypes.includes(mimeType)
  ) {
    return {
      ok: false,
      error: `Unsupported file type. Allowed formats: ${EVIDENCE_POLICY.allowedExtensions.join(', ')}. Executables, HTML, and SVG files are rejected.`,
    };
  }

  if (typeof file.size !== 'number' || file.size <= 0) {
    return { ok: false, error: 'Selected file is empty.' };
  }
  if (file.size > EVIDENCE_POLICY.maxFileBytes) {
    return {
      ok: false,
      error: `File exceeds the ${formatFileSize(EVIDENCE_POLICY.maxFileBytes)} size limit.`,
    };
  }

  const bytes = await readFileBytes(file);
  if (
    (bytes[0] === 0x4d && bytes[1] === 0x5a) ||
    (bytes[0] === 0x7f && bytes[1] === 0x45 && bytes[2] === 0x4c && bytes[3] === 0x46) ||
    (bytes[0] === 0x23 && bytes[1] === 0x21)
  ) {
    return { ok: false, error: 'Executable or script content rejected.' };
  }

  const headText = new TextDecoder('utf-8', { fatal: false })
    .decode(bytes.subarray(0, Math.min(bytes.length, 256)))
    .trimStart()
    .toLowerCase();
  if (
    headText.startsWith('<svg') ||
    headText.startsWith('<?xml') ||
    headText.startsWith('<!doctype') ||
    headText.startsWith('<html') ||
    headText.includes('<script')
  ) {
    return { ok: false, error: 'HTML, XML, or SVG content is blocked for safety.' };
  }

  if (!matchesMagicBytes(bytes, mimeType)) {
    return {
      ok: false,
      error: 'File content signature does not match the declared file type.',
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
    'PDF metadata properties (author, creator, timestamps) cannot be stripped automatically in-browser. Check before sharing externally.';

  if (mimeType.startsWith('image/')) {
    const canvasRes = await stripImageMetadataViaCanvas(file, mimeType);
    if (canvasRes?.dimensionError) {
      return { ok: false, error: canvasRes.dimensionError };
    }
    if (canvasRes?.ok) {
      metadataStripped = true;
      strippedVia = canvasRes.strippedVia;
      previewUrl = canvasRes.previewUrl;
      width = canvasRes.width;
      height = canvasRes.height;
    } else if (mimeType === 'image/jpeg') {
      const binRes = stripJpegMetadataBytes(bytes);
      if (binRes.ok) {
        metadataStripped = true;
        strippedVia = 'binary_segment_strip';
      }
    } else if (mimeType === 'image/png') {
      const binRes = stripPngMetadataBytes(bytes);
      if (binRes.ok) {
        metadataStripped = true;
        strippedVia = 'binary_chunk_strip';
      }
    }

    remainingExposureNote = metadataStripped
      ? 'EXIF/GPS/camera tags stripped locally; visible vehicle number plates, faces, shop signs, and road names in the pixels remain and require manual cropping or masking.'
      : 'Image metadata could not be stripped automatically in this environment; crop/mask sensitive details before sharing externally.';
  }

  const cleanFileName = sanitizePlainText(rawName, { max: 80, multiline: false }) || `evidence${ext}`;
  const namePii = scanForSensitiveInput(cleanFileName);
  const safeDisplayName = namePii.hasSensitive ? `redacted-intersection-evidence${ext}` : cleanFileName;

  return {
    ok: true,
    item: {
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      fileName: safeDisplayName,
      mimeType,
      sizeBytes: file.size,
      sizeLabel: formatFileSize(file.size),
      width,
      height,
      metadataStripped,
      strippedVia,
      remainingExposureNote,
      previewUrl,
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
        // Ignore stale preview handles
      }
    }
  }
}

export function getUserStorageScope(userId = null) {
  return userId ? `user:${String(userId)}` : 'guest';
}

function readScopeMap() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(SIGNAL_SAFETY_STORAGE_KEY) : null;
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function sanitizeDraftPayload(payload = {}) {
  const form = payload.caseForm || {};
  const state = [...SIGNAL_SAFETY_SUPPORTED_STATES, 'Other / Unlisted State or UT'].includes(form.state)
    ? form.state : 'Other / Unlisted State or UT';
  const district = getSignalSafetyLocalAreas(state).districts.includes(form.district) ? form.district : '';
  const municipality = getSignalSafetyLocalAreas(state, undefined, district).municipalities.includes(form.municipality)
    ? form.municipality : '';
  const cleanForm = {
    state,
    district,
    municipality,
    roadOwner: ROAD_OWNER_OPTIONS.includes(form.roadOwner) ? form.roadOwner : 'unknown',
    incidentCategory: INCIDENT_CATEGORIES.includes(form.incidentCategory)
      ? form.incidentCategory
      : 'not_selected',
    timeWindow: OBSERVATION_TIME_WINDOWS.includes(form.timeWindow)
      ? form.timeWindow
      : 'morning_peak',
    corridorNote: sanitizePlainText(form.corridorNote || '', { max: 140, multiline: false }),
    north: SIGNAL_ARM_STATES.includes(form.north) ? form.north : 'Unchecked',
    south: SIGNAL_ARM_STATES.includes(form.south) ? form.south : 'Unchecked',
    east: SIGNAL_ARM_STATES.includes(form.east) ? form.east : 'Unchecked',
    west: SIGNAL_ARM_STATES.includes(form.west) ? form.west : 'Unchecked',
    pedestrian: SIGNAL_ARM_STATES.includes(form.pedestrian) ? form.pedestrian : 'Unchecked',
    safetyChecks: Array.isArray(form.safetyChecks)
      ? form.safetyChecks.filter((c) => CROSSING_SAFETY_CHECKS.includes(c))
      : [],
    evidenceTags: Array.isArray(form.evidenceTags)
      ? form.evidenceTags.filter((t) => EVIDENCE_CHECKLIST_TAGS.includes(t))
      : [],
    progress: REPAIR_PROGRESS_STAGES.includes(form.progress)
      ? form.progress
      : 'Preparing observation',
    observationDate: isValidIsoDate(form.observationDate) ? form.observationDate : '',
    reportedDate: isValidIsoDate(form.reportedDate) ? form.reportedDate : '',
    recheckedDate: isValidIsoDate(form.recheckedDate) ? form.recheckedDate : '',
    userNotes: sanitizePlainText(form.userNotes || '', { max: 600, multiline: true }),
  };

  const checkedIds = {};
  if (payload.checkedIds && typeof payload.checkedIds === 'object') {
    for (const [k, v] of Object.entries(payload.checkedIds)) {
      if (v === true) checkedIds[sanitizePlainText(k, { max: 40, multiline: false })] = true;
    }
  }

  const evidenceItems = Array.isArray(payload.evidenceItems)
    ? payload.evidenceItems.slice(0, EVIDENCE_POLICY.maxFiles).map((item) => ({
        id: sanitizePlainText(item.id || '', { max: 40, multiline: false }),
        fileName: sanitizePlainText(item.fileName || 'evidence', { max: 80, multiline: false }),
        mimeType: sanitizePlainText(item.mimeType || '', { max: 40, multiline: false }),
        sizeBytes: Number(item.sizeBytes) || 0,
        sizeLabel: sanitizePlainText(item.sizeLabel || '', { max: 20, multiline: false }),
        width: Number.isInteger(item.width) ? item.width : null,
        height: Number.isInteger(item.height) ? item.height : null,
        metadataStripped: Boolean(item.metadataStripped),
        strippedVia: sanitizePlainText(item.strippedVia || 'none', { max: 32, multiline: false }),
        remainingExposureNote: sanitizePlainText(item.remainingExposureNote || '', {
          max: 240,
          multiline: false,
        }),
        previewUrl: null,
      }))
    : [];

  return {
    schemaVersion: SIGNAL_SAFETY_DRAFT_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
    caseForm: cleanForm,
    checkedIds,
    evidenceItems,
    customSummary: sanitizePlainText(payload.customSummary || '', { max: 6500, multiline: true }),
  };
}

export function savePrivateDraft(payload, userId = null) {
  const sanitized = sanitizeDraftPayload(payload);
  const piiCheck = scanForSensitiveInput(
    `${sanitized.caseForm.corridorNote}\n${sanitized.caseForm.userNotes}\n${sanitized.customSummary}`
  );
  if (piiCheck.hasSensitive) {
    return {
      ok: false,
      error: `Personal or vehicle identifiers blocked before saving locally (${piiCheck.hits.map((h) => h.label).join(', ')}).`,
    };
  }

  const scope = getUserStorageScope(userId);
  const nextMap = {
    ...readScopeMap(),
    [scope]: sanitized,
  };

  const guard = inspectStorageWrite(SIGNAL_SAFETY_STORAGE_KEY, nextMap, 'localStorage');
  if (!guard.allowed) {
    return { ok: false, error: guard.reason };
  }

  try {
    if (typeof localStorage === 'undefined') {
      return { ok: false, error: 'Browser localStorage is unavailable.' };
    }
    localStorage.setItem(SIGNAL_SAFETY_STORAGE_KEY, JSON.stringify(nextMap));
    return { ok: true, draft: sanitized };
  } catch {
    return { ok: false, error: 'Could not save draft in browser storage.' };
  }
}

export function loadPrivateDraft(userId = null) {
  const scope = getUserStorageScope(userId);
  const map = readScopeMap();
  const entry = map[scope];
  if (!entry || typeof entry !== 'object') return null;
  return sanitizeDraftPayload(entry);
}

export function clearPrivateDraft(userId = null) {
  const scope = getUserStorageScope(userId);
  const map = readScopeMap();
  delete map[scope];
  try {
    if (typeof localStorage === 'undefined') return;
    if (Object.keys(map).length === 0) {
      localStorage.removeItem(SIGNAL_SAFETY_STORAGE_KEY);
    } else {
      localStorage.setItem(SIGNAL_SAFETY_STORAGE_KEY, JSON.stringify(map));
    }
  } catch {
    // Ignore storage removal failure
  }
}

export function buildJsonChecklistExport({
  caseForm,
  checkedIds,
  evidenceItems,
  references = [],
} = {}) {
  const safeDraft = sanitizeDraftPayload({ caseForm, checkedIds, evidenceItems });
  return JSON.stringify(
    {
      schemaVersion: SIGNAL_SAFETY_DRAFT_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      notice:
        'Unverified resident observation checklist — not an official government filing. Verified official references are re-attached from the current catalog on restore.',
      draft: safeDraft,
      references: (references || []).slice(0, 8),
    },
    null,
    2
  );
}

export async function parseChecklistImport(file) {
  if (!file) return { ok: false, error: 'Select a JSON backup file.' };
  if (file.size > 256 * 1024) {
    return { ok: false, error: 'Checklist backup JSON must be under 256 KB.' };
  }
  try {
    const text =
      typeof file.text === 'function'
        ? await file.text()
        : new TextDecoder().decode(await readFileBytes(file));
    const parsed = JSON.parse(text);
    const candidate = parsed?.draft || parsed;
    if (!candidate || typeof candidate !== 'object' || !candidate.caseForm) {
      return { ok: false, error: 'Invalid checklist backup format.' };
    }
    const sanitized = sanitizeDraftPayload(candidate);
    const piiCheck = scanForSensitiveInput(
      `${sanitized.caseForm.corridorNote}\n${sanitized.caseForm.userNotes}`
    );
    if (piiCheck.hasSensitive) {
      return {
        ok: false,
        error: 'Imported backup contains personal or vehicle identifiers and was rejected.',
      };
    }
    return { ok: true, draft: sanitized };
  } catch {
    return { ok: false, error: 'Could not parse checklist JSON file.' };
  }
}

export function triggerSafeDownload(content, fileName, mimeType = 'text/plain;charset=utf-8') {
  if (typeof document === 'undefined' || typeof URL?.createObjectURL !== 'function') return false;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
  return true;
}
