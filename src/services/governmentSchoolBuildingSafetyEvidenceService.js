/**
 * @file governmentSchoolBuildingSafetyEvidenceService.js
 * @description Privacy-first local evidence validation and metadata stripping for
 * the Government School Building Safety and Essential Facilities Audit (#4290).
 *
 * Reuses `attachmentSafeUploadService.js` magic-byte checks, binary EXIF/GPS/XMP/IPTC/
 * PDF-DocInfo scrubbing, executable/corrupt/active-PDF rejection, and SHA-256 hashing.
 * Adds child-privacy attestation enforcement and explicit remaining-exposure warnings.
 * Raw file bytes stay strictly in browser session memory and are never persisted.
 */

import {
  prepareAttachment,
  sniffType,
  REMOVED_TEXT,
  WARNING_TEXT,
  formatBytes,
} from './attachmentSafeUploadService.js';

const MB = 1024 * 1024;

export const SCHOOL_SAFETY_EVIDENCE_POLICY = Object.freeze({
  schema: 'attachment-upload-policy/1',
  allowedTypes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
  maxInputBytes: 5 * MB,
  maxOutputBytes: 5 * MB,
  maxFiles: 5,
  maxTotalBytes: 15 * MB,
  maxImageEdgePx: 2048,
  targetImageBytes: Math.floor(1.5 * MB),
  officialSource: 'Civic Help Setu School Safety Local Evidence Policy',
  lastVerifiedAt: '2026-12-20T00:00:00.000Z',
});

export const EVIDENCE_PRIVACY_DISCLOSURE =
  'Before attaching files: files are validated and stripped of camera/GPS/EXIF metadata locally in your browser. Raw files are NEVER uploaded to Civic Help Setu servers or stored in browser localStorage. Visual content inside a photo (school boards, room numbers, reflections) or embedded PDF XMP packets remain visible if you later submit the file to an official portal—never capture student faces, names, or personal identity documents.';

const DANGEROUS_EXTENSIONS = /\.(?:exe|msi|bat|cmd|sh|bash|zsh|ps1|js|mjs|cjs|vbs|scr|dll|so|dylib|svg|html|htm|php|py|rb|jar|apk)$/i;

function hasExecutableSignature(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 4) return false;
  // MZ (Windows PE/EXE), ELF, Mach-O, Shebang (#!), ZIP/JAR, XML/SVG/HTML text
  if (bytes[0] === 0x4d && bytes[1] === 0x5a) return true;
  if (bytes[0] === 0x7f && bytes[1] === 0x45 && bytes[2] === 0x4c && bytes[3] === 0x46) return true;
  if (bytes[0] === 0x23 && bytes[1] === 0x21) return true;
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) return true;
  const head = String.fromCharCode(...bytes.subarray(0, Math.min(bytes.length, 64))).trimStart().toLowerCase();
  if (head.startsWith('<svg') || head.startsWith('<html') || head.startsWith('<!doctype') || head.startsWith('<script')) {
    return true;
  }
  return false;
}

async function canvasReencodeEncoder(strippedBytes, targetMime, { maxEdge, quality }) {
  if (
    typeof document === 'undefined' ||
    typeof Image === 'undefined' ||
    typeof URL?.createObjectURL !== 'function'
  ) {
    throw new Error('Canvas unavailable');
  }
  const blob = new Blob([strippedBytes], { type: targetMime });
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decode failed'));
      el.src = objectUrl;
    });
    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;
    if (Math.max(width, height) > maxEdge) {
      const scale = maxEdge / Math.max(width, height);
      width = Math.max(1, Math.round(width * scale));
      height = Math.max(1, Math.round(height * scale));
    }
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    ctx.drawImage(img, 0, 0, width, height);
    const outBlob = await new Promise((resolve) => canvas.toBlob(resolve, targetMime, quality));
    if (!outBlob) throw new Error('Canvas encoding failed');
    const buffer = await outBlob.arrayBuffer();
    return { bytes: new Uint8Array(buffer), width, height };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Validates, rejects executables/unsupported types, strips image/PDF metadata,
 * and returns sanitized metadata + session-only stripped object URL (never persisted).
 */
