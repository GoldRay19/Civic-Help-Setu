import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SIGNAL_SAFETY_STORAGE_KEY } from '../constants/trafficSignalSafety.js';
import { STORAGE_INVENTORY_ALLOWLIST } from './sensitiveStorageGuardService.js';
import {
  buildJsonChecklistExport,
  clearPrivateDraft,
  loadPrivateDraft,
  parseChecklistImport,
  savePrivateDraft,
  validateAndPrepareEvidenceFile,
} from './trafficSignalSafetyEvidenceService.js';

function makeMemoryStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
}

function makeMockFile(bytes, name, type) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return {
    name,
    type,
    size: arr.length,
    arrayBuffer: async () => arr.buffer.slice(arr.byteOffset, arr.byteOffset + arr.byteLength),
    text: async () => new TextDecoder().decode(arr),
  };
}

function makeMinimalPng(width = 120, height = 80) {
  const buf = new Uint8Array(8 + 25 + 12);
  buf.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  const view = new DataView(buf.buffer);
  view.setUint32(8, 13, false);
  buf.set([0x49, 0x48, 0x44, 0x52], 12);
  view.setUint32(16, width, false);
  view.setUint32(20, height, false);
  buf[24] = 8;
  buf[25] = 2;
  view.setUint32(33, 0, false);
  buf.set([0x49, 0x45, 0x4e, 0x44], 37);
  return buf;
}

describe('trafficSignalSafetyEvidenceService (#4300)', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', makeMemoryStorage());
  });

  it('registers allowlisted localStorage key with consentRequired=true', () => {
    expect(STORAGE_INVENTORY_ALLOWLIST[SIGNAL_SAFETY_STORAGE_KEY]).toBeDefined();
    expect(STORAGE_INVENTORY_ALLOWLIST[SIGNAL_SAFETY_STORAGE_KEY].consentRequired).toBe(true);
  });

  it('rejects executables, SVG/HTML, oversized files, and MIME mismatches safely', async () => {
    const exe = makeMockFile(
      new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0, 0, 0, 0, 0, 0, 0, 0]),
      'payload.exe',
      'application/x-msdownload'
    );
    expect((await validateAndPrepareEvidenceFile(exe)).ok).toBe(false);

    const fakeJpg = makeMockFile(
      new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
      'diagram.jpg',
      'image/jpeg'
    );
    const svgRes = await validateAndPrepareEvidenceFile(fakeJpg);
    expect(svgRes.ok).toBe(false);
    expect(svgRes.error).toMatch(/SVG|blocked/i);

    const oversizedPng = makeMockFile(makeMinimalPng(4000, 4000), 'huge.png', 'image/png');
    expect((await validateAndPrepareEvidenceFile(oversizedPng)).ok).toBe(false);
  });

  it('strips PNG metadata in binary fallback, validates PDFs with exposure notice, and scrubs sensitive filenames', async () => {
    const png = makeMockFile(makeMinimalPng(200, 150), 'MH12AB1234-crossing.png', 'image/png');
    const pngRes = await validateAndPrepareEvidenceFile(png);
    expect(pngRes.ok).toBe(true);
    expect(pngRes.item.metadataStripped).toBe(true);
    expect(pngRes.item.fileName).toBe('redacted-intersection-evidence.png');
    expect(pngRes.item.remainingExposureNote).toContain('vehicle number plates');

    const pdfBytes = new TextEncoder().encode('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n');
    const pdf = makeMockFile(pdfBytes, 'signal-repair-notice.pdf', 'application/pdf');
    const pdfRes = await validateAndPrepareEvidenceFile(pdf);
    expect(pdfRes.ok).toBe(true);
    expect(pdfRes.item.metadataStripped).toBe(false);
    expect(pdfRes.item.remainingExposureNote).toContain('PDF metadata');
  });

  it('isolates private drafts per user/guest, blocks PII/plates, and strips untrusted references on JSON restore', async () => {
    const piiSave = savePrivateDraft(
      {
        caseForm: {
          state: 'Maharashtra',
          corridorNote: 'Aadhaar 5544 3322 1100',
        },
      },
      'user-1'
    );
    expect(piiSave.ok).toBe(false);

    const okSave = savePrivateDraft(
      {
        caseForm: {
          state: 'Tamil Nadu',
          roadOwner: 'municipal',
          incidentCategory: 'signal_blackout',
          corridorNote: 'Anna Salai × Hospital Road',
          observationDate: '2026-12-26',
        },
        checkedIds: { 'stay-on-footpath': true },
      },
      'user-1'
    );
    expect(okSave.ok).toBe(true);
    expect(loadPrivateDraft('user-1').caseForm.corridorNote).toBe('Anna Salai × Hospital Road');
    expect(loadPrivateDraft('user-2')).toBeNull();
    expect(loadPrivateDraft(null)).toBeNull();

    const exported = buildJsonChecklistExport({
      caseForm: okSave.draft.caseForm,
      checkedIds: okSave.draft.checkedIds,
      references: ['http://evil.example/untrusted'],
    });
    const imported = await parseChecklistImport(
      makeMockFile(new TextEncoder().encode(exported), 'checklist.json', 'application/json')
    );
    expect(imported.ok).toBe(true);
    expect(imported.draft.references).toBeUndefined();

    clearPrivateDraft('user-1');
    expect(loadPrivateDraft('user-1')).toBeNull();
  });
});
