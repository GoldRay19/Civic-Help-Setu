import { describe, expect, it, vi } from 'vitest';
import {
  buildJsonChecklistExport,
  clearPrivateDraft,
  loadPrivateDraft,
  parseChecklistImport,
  savePrivateDraft,
  validateAndPrepareEvidenceFile,
} from './hospitalQueueNavigatorEvidenceService.js';

function makeMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

function makePngBytesWithTextChunk(width = 120, height = 80) {
  const ihdr = new Uint8Array(25);
  ihdr.set([0, 0, 0, 13, 73, 72, 68, 82], 0);
  const view = new DataView(ihdr.buffer);
  view.setUint32(8, width, false);
  view.setUint32(12, height, false);
  ihdr[16] = 8;
  ihdr[17] = 2;

  const textPayload = new TextEncoder().encode('Comment\0PatientTokenGPS-19.07,72.87');
  const textChunk = new Uint8Array(12 + textPayload.length);
  new DataView(textChunk.buffer).setUint32(0, textPayload.length, false);
  textChunk.set([116, 69, 88, 116], 4);
  textChunk.set(textPayload, 8);

  const iend = new Uint8Array([0, 0, 0, 0, 73, 69, 78, 68, 0xae, 0x42, 0x60, 0x82]);
  const sig = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  const out = new Uint8Array(sig.length + ihdr.length + textChunk.length + iend.length);
  out.set(sig, 0);
  out.set(ihdr, sig.length);
  out.set(textChunk, sig.length + ihdr.length);
  out.set(iend, sig.length + ihdr.length + textChunk.length);
  return out;
}

describe('hospitalQueueNavigatorEvidenceService (#4301)', () => {
  it('rejects executables, HTML, SVG, mismatched magic bytes, and oversized PNG dimensions', async () => {
    const exe = new File([new Uint8Array([0x4d, 0x5a, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])], 'run.exe', {
      type: 'application/x-msdownload',
    });
    expect((await validateAndPrepareEvidenceFile(exe)).ok).toBe(false);

    const svg = new File(['<svg xmlns="http://www.w3.org/2000/svg"></svg>'], 'chart.svg', {
      type: 'image/svg+xml',
    });
    expect((await validateAndPrepareEvidenceFile(svg)).ok).toBe(false);

    const html = new File(['<html><body>script</body></html>'], 'form.html', {
      type: 'text/html',
    });
    expect((await validateAndPrepareEvidenceFile(html)).ok).toBe(false);

    const spoofedPng = new File(['MZ\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00'], 'fake.png', {
      type: 'image/png',
    });
    expect((await validateAndPrepareEvidenceFile(spoofedPng)).ok).toBe(false);

    const hugePng = new File([makePngBytesWithTextChunk(4200, 4200)], 'huge.png', {
      type: 'image/png',
    });
    const hugeRes = await validateAndPrepareEvidenceFile(hugePng);
    expect(hugeRes.ok).toBe(false);
    expect(hugeRes.error).toContain('3000');
  });

  it('validates real PNG and PDF signatures, strips PNG metadata chunks, and explains remaining exposure', async () => {
    const validPng = new File([makePngBytesWithTextChunk(240, 160)], 'opd-board.png', {
      type: 'image/png',
    });
    const pngRes = await validateAndPrepareEvidenceFile(validPng);
    expect(pngRes.ok).toBe(true);
    expect(pngRes.item.metadataStripped).toBe(true);
    expect(pngRes.item.width).toBe(240);
    expect(pngRes.item.height).toBe(160);
    expect(pngRes.item.remainingExposureNote).toContain('token slips with names/IDs');

    const pdf = new File(['%PDF-1.7\n1 0 obj\n<<>>\nendobj'], 'opd-notice.pdf', {
      type: 'application/pdf',
    });
    const pdfRes = await validateAndPrepareEvidenceFile(pdf);
    expect(pdfRes.ok).toBe(true);
    expect(pdfRes.item.metadataStripped).toBe(false);
    expect(pdfRes.item.remainingExposureNote).toContain('PDF internal document properties');
  });

  it('isolates saved drafts per user and blocks patient PII/ABHA/Aadhaar storage', () => {
    const storage = makeMemoryStorage();
    const piiSave = savePrivateDraft(
      { caseForm: { userNotes: 'ABHA 12-3456-7890-1234' } },
      'visitor-1',
      storage
    );
    expect(piiSave.ok).toBe(false);

    const saveA = savePrivateDraft(
      {
        caseForm: { state: 'Tamil Nadu', registrationCounter: 'Published & observed' },
        checkedIds: { confirm_custodian: true },
        evidenceItems: [
          {
            id: 'e1',
            fileName: 'board.png',
            mimeType: 'image/png',
            sizeLabel: '1.2 KB',
            previewUrl: 'data:image/png;base64,secretbytes',
            metadataStripped: true,
          },
        ],
      },
      'visitor-a',
      storage
    );
    expect(saveA.ok).toBe(true);
    expect(loadPrivateDraft('visitor-b', storage)).toBeNull();
    expect(loadPrivateDraft(null, storage)).toBeNull();

    const loadedA = loadPrivateDraft('visitor-a', storage);
    expect(loadedA.caseForm.registrationCounter).toBe('Published & observed');
    expect(loadedA.evidenceItems[0].previewUrl).toBeUndefined();

    clearPrivateDraft('visitor-a', storage);
    expect(loadPrivateDraft('visitor-a', storage)).toBeNull();
  });

  it('strips static citations on JSON checklist import and rejects PII-containing backups', async () => {
    const json = buildJsonChecklistExport({
      caseForm: {
        state: 'Maharashtra',
        facilityCustodian: 'municipal_hospital',
        appointmentChannel: 'online_ors_portal',
      },
      checkedIds: { confirm_custodian: true },
      references: ['stale-snapshot-url'],
    });
    const file = {
      name: 'hospital-checklist.json',
      size: json.length,
      type: 'application/json',
      text: async () => json,
    };
    const res = await parseChecklistImport(file);
    expect(res.ok).toBe(true);
    expect(res.draft.references).toBeUndefined();
    expect(res.draft.caseForm.facilityCustodian).toBe('municipal_hospital');

    const badJson = JSON.stringify({
      schemaVersion: 1,
      caseForm: { state: 'Maharashtra', userNotes: 'Aadhaar 2345 6789 0123' },
    });
    const badFile = {
      name: 'bad.json',
      size: badJson.length,
      type: 'application/json',
      text: async () => badJson,
    };
    expect((await parseChecklistImport(badFile)).ok).toBe(false);
    vi.unstubAllGlobals();
  });
});
