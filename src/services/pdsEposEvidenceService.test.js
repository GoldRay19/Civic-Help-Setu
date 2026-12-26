import { describe, expect, it } from 'vitest';
import {
  buildJsonChecklistExport,
  clearPrivateDraft,
  getDraftStorageKey,
  loadPrivateDraft,
  matchesMagicBytes,
  savePrivateDraft,
  validateAndPrepareEvidenceFile,
} from './pdsEposEvidenceService.js';
import { DEFAULT_CHECKLIST_TEMPLATE } from '../constants/pdsEposCase.js';

function makeMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

function makeFakeFile(name, type, bytes) {
  const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  return {
    name,
    type,
    size: bytes.byteLength,
    slice: (start = 0, end = bytes.byteLength) => ({
      arrayBuffer: async () => buf.slice(start, end),
    }),
    arrayBuffer: async () => buf,
  };
}

describe('pdsEposEvidenceService', () => {
  it('validates magic-byte signatures for JPEG, PNG, WebP, and PDF', () => {
    expect(matchesMagicBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]), 'image/jpeg')).toBe(true);
    expect(matchesMagicBytes(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]), 'image/png')).toBe(true);
    expect(matchesMagicBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0, 0, 0, 0]), 'application/pdf')).toBe(true);
    expect(matchesMagicBytes(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]), 'image/webp')).toBe(true);
    expect(matchesMagicBytes(new Uint8Array([0x00, 0x01, 0x02, 0x03, 0, 0, 0, 0, 0, 0, 0, 0]), 'image/jpeg')).toBe(false);
  });

  it('safely rejects spoofed files whose content signature mismatches MIME type', async () => {
    const spoofed = makeFakeFile('receipt.jpg', 'image/jpeg', new Uint8Array(32).fill(0x41));
    const res = await validateAndPrepareEvidenceFile(spoofed);
    expect(res.ok).toBe(false);
    expect(res.errors[0]).toContain('signature');
  });

  it('rejects oversized PNG dimensions before decoding', async () => {
    const pngBytes = new Uint8Array(32);
    // PNG signature
    pngBytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
    // IHDR length + type
    pngBytes.set([0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52], 8);
    // width = 9999, height = 9999
    const view = new DataView(pngBytes.buffer);
    view.setUint32(16, 9999, false);
    view.setUint32(20, 9999, false);
    const res = await validateAndPrepareEvidenceFile(makeFakeFile('bomb.png', 'image/png', pngBytes));
    expect(res.ok).toBe(false);
    expect(res.errors[0]).toContain('dimensions');
  });

  it('accepts valid PDF and explicitly marks metadataStripped as false', async () => {
    const pdfBytes = new Uint8Array(32);
    pdfBytes.set([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37], 0);
    const res = await validateAndPrepareEvidenceFile(makeFakeFile('notice.pdf', 'application/pdf', pdfBytes));
    expect(res.ok).toBe(true);
    expect(res.item.metadataStripped).toBe(false);
    expect(res.item.exposureWarning).toContain('PDF internal metadata');
  });

  it('isolates saved drafts strictly across user scopes (preventing cross-user access)', () => {
    const storage = makeMemoryStorage();
    expect(getDraftStorageKey('user_a')).not.toBe(getDraftStorageKey('user_b'));
    expect(getDraftStorageKey(null)).toContain(':guest');

    savePrivateDraft('user_a', {
      caseForm: {
        state: 'Delhi',
        errorMessage: 'User A note',
        processEvents: [{ id: 'event-a', stage: 'acknowledgement_recorded_by_user', date: '2026-12-20' }],
      },
      checkedIds: { chk_date_time: true },
      evidenceItems: [{ id: '1', name: 'a.jpg', mimeType: 'image/jpeg', size: 100, previewUrl: 'blob:secret' }],
    }, storage);

    expect(loadPrivateDraft('user_b', storage)).toBeNull();
    const loadedA = loadPrivateDraft('user_a', storage);
    expect(loadedA.caseForm.errorMessage).toBe('User A note');
    expect(loadedA.caseForm.processEvents[0].id).toBe('event-a');
    // previewUrl / binary pointers must never persist
    expect(loadedA.evidenceItems[0].previewUrl).toBeUndefined();

    clearPrivateDraft('user_a', storage);
    expect(loadPrivateDraft('user_a', storage)).toBeNull();
  });

  it('preserves full source provenance in JSON checklist export', () => {
    const raw = buildJsonChecklistExport({
      caseForm: {
        state: 'Delhi',
        processEvents: [
          {
            id: 'event-export-1',
            date: '2026-12-20',
            stage: 'acknowledgement_recorded_by_user',
            actor: 'state_food_department',
            provenance: 'user_entered_unverified',
          },
        ],
      },
      observation: { classification: 'reported_observation' },
      authorityMap: {
        steps: [
          {
            step: 1,
            stage: 'Check portal',
            authorityLevel: 'state',
            status: 'available',
            note: 'Verify status',
            record: {
              id: 'PDS-DL-FCS-001',
              verificationStatus: 'verified',
              freshness: { freshnessState: 'fresh' },
              source: {
                title: 'Delhi NFS',
                issuingAuthority: 'GNCTD',
                url: 'https://nfs.delhi.gov.in/',
                lastVerifiedDate: '2026-12-25',
              },
            },
          },
        ],
      },
      checklistItems: DEFAULT_CHECKLIST_TEMPLATE,
      checkedIds: { chk_date_time: true },
      evidenceItems: [],
      summaryText: 'Reviewed text',
    });
    const parsed = JSON.parse(raw);
    expect(parsed.classification).toBe('reported_observation');
    expect(parsed.officialReferences[0].leavesPlatform).toBe(true);
    expect(parsed.officialReferences[0].source.url).toBe('https://nfs.delhi.gov.in/');
    expect(parsed.caseForm.processEvents[0].provenance).toBe('user_entered_unverified');
  });
});
