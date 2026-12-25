import { describe, it, expect } from 'vitest';
import {
  clearScopedAuditDraft,
  loadScopedAuditDraft,
  saveScopedAuditDraft,
  validateAndSanitizeAuditEvidence,
} from './toiletAuditEvidenceService.js';
import { METADATA_REMOVAL_STATUS } from '../utils/imageMetadataStripper.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

describe('toiletAuditEvidenceService (#4317)', () => {
  it('rejects unsupported extensions, MIME mismatches, oversized files, and invalid PDF headers', async () => {
    const txt = await validateAndSanitizeAuditEvidence({
      name: 'notes.txt',
      type: 'text/plain',
      size: 100,
    });
    expect(txt.ok).toBe(false);

    const mismatch = await validateAndSanitizeAuditEvidence({
      name: 'fake.png',
      type: 'image/jpeg',
      size: 100,
    });
    expect(mismatch.ok).toBe(false);

    const huge = await validateAndSanitizeAuditEvidence({
      name: 'big.jpg',
      type: 'image/jpeg',
      size: 6 * 1024 * 1024,
    });
    expect(huge.ok).toBe(false);

    const fakePdf = await validateAndSanitizeAuditEvidence({
      name: 'receipt.pdf',
      type: 'application/pdf',
      size: 20,
      bytes: new TextEncoder().encode('<html>not pdf</html>'),
    });
    expect(fakePdf.ok).toBe(false);
    expect(fakePdf.reason).toContain('%PDF-');
  });

  it('accepts valid PDF with honest manual metadata check warning (never claims PDF metadata was stripped)', async () => {
    const pdfBytes = new TextEncoder().encode('%PDF-1.4\n%fake-minimal-header');
    const result = await validateAndSanitizeAuditEvidence({
      name: 'notice.pdf',
      type: 'application/pdf',
      size: pdfBytes.length,
      bytes: pdfBytes,
    });
    expect(result.ok).toBe(true);
    expect(result.item.metadataStripped).toBe(false);
    expect(result.item.metadataStatus).toBe('pdf_manual_check_required');
    expect(result.item.metadataNotice).toContain('cannot be stripped safely');
  });

  it('sanitizes valid images via stripper and discloses visible-pixel exposure', async () => {
    const okRes = await validateAndSanitizeAuditEvidence(
      { name: 'IMG_20261224_112233.jpg', type: 'image/jpeg', size: 1200 },
      {
        stripper: async () => ({
          ok: true,
          status: METADATA_REMOVAL_STATUS.STRIPPED_VIA_BINARY,
          removedSegments: ['APP1(EXIF/XMP)'],
          byteLength: 900,
          mimeType: 'image/jpeg',
          width: 800,
          height: 600,
          sanitizedFilename: 'sanitized-evidence.jpg',
          notice: 'EXIF removed.',
        }),
      },
    );
    expect(okRes.ok).toBe(true);
    expect(okRes.item.metadataStripped).toBe(true);
    expect(okRes.item.sanitizedName).toBe('sanitized-evidence.jpg');
    expect(okRes.item.metadataNotice).toContain('visible content inside pixels');
  });

  it('rejects images exceeding max dimensions or when metadata stripping fails', async () => {
    const tooLarge = await validateAndSanitizeAuditEvidence(
      { name: 'huge-dims.jpg', type: 'image/jpeg', size: 1000 },
      {
        stripper: async () => ({
          ok: true,
          status: METADATA_REMOVAL_STATUS.STRIPPED_VIA_CANVAS,
          width: 5000,
          height: 4000,
          byteLength: 900,
          mimeType: 'image/jpeg',
          sanitizedFilename: 'sanitized-evidence.jpg',
        }),
      },
    );
    expect(tooLarge.ok).toBe(false);
    expect(tooLarge.reason).toContain('4096');

    const failed = await validateAndSanitizeAuditEvidence(
      { name: 'bad.webp', type: 'image/webp', size: 1000 },
      {
        stripper: async () => ({
          ok: false,
          status: METADATA_REMOVAL_STATUS.NOT_FEASIBLE,
          reason: 'Cannot strip WebP here.',
        }),
      },
    );
    expect(failed.ok).toBe(false);
  });

  it('isolates saved drafts strictly per user scope and blocks cross-user reads', () => {
    const storage = createMemoryStorage();
    const savedA = saveScopedAuditDraft('user_alice', {
      selectedRecordId: 'PTA-KA-BBMP-001',
      observationNotes: 'Private note for Alice only',
      checkedItems: ['chk-water-running'],
      evidenceInventory: [{ id: 'ev-1', sanitizedName: 'sanitized-evidence.jpg', mimeType: 'image/jpeg', byteLength: 500, rawBytes: new Uint8Array([1, 2, 3]) }],
    }, { storage });
    expect(savedA.ok).toBe(true);
    expect(savedA.draft.evidenceInventory[0].rawBytes).toBeUndefined();

    // User Bob sees nothing
    const bobRead = loadScopedAuditDraft('user_bob', { storage });
    expect(bobRead.ok).toBe(true);
    expect(bobRead.draft).toBeNull();

    // Guest sees nothing
    const guestRead = loadScopedAuditDraft(null, { storage });
    expect(guestRead.ok).toBe(true);
    expect(guestRead.draft).toBeNull();

    // Tampered ownerScope is rejected
    storage.setItem(savedA.storageKey, JSON.stringify({ ownerScope: 'user_bob', observationNotes: 'tampered' }));
    const tampered = loadScopedAuditDraft('user_alice', { storage });
    expect(tampered.ok).toBe(false);

    clearScopedAuditDraft('user_alice', { storage });
    expect(loadScopedAuditDraft('user_alice', { storage }).draft).toBeNull();
  });
});
