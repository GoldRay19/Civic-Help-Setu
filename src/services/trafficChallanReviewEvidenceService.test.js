import { describe, expect, it, vi } from 'vitest';
import {
  buildJsonChecklistExport,
  clearPrivateDraft,
  loadPrivateDraft,
  parseChecklistImport,
  savePrivateDraft,
  validateAndPrepareEvidenceFile,
} from './trafficChallanReviewEvidenceService.js';

function makeMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

function makeFakeFile(name, type, bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return {
    name,
    type,
    size: arr.length,
    arrayBuffer: async () => arr.buffer.slice(arr.byteOffset, arr.byteOffset + arr.byteLength),
    slice: (start, end) => ({
      arrayBuffer: async () => arr.slice(start, end).buffer,
    }),
  };
}

describe('trafficChallanReviewEvidenceService (#4299)', () => {
  it('rejects executables, SVG/HTML, and spoofed magic bytes safely', async () => {
    const exe = makeFakeFile('malware.exe', 'application/x-msdownload', [0x4d, 0x5a, 0x90, 0x00, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    const svg = makeFakeFile('diagram.svg', 'image/svg+xml', new TextEncoder().encode('<svg onload="alert(1)"></svg>'));
    const spoofedPng = makeFakeFile('fake.png', 'image/png', new TextEncoder().encode('not-a-real-png-header-data'));

    expect((await validateAndPrepareEvidenceFile(exe)).ok).toBe(false);
    expect((await validateAndPrepareEvidenceFile(svg)).ok).toBe(false);
    expect((await validateAndPrepareEvidenceFile(spoofedPng)).ok).toBe(false);
  });

  it('validates JPEG/PNG headers, strips metadata via binary fallback, and discloses PDF exposure', async () => {
    // Minimal JPEG with SOI + APP1 (EXIF) + SOF0 + EOI
    const jpegBytes = new Uint8Array([
      0xff, 0xd8,
      0xff, 0xe1, 0x00, 0x08, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00,
      0xff, 0xc0, 0x00, 0x05, 0x08, 0x00, 0x01,
      0xff, 0xda, 0x00, 0x03, 0x00, 0xff, 0xd9,
    ]);
    const jpegFile = makeFakeFile('signage.jpg', 'image/jpeg', jpegBytes);
    const jpegRes = await validateAndPrepareEvidenceFile(jpegFile);
    expect(jpegRes.ok).toBe(true);
    expect(jpegRes.item.metadataStripped).toBe(true);
    expect(jpegRes.item.remainingExposureNote).toContain('vehicle plates');

    const pdfBytes = new TextEncoder().encode('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF');
    const pdfFile = makeFakeFile('receipt.pdf', 'application/pdf', pdfBytes);
    const pdfRes = await validateAndPrepareEvidenceFile(pdfFile);
    expect(pdfRes.ok).toBe(true);
    expect(pdfRes.item.metadataStripped).toBe(false);
    expect(pdfRes.item.remainingExposureNote).toContain('not stripped in-browser');
  });

  it('isolates saved drafts per user/guest scope and blocks PII in browser storage', () => {
    const storage = makeMemoryStorage();
    vi.stubGlobal('localStorage', storage);

    const piiBlocked = savePrivateDraft(
      { caseForm: { userNotes: 'Aadhaar 5544 3322 1100' } },
      'driver-a',
      storage
    );
    expect(piiBlocked.ok).toBe(false);

    const savedA = savePrivateDraft(
      { caseForm: { state: 'Delhi', userNotes: 'Speed sign obscured by tree branches.' }, checkedIds: { 'chk-issuer': true } },
      'driver-a',
      storage
    );
    expect(savedA.ok).toBe(true);

    expect(loadPrivateDraft('driver-a', storage)?.caseForm?.state).toBe('Delhi');
    expect(loadPrivateDraft('driver-b', storage)).toBeNull();
    expect(loadPrivateDraft(null, storage)).toBeNull();

    clearPrivateDraft('driver-a', storage);
    expect(loadPrivateDraft('driver-a', storage)).toBeNull();
    vi.unstubAllGlobals();
  });

  it('exports JSON checklist and strips untrusted references on import', async () => {
    const raw = buildJsonChecklistExport({
      caseForm: {
        state: 'Maharashtra',
        issuerTier: 'state_traffic_police',
        issueType: 'payment_pending_or_duplicate',
        paymentStatus: 'Pending verification on portal',
      },
      checkedIds: { 'chk-payment': true },
      references: ['https://untrusted.example.com/fake'],
    });

    const jsonFile = {
      name: 'challan-checklist.json',
      type: 'application/json',
      size: raw.length,
      text: async () => raw,
    };
    const imported = await parseChecklistImport(jsonFile);
    expect(imported.ok).toBe(true);
    expect(imported.draft.caseForm.state).toBe('Maharashtra');
    expect(imported.draft.references).toBeUndefined();

    const badImport = await parseChecklistImport({
      name: 'bad.json',
      type: 'application/json',
      size: 120,
      text: async () => JSON.stringify({ schemaVersion: 1, caseForm: { issuerTier: 'spoofed' } }),
    });
    expect(badImport.ok).toBe(false);
  });
});
