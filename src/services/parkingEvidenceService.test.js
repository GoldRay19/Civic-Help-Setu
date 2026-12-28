import { describe, it, expect } from 'vitest';
import {
  buildJsonChecklistExport,
  clearPrivateDraft,
  formatFileSize,
  getDraftStorageKey,
  loadPrivateDraft,
  matchesMagicBytes,
  savePrivateDraft,
  validateAndPrepareEvidenceFile,
  validateExportableSummary,
} from './parkingEvidenceService.js';
import { STORAGE_INVENTORY_ALLOWLIST } from './sensitiveStorageGuardService.js';
import { PARKING_DRAFT_STORAGE_PREFIX } from '../constants/parkingDispute.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    dump: () => Object.fromEntries(map.entries()),
  };
}

function makeFakeFile(bytes, name, type) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return {
    name,
    type,
    size: u8.length,
    slice: (start = 0, end = u8.length) => ({
      arrayBuffer: async () => u8.slice(start, end).buffer,
    }),
  };
}

describe('parkingEvidenceService — file validation & magic bytes', () => {
  it('verifies JPEG, PNG, WebP, and PDF magic-byte signatures accurately', () => {
    expect(matchesMagicBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]), 'image/jpeg')).toBe(true);
    expect(matchesMagicBytes(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]), 'image/png')).toBe(true);
    expect(matchesMagicBytes(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]), 'image/webp')).toBe(true);
    expect(matchesMagicBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0, 0, 0, 0]), 'application/pdf')).toBe(true);
    expect(matchesMagicBytes(new Uint8Array([0x3c, 0x73, 0x63, 0x72, 0x69, 0x70, 0x74, 0x3e, 0, 0, 0, 0]), 'image/jpeg')).toBe(false);
  });

  it('rejects spoofed files whose content does not match the image extension/MIME', async () => {
    const spoofed = makeFakeFile([0x3c, 0x73, 0x76, 0x67, 0x20, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 'receipt.jpg', 'image/jpeg');
    const res = await validateAndPrepareEvidenceFile(spoofed);
    expect(res.ok).toBe(false);
    expect(res.errors[0]).toContain('do not match');
  });

  it('rejects PNG files with absurd declared dimensions (decompression bomb protection)', async () => {
    const pngHeader = new Uint8Array(24);
    pngHeader.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
    pngHeader.set([0x49, 0x48, 0x44, 0x52], 12);
    const view = new DataView(pngHeader.buffer);
    view.setUint32(16, 12000, false);
    view.setUint32(20, 12000, false);

    const res = await validateAndPrepareEvidenceFile(makeFakeFile(pngHeader, 'bomb.png', 'image/png'));
    expect(res.ok).toBe(false);
    expect(res.errors[0]).toContain('dimensions');
  });

  it('accepts valid PDF and explicitly discloses metadata cannot be stripped client-side', async () => {
    const pdf = makeFakeFile([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a, 0, 0, 0, 0], 'receipt.pdf', 'application/pdf');
    const res = await validateAndPrepareEvidenceFile(pdf);
    expect(res.ok).toBe(true);
    expect(res.item.metadataStripped).toBe(false);
    expect(res.item.visibility).toBe('private_local_only');
    expect(res.item.exposureNote).toContain('PDF metadata');
  });

  it('formats sizes cleanly', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(2048)).toBe('2.0 KB');
    expect(formatFileSize(2 * 1024 * 1024)).toBe('2.00 MB');
  });
});

