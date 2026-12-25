import { describe, expect, it } from 'vitest';
import {
  checkPngDimensions,
  clearScopedDraft,
  formatChecklistExport,
  getScopedDraftStorageKey,
  loadScopedDraft,
  matchesMagicBytes,
  processEvidenceFile,
  saveScopedDraft,
} from './stormwaterEvidenceService.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

function makeFakeFile(name, mimeType, bytes) {
  return {
    name,
    type: mimeType,
    size: bytes.byteLength,
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  };
}

describe('stormwaterEvidenceService (#4306)', () => {
  it('verifies magic-byte signatures and rejects spoofed files', async () => {
    const pngHeader = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d,
      0x49, 0x48, 0x44, 0x52,
      0x00, 0x00, 0x01, 0x00, // width 256
      0x00, 0x00, 0x00, 0xc8, // height 200
    ]);
    expect(matchesMagicBytes(pngHeader, 'image/png')).toBe(true);
    expect(checkPngDimensions(pngHeader).ok).toBe(true);

    const oversizedPng = new Uint8Array(pngHeader);
    oversizedPng[16] = 0x00;
    oversizedPng[17] = 0x00;
    oversizedPng[18] = 0x40;
    oversizedPng[19] = 0x00; // width 16384 > 6000
    expect(checkPngDimensions(oversizedPng).ok).toBe(false);

    const spoofed = makeFakeFile('photo.png', 'image/png', new Uint8Array(32).fill(0x41));
    const res = await processEvidenceFile(spoofed);
    expect(res.ok).toBe(false);
    expect(res.errors[0]).toMatch(/signature/i);
  });

  it('flags PDF metadata honestly as not automatically stripped', async () => {
    const pdfBytes = new TextEncoder().encode('%PDF-1.7 sample document content here');
    const file = makeFakeFile('ack.pdf', 'application/pdf', pdfBytes);
    const res = await processEvidenceFile(file, { category: 'official_acknowledgement_pdf' });
    expect(res.ok).toBe(true);
    expect(res.item.metadataStripped).toBe(false);
    expect(res.item.privacyNote).toMatch(/PDF metadata/i);
  });

  it('isolates local drafts across user IDs to prevent cross-user leakage', () => {
    const storage = createMemoryStorage();
    expect(getScopedDraftStorageKey('user-a')).not.toBe(getScopedDraftStorageKey('user-b'));
    expect(getScopedDraftStorageKey(null)).toMatch(/:guest$/);

    saveScopedDraft('user-a', { draft: { city: 'Mumbai' } }, storage);
    saveScopedDraft('user-b', { draft: { city: 'Chennai' } }, storage);

    expect(loadScopedDraft('user-a', storage)?.draft?.city).toBe('Mumbai');
    expect(loadScopedDraft('user-b', storage)?.draft?.city).toBe('Chennai');
    expect(loadScopedDraft('user-c', storage)).toBeNull();

    clearScopedDraft('user-a', storage);
    expect(loadScopedDraft('user-a', storage)).toBeNull();
    expect(loadScopedDraft('user-b', storage)?.draft?.city).toBe('Chennai');
  });

  it('preserves full source provenance in exported checklists', () => {
    const out = formatChecklistExport({
      summaryText: 'DRAFT SUMMARY',
      checklistItems: [{ id: 'c1', group: 'Safety', label: 'Stay clear of open drains' }],
      checkedIds: ['c1'],
      sourceRecords: [
        {
          id: 'SW-NAT-NDMA-001',
          title: 'NDMA Guidance',
          issuingAuthority: 'NDMA',
          jurisdiction: { state: 'All States / UTs' },
          publicationDate: null,
          lastVerifiedDate: '2026-12-20',
          url: 'https://ndma.gov.in/',
        },
      ],
    });
    expect(out).toContain('[x] (Safety) Stay clear of open drains');
    expect(out).toContain('SW-NAT-NDMA-001');
    expect(out).toContain('https://ndma.gov.in/');
    expect(out).toContain('Last verified: 2026-12-20');
  });
});
