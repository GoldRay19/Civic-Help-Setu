/**
 * @file evidenceService.js
 * @description Local-only private evidence checklist & attachment validator for
 * Issue #5235 (Public Government College Anti-Ragging Navigator).
 *
 * Reuses `attachmentSafeUploadService.js` magic-byte checks, binary EXIF/GPS/XMP/IPTC/
 * PDF-DocInfo scrubbing, and SHA-256 hashing.
 * Rejects executables, SVG/HTML/script files, encrypted/active PDFs, and oversized files.
 * Keeps raw file bytes strictly in browser session memory; returns metadata only for local drafts.
 */

import {
  formatBytes,
  prepareAttachment,
  sniffType,
} from '../../services/attachmentSafeUploadService.js';

const MB = 1024 * 1024;

export const ANTI_RAGGING_EVIDENCE_POLICY = Object.freeze({
  schema: 'attachment-upload-policy/1',
  allowedTypes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
  maxInputBytes: 5 * MB,
  maxOutputBytes: 5 * MB,
  maxFiles: 5,
  maxTotalBytes: 15 * MB,
  maxImageEdgePx: 2048,
  targetImageBytes: Math.floor(1.5 * MB),
  officialSource: 'Civic Help Setu Private Evidence Preparation Policy',
  lastVerifiedAt: '2026-12-28T00:00:00.000Z',
});

export const EVIDENCE_REQUIREMENTS_GUIDE = Object.freeze([
  'Accepted formats: JPEG, PNG, WebP screenshots/photos, or script-free, unencrypted PDFs (max 5 MB per file, up to 5 files).',
  'Executables (.exe, .sh, .bat, .js, .apk), HTML, SVG, and PDFs with embedded JavaScript/launch actions are rejected automatically.',
  'Camera EXIF/GPS location tags and PDF Document Info metadata are stripped locally in your browser before producing a summary.',
  'Raw files remain strictly in browser session memory and are NEVER stored in localStorage or uploaded to Civic Help Setu.',
  'Do NOT attach Aadhaar, PAN, bank cards, passwords/OTPs, or unmasked third-party identity documents.',
]);

const DANGEROUS_EXTENSIONS =
  /\.(?:exe|msi|bat|cmd|sh|bash|zsh|ps1|js|mjs|cjs|vbs|scr|dll|so|dylib|svg|html|htm|php|py|rb|jar|apk)$/i;

function hasDangerousSignature(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 4) return false;
  if (bytes[0] === 0x4d && bytes[1] === 0x5a) return true; // MZ PE/EXE
  if (bytes[0] === 0x7f && bytes[1] === 0x45 && bytes[2] === 0x4c && bytes[3] === 0x46) return true; // ELF
  if (bytes[0] === 0x23 && bytes[1] === 0x21) return true; // #! shebang
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) return true; // ZIP/APK/JAR
  const head = String.fromCharCode(...bytes.subarray(0, Math.min(bytes.length, 80)))
    .trimStart()
    .toLowerCase();
  return (
    head.startsWith('<svg') ||
    head.startsWith('<html') ||
    head.startsWith('<!doctype') ||
    head.startsWith('<script')
  );
}

/**
 * Validates and sanitizes an optional local evidence file without uploading or persisting bytes.
 */
export async function validateAndSanitizeEvidenceFile(
  fileInput,
  {
    privacyAcknowledged = false,
    existingItems = [],
  } = {}
) {
  if (!privacyAcknowledged) {
    return {
      ok: false,
      error: {
        code: 'PRIVACY_CONFIRMATION_REQUIRED',
        message:
          'Confirm that you are keeping personal evidence private on this device and have excluded Aadhaar/PAN/passwords/OTPs before attaching.',
      },
    };
  }

  const name = String(fileInput?.name || 'evidence-file').trim();
  if (!name) {
    return {
      ok: false,
      error: { code: 'INVALID_FILENAME', message: 'A valid file name is required.' },
    };
  }

  if (DANGEROUS_EXTENSIONS.test(name)) {
    return {
      ok: false,
      error: {
        code: 'EXECUTABLE_REJECTED',
        message: `File "${name}" has a blocked executable or active-markup extension and was rejected.`,
      },
    };
  }

  if (existingItems.length >= ANTI_RAGGING_EVIDENCE_POLICY.maxFiles) {
    return {
      ok: false,
      error: {
        code: 'TOO_MANY_FILES',
        message: `Maximum ${ANTI_RAGGING_EVIDENCE_POLICY.maxFiles} local evidence references allowed per checklist.`,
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
      error: { code: 'READ_FAILED', message: 'Unable to read file bytes locally.' },
    };
  }

  if (bytes.length === 0) {
    return {
      ok: false,
      error: { code: 'EMPTY_FILE', message: 'The selected file is empty.' },
    };
  }

  if (hasDangerousSignature(bytes) || !sniffType(bytes)) {
    return {
      ok: false,
      error: {
        code: 'UNSUPPORTED_OR_EXECUTABLE_CONTENT',
        message:
          'Unsupported or unsafe file signature detected. Only valid JPEG, PNG, WebP images or script-free PDFs are accepted.',
      },
    };
  }

  try {
    const safeMime = sniffType(bytes);
    const prepared = await prepareAttachment(
      {
        name,
        type: fileInput?.type || safeMime,
        bytes,
      },
      ANTI_RAGGING_EVIDENCE_POLICY
    );

    if (!prepared.ok) {
      return {
        ok: false,
        error: {
          code: prepared.error?.code || 'UNSAFE_OR_INVALID_FILE',
          message: prepared.error?.message || 'File failed local validation or metadata sanitization.',
        },
      };
    }

    const att = prepared.attachment;
    if (existingItems.some((item) => item.sha256 === att.sha256)) {
      return {
        ok: false,
        error: {
          code: 'DUPLICATE_FILE',
          message: 'This file is already listed in your local evidence inventory.',
        },
      };
    }

    const currentTotal = existingItems.reduce((sum, item) => sum + (Number(item.sizeBytes) || 0), 0);
    if (currentTotal + att.finalBytes > ANTI_RAGGING_EVIDENCE_POLICY.maxTotalBytes) {
      return {
        ok: false,
        error: {
          code: 'TOTAL_TOO_LARGE',
          message: 'Adding this file exceeds the 15 MB local preparation limit.',
        },
      };
    }

    const metadata = {
      id: `ev-${att.sha256.slice(0, 12)}`,
      name: att.displayName,
      mimeType: att.mime,
      sizeBytes: att.finalBytes,
      sizeLabel: formatBytes(att.finalBytes),
      sha256: att.sha256,
      metadataStripped: true,
      strippedSummary: att.metadata?.removed?.length
        ? `Stripped: ${att.metadata.removed.join(', ')}`
        : 'Verified header & metadata checked locally',
      warnings: att.warnings || [],
      addedAt: new Date().toISOString(),
    };

    return { ok: true, metadata };
  } catch (err) {
    return {
      ok: false,
      error: {
        code: 'UNSAFE_OR_INVALID_FILE',
        message: err?.message || 'File failed local validation or metadata sanitization.',
      },
    };
  }
}
