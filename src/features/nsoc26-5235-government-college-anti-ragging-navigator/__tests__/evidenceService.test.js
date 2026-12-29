import { describe, expect, it, vi } from 'vitest';
import { FIXTURE_INVALID_UPLOADS } from '../fixtures.js';
import { validateAndSanitizeEvidenceFile } from '../evidenceService.js';
import {
  clearAntiRaggingDraft,
  exportDraftJson,
  importDraftJson,
  loadAntiRaggingDraft,
  saveAntiRaggingDraft,
} from '../storage.js';

function crc32(bytes) {
  let c = 0xffffffff;
  for (const byte of bytes) {
    c ^= byte;
    for (let k = 0; k < 8; k += 1) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type, data) {
  const typeBytes = new TextEncoder().encode(type);
  const len = data.length;
  const out = new Uint8Array(12 + len);
  const view = new DataView(out.buffer);
  view.setUint32(0, len);
  out.set(typeBytes, 4);
  out.set(data, 8);
  const crcInput = new Uint8Array(4 + len);
  crcInput.set(typeBytes, 0);
  crcInput.set(data, 4);
  view.setUint32(8 + len, crc32(crcInput));
  return out;
}

function makeValidPngBytes() {
  const sig = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = makePngChunk(
    'IHDR',
    new Uint8Array([0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0])
  );
  const textMeta = makePngChunk(
    'tEXt',
    new TextEncoder().encode('Comment\x00Camera GPS Test')
  );
  const idat = makePngChunk(
    'IDAT',
    new Uint8Array([0x08, 0xd7, 0x63, 0xf8, 0xcf, 0xc0, 0x00, 0x00, 0x03, 0x01, 0x01, 0x00])
  );
  const iend = makePngChunk('IEND', new Uint8Array(0));
  const total = sig.length + ihdr.length + textMeta.length + idat.length + iend.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of [sig, ihdr, textMeta, idat, iend]) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function makeMockStorage() {
  const store = new Map();
  return {
    getItem: vi.fn((k) => store.get(k) ?? null),
    setItem: vi.fn((k, v) => store.set(k, String(v))),
    removeItem: vi.fn((k) => store.delete(k)),
  };
}

describe('Issue #5235 private evidence validation & consent-gated storage', () => {
  it('requires privacy acknowledgement before processing local files', async () => {
    const res = await validateAndSanitizeEvidenceFile(
      { name: 'notice.png', bytes: makeValidPngBytes() },
      { privacyAcknowledged: false }
    );
    expect(res.ok).toBe(false);
    expect(res.error.code).toBe('PRIVACY_CONFIRMATION_REQUIRED');
  });

  it('rejects executables, SVG/HTML scripts, active-content PDFs, and spoofed signatures', async () => {
    for (const bad of FIXTURE_INVALID_UPLOADS) {
      const res = await validateAndSanitizeEvidenceFile(
        { name: bad.name, bytes: bad.bytes },
        { privacyAcknowledged: true }
      );
      expect(res.ok, bad.name).toBe(false);
    }
  });

  it('accepts valid PNG notice screenshot and returns metadata-only without raw file bytes', async () => {
    const res = await validateAndSanitizeEvidenceFile(
      { name: 'hostel-notice.png', bytes: makeValidPngBytes() },
      { privacyAcknowledged: true }
    );
    expect(res.ok).toBe(true);
    expect(res.metadata.mimeType).toBe('image/png');
    expect(res.metadata.metadataStripped).toBe(true);
    expect(res.metadata.sha256).toBeTruthy();
    expect(res.metadata.bytes).toBeUndefined();
  });

  it('enforces consent gating, cross-user isolation, and PII rejection in local storage', () => {
    const storage = makeMockStorage();
    const denied = saveAntiRaggingDraft('user_1', { consentGranted: false, draft: {} }, storage);
    expect(denied.saved).toBe(false);
    expect(storage.setItem).not.toHaveBeenCalled();

    const piiBlocked = saveAntiRaggingDraft(
      'user_1',
      {
        consentGranted: true,
        draft: { privateChecklistNotes: 'My Aadhaar 5544 3322 1100 and password=secret' },
      },
      storage
    );
    expect(piiBlocked.saved).toBe(false);
    expect(piiBlocked.reason).toBe('PROHIBITED_SENSITIVE_DATA');

    const ok = saveAntiRaggingDraft(
      'user_1',
      {
        consentGranted: true,
        draft: { checkedIds: ['chk-safe-location'], privateChecklistNotes: 'Saved helpline docket reference.' },
      },
      storage
    );
    expect(ok.saved).toBe(true);

    // Isolated per user scope
    expect(loadAntiRaggingDraft('user_2', storage).draft.checkedIds).toEqual([]);
    expect(loadAntiRaggingDraft('user_1', storage).draft.checkedIds).toEqual(['chk-safe-location']);

    const exported = exportDraftJson(loadAntiRaggingDraft('user_1', storage).draft);
    expect(importDraftJson(exported).ok).toBe(true);
    expect(importDraftJson(JSON.stringify({ privateChecklistNotes: 'OTP: 998877' })).ok).toBe(false);

    expect(clearAntiRaggingDraft('user_1', storage)).toBe(true);
    expect(loadAntiRaggingDraft('user_1', storage).consentGranted).toBe(false);
  });
});