export async function validateAndSanitizeSchoolEvidence(
  fileInput,
  {
    noMinorFacesOrPiiConfirmed = false,
    existingItems = [],
    useCanvasReencode = typeof document !== 'undefined' && typeof Image !== 'undefined',
  } = {}
) {
  if (!noMinorFacesOrPiiConfirmed) {
    return {
      ok: false,
      error: {
        code: 'CHILD_PRIVACY_CONFIRMATION_REQUIRED',
        message:
          'Confirm that the file shows only physical school facilities and contains no student faces, names, or personal identity records before attaching.',
      },
    };
  }

  const name = String(fileInput?.name || 'facility-evidence');
  if (DANGEROUS_EXTENSIONS.test(name)) {
    return {
      ok: false,
      error: {
        code: 'EXECUTABLE_REJECTED',
        message: `File "${name}" has an executable or active-markup extension and was rejected safely.`,
      },
    };
  }

  if (existingItems.length >= SCHOOL_SAFETY_EVIDENCE_POLICY.maxFiles) {
    return {
      ok: false,
      error: {
        code: 'TOO_MANY_FILES',
        message: `Maximum ${SCHOOL_SAFETY_EVIDENCE_POLICY.maxFiles} evidence attachments allowed per draft.`,
      },
    };
  }

  let bytes;
  try {
    if (fileInput?.bytes instanceof Uint8Array || fileInput?.bytes instanceof ArrayBuffer) {
      bytes = fileInput.bytes instanceof Uint8Array ? fileInput.bytes : new Uint8Array(fileInput.bytes);
    } else if (typeof fileInput?.arrayBuffer === 'function') {
      bytes = new Uint8Array(await fileInput.arrayBuffer());
    } else {
      bytes = new Uint8Array(0);
    }
  } catch {
    return {
      ok: false,
      error: { code: 'READ_FAILED', message: 'Unable to read the selected file bytes.' },
    };
  }

  if (hasExecutableSignature(bytes) || !sniffType(bytes)) {
    return {
      ok: false,
      error: {
        code: 'UNSUPPORTED_OR_EXECUTABLE_CONTENT',
        message:
          'Unsupported, executable, or active-markup content detected by file signature. Only JPEG, PNG, WebP photos or non-encrypted, script-free PDFs are accepted.',
      },
    };
  }

  const encoder = useCanvasReencode ? canvasReencodeEncoder : undefined;
  const prepared = await prepareAttachment(
    { name, type: fileInput?.type || '', bytes },
    SCHOOL_SAFETY_EVIDENCE_POLICY,
    { encoder }
  );

  if (!prepared.ok) {
    return prepared;
  }

  const att = prepared.attachment;
  if (existingItems.some((item) => item.sha256 === att.sha256)) {
    return {
      ok: false,
      error: {
        code: 'DUPLICATE_EVIDENCE',
        message: 'This identical evidence file is already listed in your checklist.',
      },
    };
  }

  const currentTotal = existingItems.reduce((sum, item) => sum + (item.bytes || 0), 0);
  if (currentTotal + att.finalBytes > SCHOOL_SAFETY_EVIDENCE_POLICY.maxTotalBytes) {
    return {
      ok: false,
      error: {
        code: 'TOTAL_SIZE_EXCEEDED',
        message: `Total evidence size cannot exceed ${formatBytes(SCHOOL_SAFETY_EVIDENCE_POLICY.maxTotalBytes)}.`,
      },
    };
  }

  const removedDescriptions = (att.metadata?.removed || []).map((k) => REMOVED_TEXT[k] || k);
  const remainingWarnings = (att.warnings || []).map((w) => WARNING_TEXT[w] || w);
  const remainingExposureNote =
    att.mime === 'application/pdf'
      ? 'PDF document info fields were cleared where present. Visual page text, embedded signatures, or XMP packets may still remain; review visually before sending externally.'
      : 'Image EXIF/GPS/camera/XMP/IPTC metadata was stripped locally. Visual content inside the frame (signboards, uniforms, wall notices) remains visible.';

  return {
    ok: true,
    item: {
      id: att.id,
      displayName: att.displayName,
      mime: att.mime,
      bytes: att.finalBytes,
      originalBytes: att.originalBytes,
      sizeLabel: formatBytes(att.finalBytes),
      sha256: att.sha256,
      metadataRemoved: att.metadata?.removed || [],
      removedDescriptions,
      warnings: att.warnings || [],
      warningMessages: remainingWarnings,
      remainingExposureNote,
      preparedAt: att.preparedAt,
      // Raw bytes remain ephemeral in memory only; never persisted to localStorage or server.
    },
  };
}

export function summarizeEvidenceInventory(items = []) {
  return (Array.isArray(items) ? items : []).map((item) => ({
    id: item.id,
    displayName: item.displayName,
    mime: item.mime,
    bytes: item.bytes,
    sha256: item.sha256,
    metadataRemoved: Array.isArray(item.metadataRemoved) ? [...item.metadataRemoved] : [],
    warnings: Array.isArray(item.warnings) ? [...item.warnings] : [],
    preparedAt: item.preparedAt,
  }));
}
