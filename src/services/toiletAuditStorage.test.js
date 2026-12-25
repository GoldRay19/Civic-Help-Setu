import { describe, it, expect } from 'vitest';
import {
  PDF_METADATA_EXPOSURE_NOTE,
  VISIBLE_PIXEL_EXPOSURE_NOTE,
  clearScopedDraft,
  getDraftStorageKey,
  loadScopedDraft,
  resolveDraftScope,
  saveScopedDraft,
  validateAndSanitizeEvidence,
} from './toiletAuditStorage.js';
import { METADATA_REMOVAL_STATUS } from '../utils/imageMetadataStripper.js';

function makeMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    keys: () => Array.from(map.keys()),
  };
}

describe('toiletAuditStorage (#4317)', () => {
  it('rejects unsupported extensions, MIME types, mismatches, empty, oversized, and fake PDFs', async () => {
    expect((await validateAndSanitizeEvidence(null)).ok).toBe(false);
    expect((await validateAndSanitizeEvidence({ name: 'note.txt', type: 'text/plain', size: 10 })).ok).toBe(false);
    expect((await validateAndSanitizeEvidence({ name: 'icon.svg', type: 'image/svg+xml', size: 100 })).ok).toBe(false);
    expect((await validateAndSanitizeEvidence({ name: 'empty.jpg', type: 'image/jpeg', size: 0 })).ok).toBe(false);
    expect((await validateAndSanitizeEvidence({ name: 'huge.jpg', type: 'image/jpeg', size: 6 * 1024 * 1024 })).ok).toBe(false);
    expect((await validateAndSanitizeEvidence({ name: 'trick.png', type: 'image/jpeg', size: 100 })).ok).toBe(false);

    const fakePdf = {
      name: 'fake.pdf',
      type: 'application/pdf',
      size: 20,
      bytes: new TextEncoder().encode('<html>bad</html>'),
    };
    expect((await validateAndSanitizeEvidence(fakePdf)).ok).toBe(false);
  });

  it('accepts valid PDF with honest metadata exposure notice and rejects oversized images', async () => {
    const validPdf = {
      name: 'notice.pdf',
      type: 'application/pdf',
      size: 16,
      bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]),
    };
    const pdfRes = await validateAndSanitizeEvidence(validPdf);
    expect(pdfRes.ok).toBe(true);
    expect(pdfRes.item.metadataStripped).toBe(false);
    expect(pdfRes.item.metadataNotice).toBe(PDF_METADATA_EXPOSURE_NOTE);

    const oversizedDim = await validateAndSanitizeEvidence(
      { name: 'wide.jpg', type: 'image/jpeg', size: 1000 },
      {
        stripper: async () => ({
          ok: true,
          status: METADATA_REMOVAL_STATUS.STRIPPED_VIA_CANVAS,
          width: 5000,
          height: 3000,
          byteLength: 800,
          mimeType: 'image/jpeg',
        }),
      },
    );
    expect(oversizedDim.ok).toBe(false);

    const okImg = await validateAndSanitizeEvidence(
      { name: 'IMG_20261224_123456.jpg', type: 'image/jpeg', size: 1200 },
      {
        stripper: async () => ({
          ok: true,
          status: METADATA_REMOVAL_STATUS.STRIPPED_VIA_BINARY,
          removedSegments: ['APP1(EXIF/XMP)'],
          width: 800,
          height: 600,
          byteLength: 900,
          mimeType: 'image/jpeg',
          sanitizedFilename: 'sanitized-evidence.jpg',
          notice: 'Stripped APP1(EXIF/XMP).',
        }),
      },
    );
    expect(okImg.ok).toBe(true);
    expect(okImg.item.sanitizedName).toBe('sanitized-evidence.jpg');
    expect(okImg.item.metadataStripped).toBe(true);
    expect(okImg.item.metadataNotice).toContain(VISIBLE_PIXEL_EXPOSURE_NOTE);
    expect(okImg.item.storageScope).toBe('local_memory_only');
  });

  it('isolates saved drafts across users and refuses mismatched ownerScope or corrupted JSON', () => {
    const storage = makeMemoryStorage();
    expect(resolveDraftScope(null)).toBe('guest');
    expect(resolveDraftScope('user_alice')).toBe('user_alice');

    const saved = saveScopedDraft('user_alice', {
      selectedRecordId: 'PTA-KA-BBMP-001',
      checkedItems: ['chk-water-running'],
      observationNotes: 'Dry tap noted.',
      evidenceInventory: [{
        id: 'ev-1',
        sanitizedName: 'sanitized-evidence.jpg',
        mimeType: 'image/jpeg',
        byteLength: 512,
        metadataStripped: true,
        rawBytes: 'MUST_NOT_PERSIST',
      }],
    }, { storage, now: new Date('2026-12-24T12:00:00.000Z') });

    expect(saved.ok).toBe(true);
    const persisted = storage.getItem(getDraftStorageKey('user_alice'));
    expect(persisted).not.toContain('MUST_NOT_PERSIST');

    // Cross-user isolation
    expect(loadScopedDraft('user_bob', { storage }).draft).toBeNull();
    expect(loadScopedDraft(null, { storage }).draft).toBeNull();
    expect(loadScopedDraft('user_alice', { storage }).draft.observationNotes).toBe('Dry tap noted.');

    // Tampered ownerScope rejected
    storage.setItem(
      getDraftStorageKey('user_bob'),
      JSON.stringify({ ownerScope: 'user_alice', observationNotes: 'tampered' }),
    );
    expect(loadScopedDraft('user_bob', { storage }).ok).toBe(false);

    // Corrupted JSON handled cleanly
    storage.setItem(getDraftStorageKey('user_charlie'), '{not-json');
    expect(loadScopedDraft('user_charlie', { storage }).ok).toBe(false);

    expect(clearScopedDraft('user_alice', { storage })).toBe(true);
    expect(loadScopedDraft('user_alice', { storage }).draft).toBeNull();
  });
});
