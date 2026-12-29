/**
 * Identity protection, PII screening/redaction, private evidence validation,
 * metadata stripping, public-safe projections, and formula-safe exports (#6855).
 *
 * Reuses safePlainText and safeHttpUrl from src/utils/safeContent.js so all
 * dynamic text and URLs follow repository security policy.
 */

import { sanitizePlainText, safeHttpUrl } from '../../utils/safeContent.js';
import {
  DEPTH_RANGE_BY_ID,
  EVIDENCE_POLICY,
  OBSTRUCTION_BY_ID,
  roundCoarseCoordinate,
} from './schemas.js';

const PII_PATTERNS = Object.freeze([
  { code: 'aadhaar', label: 'Aadhaar-like 12-digit number', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g },
  { code: 'pan', label: 'PAN identifier', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g },
  { code: 'email', label: 'Email address', regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g },
  { code: 'indian_phone', label: 'Phone number', regex: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g },
  { code: 'upi', label: 'UPI handle', regex: /\b[A-Za-z0-9._-]{2,}@(?:upi|okaxis|okicici|oksbi|okhdfcbank|ybl|ibl|axl|paytm)\b/gi },
  { code: 'ifsc', label: 'Bank IFSC code', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g },
  { code: 'exact_address', label: 'Exact house / flat / door number', regex: /\b(?:flat|house|h\.?\s*no\.?|door\s*no\.?|apt|apartment|plot\s*no\.?)\s*[:#-]?\s*[A-Za-z0-9/-]{1,12}\b/gi },
  { code: 'vehicle_plate', label: 'Vehicle registration plate', regex: /\b[A-Z]{2}[\s-]?\d{1,2}[\s-]?[A-Z]{1,3}[\s-]?\d{4}\b/g },
  { code: 'secret_token', label: 'OTP / PIN / password value', regex: /\b(?:otp|pin|password|passcode)\s*[:=-]\s*\S+/gi },
]);

const FORBIDDEN_PUBLIC_KEYS = new Set([
  'reporterName',
  'reporterEmail',
  'reporterPhone',
  'phone',
  'email',
  'aadhaar',
  'pan',
  'upi',
  'ifsc',
  'houseNumber',
  'flatNumber',
  'rawFilename',
  'rawNotes',
  'previewUrl',
  'blob',
  'dataUrl',
  'ipAddress',
]);

/**
 * Scans free text for personal or sensitive identifiers without storing raw matches.
 */
export function scanForSensitiveData(input) {
  const clean = sanitizePlainText(input || '', { max: 2000, multiline: true });
  if (!clean) {
    return { hasSensitiveData: false, findings: [], sanitizedText: '' };
  }

  const findings = [];
  let redacted = clean;

  for (const rule of PII_PATTERNS) {
    const matches = clean.match(rule.regex);
    if (matches && matches.length > 0) {
      findings.push({
        code: rule.code,
        label: rule.label,
        count: matches.length,
      });
      redacted = redacted.replace(rule.regex, `[REDACTED:${rule.code.toUpperCase()}]`);
    }
  }

  return {
    hasSensitiveData: findings.length > 0,
    findings,
    sanitizedText: redacted,
  };
}

/**
 * Validates file extension, MIME type, size limit, and magic-byte signature.
 * Never reads or uploads raw files to any remote server.
 */
export function detectMagicBytes(bytes) {
  if (!bytes || bytes.length < 4) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) return 'application/pdf';
  return null;
}

function getExtension(name) {
  const idx = String(name || '').lastIndexOf('.');
  return idx >= 0 ? String(name).slice(idx).toLowerCase() : '';
}

/**
 * Validates an optional local evidence file and attempts metadata stripping for
 * raster images via canvas re-encoding when browser APIs exist.
 * Returns only privacy-safe metadata (no raw filename or remote URL).
 */
export async function validateEvidenceFile(file, existingCount = 0) {
  if (existingCount >= EVIDENCE_POLICY.maxFiles) {
    return { ok: false, error: `Maximum ${EVIDENCE_POLICY.maxFiles} evidence items allowed per draft.` };
  }
  if (!file || typeof file.size !== 'number') {
    return { ok: false, error: 'Unsupported file object.' };
  }
  const ext = getExtension(file.name);
  if (!EVIDENCE_POLICY.allowedExtensions.includes(ext)) {
    return { ok: false, error: 'Only JPG, PNG, WebP images or PDF files are accepted.' };
  }
  if (!EVIDENCE_POLICY.allowedMimeTypes.includes(file.type)) {
    return { ok: false, error: `Unsupported file type (${file.type || 'unknown'}).` };
  }
  if (file.size <= 0 || file.size > EVIDENCE_POLICY.maxBytesPerFile) {
    return { ok: false, error: 'File must be non-empty and no larger than 5 MB.' };
  }

  let detectedMime = null;
  if (typeof file.slice === 'function') {
    try {
      const header = await file.slice(0, 16).arrayBuffer();
      detectedMime = detectMagicBytes(new Uint8Array(header));
    } catch {
      detectedMime = null;
    }
  }

  if (detectedMime && detectedMime !== file.type) {
    return {
      ok: false,
      error: `File content signature (${detectedMime}) does not match declared type (${file.type}).`,
    };
  }

  let metadataStripped = false;
  let finalMime = detectedMime || file.type;
  let dimensionsLabel = null;
  let limitationNote = 'Stored locally as metadata only (bytes are not uploaded).';

  if (finalMime.startsWith('image/') && typeof createImageBitmap === 'function' && typeof document !== 'undefined') {
    try {
      const bitmap = await createImageBitmap(file);
      if (bitmap.width > EVIDENCE_POLICY.maxImageDimension || bitmap.height > EVIDENCE_POLICY.maxImageDimension) {
        bitmap.close?.();
        return {
          ok: false,
          error: `Image dimensions (${bitmap.width}×${bitmap.height}) exceed max ${EVIDENCE_POLICY.maxImageDimension}px.`,
        };
      }
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(bitmap, 0, 0);
        metadataStripped = true;
        dimensionsLabel = `${bitmap.width}×${bitmap.height}px`;
        limitationNote = 'Canvas re-encode strips EXIF/GPS metadata; faces, plates, and text inside images are NOT automatically blurred.';
      }
      bitmap.close?.();
    } catch {
      metadataStripped = false;
      limitationNote = 'In-browser EXIF stripping unavailable here; remove GPS tags manually before sharing anywhere.';
    }
  } else if (finalMime === 'application/pdf') {
    limitationNote = 'PDF metadata cannot be stripped in-browser; do not attach PDFs containing personal names or addresses.';
  } else {
    limitationNote = 'EXIF stripping requires browser image-decoding APIs; inspect photos manually before sharing outside this device.';
  }

  return {
    ok: true,
    item: {
      id: `EV-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      mimeType: finalMime,
      sizeBytes: file.size,
      dimensionsLabel,
      metadataStripped,
      localOnly: true,
      limitationNote,
    },
  };
}

export function formatBytes(bytes) {
  const num = Number(bytes);
  if (!Number.isFinite(num) || num <= 0) return '0 B';
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Projects a report record into a public-safe summary.
 * Withheld/sensitive reports return null and are never exposed publicly.
 */
export function toPublicReportSummary(report) {
  if (!report || typeof report !== 'object') return null;
  if (report.withheldFromPublic || report.privacyStatus === 'redacted_sensitive') {
    return null;
  }

  const lat = roundCoarseCoordinate(report.coordinates?.lat);
  const lng = roundCoarseCoordinate(report.coordinates?.lng);
  const landmarkScan = scanForSensitiveData(report.landmarkArea || '');
  const notesScan = scanForSensitiveData(report.notes || '');

  return {
    id: String(report.id || ''),
    jurisdictionId: String(report.jurisdictionId || ''),
    stateId: String(report.stateId || ''),
    districtId: String(report.districtId || ''),
    wardId: String(report.wardId || ''),
    wardLabel: sanitizePlainText(report.wardLabel || '', { max: 120, multiline: false }),
    observedDate: String(report.observedDate || '').slice(0, 10),
    timeWindow: String(report.timeWindow || 'unknown'),
    depthRangeId: DEPTH_RANGE_BY_ID[report.depthRangeId] ? report.depthRangeId : 'unknown',
    depthLabel: DEPTH_RANGE_BY_ID[report.depthRangeId]?.label || DEPTH_RANGE_BY_ID.unknown.label,
    obstructionId: OBSTRUCTION_BY_ID[report.obstructionId] ? report.obstructionId : 'unknown_obstruction',
    obstructionLabel: OBSTRUCTION_BY_ID[report.obstructionId]?.label || OBSTRUCTION_BY_ID.unknown_obstruction.label,
    gridCell: lat !== null && lng !== null ? { lat, lng } : null,
    landmarkArea: landmarkScan.hasSensitiveData ? '[Redacted landmark area]' : landmarkScan.sanitizedText,
    notesSummary: notesScan.sanitizedText,
    evidenceCount: Array.isArray(report.evidence) ? report.evidence.length : 0,
    dataLayer: 'community_submitted',
    isDemo: Boolean(report.isDemo),
  };
}

/**
 * Recursively strips forbidden sensitive keys before JSON export.
 */
export function stripForbiddenKeys(value, depth = 0) {
  if (depth > 6 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((entry) => stripForbiddenKeys(entry, depth + 1));
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    if (FORBIDDEN_PUBLIC_KEYS.has(k)) continue;
    out[k] = stripForbiddenKeys(v, depth + 1);
  }
  return out;
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) for CSV exports.
 */
export function escapeCsvCell(value) {
  const str = sanitizePlainText(value === null || value === undefined ? '' : String(value), {
    max: 500,
    multiline: false,
  });
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildPublicCsvExport(publicSummaries, clustersByReportId = new Map()) {
  const headers = [
    'ClusterID',
    'ReportID',
    'State',
    'District',
    'Ward',
    'ObservedDate',
    'DepthRange',
    'Obstruction',
    'CoarseLat',
    'CoarseLng',
    'EvidenceCount',
    'DemoRecord',
  ];
  const rows = [headers.join(',')];
  for (const item of publicSummaries) {
    if (!item) continue;
    rows.push(
      [
        clustersByReportId.get(item.id) || item.id,
        item.id,
        item.stateId,
        item.districtId,
        item.wardLabel,
        item.observedDate,
        item.depthLabel,
        item.obstructionLabel,
        item.gridCell ? item.gridCell.lat.toFixed(3) : '',
        item.gridCell ? item.gridCell.lng.toFixed(3) : '',
        String(item.evidenceCount || 0),
        item.isDemo ? 'yes' : 'no',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return rows.join('\n');
}

export function buildPlainTextSummary(wardTrends, sources, scopeNotice) {
  const lines = [
    'URBAN FLOODING HOTSPOT & DRAINAGE ACCOUNTABILITY SUMMARY (LOCAL DRAFT)',
    'STATUS: NOT SUBMITTED TO ANY GOVERNMENT AUTHORITY',
    scopeNotice,
    '',
    'WARD TRENDS (DEDUPLICATED)',
    '-------------------------',
  ];

  for (const trend of wardTrends) {
    lines.push(
      `- ${trend.state} / ${trend.district} / ${trend.wardLabel}: ${trend.deduplicatedIncidents} unique incident(s) (${trend.rawReportCount} raw reports, ${trend.duplicateCount} merged) | Max depth: ${trend.maxDepthLabel} | Top obstruction: ${trend.topObstructionLabel} | Official data: ${trend.officialStatusLabel}`
    );
  }

  lines.push('', 'AUTHORITATIVE SOURCES & FRESHNESS', '---------------------------------');
  for (const src of sources) {
    const safeUrl = safeHttpUrl(src.url) || 'Unavailable';
    lines.push(
      `- ${src.authority} (${src.jurisdiction}) | v${src.version} | Last verified: ${src.lastVerifiedDate} | Status: ${src.effectiveStatusLabel} | URL: ${safeUrl}`
    );
  }

  return lines.join('\n');
}