describe('parkingEvidenceService — scoped private draft isolation & export', () => {
  it('isolates saved drafts across users and guest sessions', () => {
    const storage = createMemoryStorage();
    expect(getDraftStorageKey('user_a')).not.toBe(getDraftStorageKey('user_b'));
    expect(getDraftStorageKey(null)).toContain(':guest');

    savePrivateDraft('user_a', { notes: 'Private A', evidenceItems: [{ name: 'a.jpg', mimeType: 'image/jpeg', sizeBytes: 100, sizeLabel: '100 B', previewUrl: 'data:image/jpeg;base64,secret' }] }, storage);

    const loadedA = loadPrivateDraft('user_a', storage);
    expect(loadedA.ok).toBe(true);
    expect(loadedA.draft.data.notes).toBe('Private A');
    // Raw preview data URLs must never be persisted to localStorage
    expect(loadedA.draft.data.evidenceItems[0].previewUrl).toBeUndefined();

    const loadedB = loadPrivateDraft('user_b', storage);
    expect(loadedB.ok).toBe(true);
    expect(loadedB.draft).toBeNull();

    // Tampered ownerScope inside storage slot must be refused
    const keyB = getDraftStorageKey('user_b');
    storage.setItem(keyB, JSON.stringify({ ownerScope: 'user_a', data: { notes: 'leaked' } }));
    const tampered = loadPrivateDraft('user_b', storage);
    expect(tampered.ok).toBe(false);
    expect(tampered.draft).toBeNull();

    clearPrivateDraft('user_a', storage);
    expect(loadPrivateDraft('user_a', storage).draft).toBeNull();
  });

  it('exports JSON checklist with non-submission flag and official provenance', () => {
    const json = buildJsonChecklistExport({
      summaryText: 'Draft summary',
      summaryMeta: {
        schemaVersion: '1.0.0',
        catalogVersion: '2026.12.24-1',
        sourceRefs: [{ id: 'PRK-DEL-NDMC-001', url: 'https://ndmc.gov.in' }],
      },
      authorities: { steps: [{ step: 1, level: 'municipal', authority: 'NDMC' }] },
      comparison: { status: 'reported_above_reference' },
      evidenceItems: [{ name: 'receipt.jpg', mimeType: 'image/jpeg', sizeLabel: '80 KB', metadataStripped: true }],
    });
    const parsed = JSON.parse(json);
    expect(parsed.isSubmittedToAuthority).toBe(false);
    expect(parsed.requiresUserReviewBeforeSharing).toBe(true);
    expect(parsed.officialSources[0].id).toBe('PRK-DEL-NDMC-001');
  });

  it('persists redacted chronology items and checklist state in user-scoped drafts', () => {
    const storage = createMemoryStorage();
    savePrivateDraft(
      'user_c',
      {
        notes: 'Call 9876543210',
        checklistChecked: { 'ev-receipt-copy': true },
        receiptFieldChecks: { lotName: true, receiptIdentifier: false },
        chronologyItems: [
          {
            id: 'chr-1',
            eventDate: '2026-12-20',
            eventType: 'receipt_recorded',
            amountInr: 80,
            lotLandmark: 'Block B',
            receiptRef: 'SLIP-1',
            summary: 'Paid ₹80; email test@example.com',
          },
        ],
      },
      storage
    );

    const loaded = loadPrivateDraft('user_c', storage);
    expect(loaded.ok).toBe(true);
    expect(loaded.draft.data.notes).toContain('[REDACTED_PHONE]');
    expect(loaded.draft.data.checklistChecked['ev-receipt-copy']).toBe(true);
    expect(loaded.draft.data.receiptFieldChecks.lotName).toBe(true);
    expect(loaded.draft.data.chronologyItems[0].origin).toBe('user_entered');
    expect(loaded.draft.data.chronologyItems[0].verifiedByAuthority).toBe(false);
    expect(loaded.draft.data.chronologyItems[0].summary).toContain('[REDACTED_EMAIL]');

    const json = buildJsonChecklistExport({
      summaryText: 'Draft',
      summaryMeta: { schemaVersion: '1.0.0', catalogVersion: '2026.12.27-1', sourceRefs: [] },
      authorities: { steps: [] },
      comparison: null,
      reconciliation: { overallStatus: 'aligned_with_notes', rows: [], requiredPresent: 4, requiredTotal: 4 },
      checklistChecked: { 'ev-receipt-copy': true },
      chronologyItems: loaded.draft.data.chronologyItems,
      evidenceItems: [],
    });
    const parsed = JSON.parse(json);
    expect(parsed.reconciliation.overallStatus).toBe('aligned_with_notes');
    expect(parsed.chronology[0].origin).toBe('user_entered');
    expect(parsed.chronology[0].verifiedByAuthority).toBe(false);
  });

  it('strips JPEG APP1 EXIF and PNG tEXt metadata via binary fallback without canvas', async () => {
    // Valid minimal JPEG with SOI + APP1(EXIF) + SOS + EOI
    const jpegWithExif = new Uint8Array([
      0xff, 0xd8, // SOI
      0xff, 0xe1, 0x00, 0x08, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, // APP1 EXIF
      0xff, 0xda, 0x00, 0x04, 0x01, 0x00, // SOS
      0xaa, 0xbb,
      0xff, 0xd9, // EOI
    ]);
    const jpegRes = await validateAndPrepareEvidenceFile(makeFakeFile(jpegWithExif, 'board.jpg', 'image/jpeg'));
    expect(jpegRes.ok).toBe(true);
    expect(jpegRes.item.metadataStripped).toBe(true);
    expect(jpegRes.item.strippedVia).toBe('binary_strip');

    // Valid minimal PNG with IHDR (10x10) + tEXt + IEND
    const pngBytes = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, // signature
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52, // IHDR length + type
      0x00, 0x00, 0x00, 0x0a, 0x00, 0x00, 0x00, 0x0a, 0x08, 0x02, 0x00, 0x00, 0x00, // 10x10
      0x00, 0x00, 0x00, 0x00, // CRC
      0x00, 0x00, 0x00, 0x04, 0x74, 0x45, 0x58, 0x74, 0x61, 0x62, 0x63, 0x64, 0x00, 0x00, 0x00, 0x00, // tEXt
      0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0x00, 0x00, 0x00, 0x00, // IEND
    ]);
    const pngRes = await validateAndPrepareEvidenceFile(makeFakeFile(pngBytes, 'slip.png', 'image/png'));
    expect(pngRes.ok).toBe(true);
    expect(pngRes.item.metadataStripped).toBe(true);
    expect(pngRes.item.strippedVia).toBe('binary_strip');
  });

  it('rejects disguised SVG/HTML payloads and extension-MIME mismatches', async () => {
    const svgFake = makeFakeFile(
      new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
      'receipt.jpg',
      'image/jpeg'
    );
    const svgRes = await validateAndPrepareEvidenceFile(svgFake);
    expect(svgRes.ok).toBe(false);
    expect(svgRes.errors[0]).toContain('SVG');

    const mismatch = makeFakeFile([0x25, 0x50, 0x44, 0x46, 0x2d, 0, 0, 0, 0, 0, 0, 0], 'receipt.jpg', 'application/pdf');
    const misRes = await validateAndPrepareEvidenceFile(mismatch);
    expect(misRes.ok).toBe(false);
    expect(misRes.errors[0]).toContain('do not match');
  });

  it('registers draft key in STORAGE_INVENTORY_ALLOWLIST and guards exported summaries against PII', () => {
    expect(STORAGE_INVENTORY_ALLOWLIST[PARKING_DRAFT_STORAGE_PREFIX]).toBeDefined();
    expect(STORAGE_INVENTORY_ALLOWLIST[PARKING_DRAFT_STORAGE_PREFIX].consentRequired).toBe(true);

    const storage = createMemoryStorage();
    const blockedJwt = savePrivateDraft(
      'user_sec',
      { locationLabel: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0In0.signaturevaluehere' },
      storage
    );
    expect(blockedJwt.ok).toBe(false);

    const check = validateExportableSummary('Edited draft with phone 9876543210 and Aadhaar 2345 6789 0123');
    expect(check.ok).toBe(false);
    expect(check.errors.length).toBeGreaterThanOrEqual(2);
    expect(check.redactedText).toContain('[REDACTED_PHONE]');
    expect(check.redactedText).toContain('[REDACTED_ID]');
  });
});
